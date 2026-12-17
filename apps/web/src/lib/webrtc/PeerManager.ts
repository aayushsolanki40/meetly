import type { SignalData } from '@meetly/shared';

export interface LocalTracks {
  audio: MediaStreamTrack | null;
  video: MediaStreamTrack | null;
  screen: MediaStreamTrack | null;
}

export interface RemoteStreams {
  camera: MediaStream | null;
  screen: MediaStream | null;
}

export interface PeerManagerEvents {
  /** Deliver a signaling message to a remote peer (via the server). */
  signal(to: string, data: SignalData): void;
  /** Remote media streams changed for a peer. */
  streams(peerId: string, streams: RemoteStreams): void;
  /** RTCPeerConnection state changed for a peer. */
  connectionState(peerId: string, state: RTCPeerConnectionState): void;
}

const log = (...args: unknown[]) => {
  if (import.meta.env.DEV) console.debug('[webrtc]', ...args);
};

/**
 * One RTCPeerConnection to one remote participant.
 *
 * Implements the W3C "perfect negotiation" pattern so either side may
 * renegotiate (e.g. start screen sharing) without glare. Transceiver layout:
 *   • audio  (sendrecv)   – microphone
 *   • video  (sendrecv)   – camera
 *   • video  (sendonly)   – our screen share, added on demand
 *   • video  (recvonly)   – their screen share, added on demand by them
 */
class PeerSession {
  readonly pc: RTCPeerConnection;
  private makingOffer = false;
  private ignoreOffer = false;
  private settingRemoteAnswer = false;
  private queue: Promise<void> = Promise.resolve();
  private closed = false;

  private audioTx?: RTCRtpTransceiver;
  private videoTx?: RTCRtpTransceiver;
  private screenTx?: RTCRtpTransceiver;
  private remoteScreenTx?: RTCRtpTransceiver;
  private cameraStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;

  constructor(
    readonly id: string,
    private readonly polite: boolean,
    config: RTCConfiguration,
    private readonly local: () => LocalTracks,
    private readonly events: PeerManagerEvents,
    initiator: boolean,
  ) {
    this.pc = new RTCPeerConnection(config);
    this.pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.events.signal(this.id, { candidate: candidate.toJSON() });
    };
    this.pc.onnegotiationneeded = () => void this.negotiate();
    this.pc.ontrack = () => this.refreshStreams();
    this.pc.onconnectionstatechange = () => {
      const state = this.pc.connectionState;
      log(this.id, 'connection', state);
      this.events.connectionState(this.id, state);
      if (state === 'failed') this.pc.restartIce();
    };

    if (initiator) {
      const { audio, video, screen } = this.local();
      this.audioTx = this.pc.addTransceiver(audio ?? 'audio', { direction: 'sendrecv' });
      this.videoTx = this.pc.addTransceiver(video ?? 'video', { direction: 'sendrecv' });
      if (screen) this.screenTx = this.pc.addTransceiver(screen, { direction: 'sendonly' });
      this.refreshStreams();
    }
  }

  /** Signals are processed strictly in order so ICE never races its SDP. */
  handleSignal(data: SignalData): Promise<void> {
    this.queue = this.queue.then(() => this.process(data)).catch((err) => log('signal error', err));
    return this.queue;
  }

  async setAudio(track: MediaStreamTrack | null): Promise<void> {
    await this.audioTx?.sender.replaceTrack(track);
  }

  async setVideo(track: MediaStreamTrack | null): Promise<void> {
    await this.videoTx?.sender.replaceTrack(track);
  }

  async setScreen(track: MediaStreamTrack | null): Promise<void> {
    if (this.closed || !this.isReady()) return; // applied after first negotiation
    if (track) {
      if (this.screenTx) {
        await this.screenTx.sender.replaceTrack(track);
        this.screenTx.direction = 'sendonly';
      } else {
        this.screenTx = this.pc.addTransceiver(track, { direction: 'sendonly' });
      }
    } else if (this.screenTx) {
      await this.screenTx.sender.replaceTrack(null);
      this.screenTx.direction = 'inactive';
    }
  }

  async setMaxBitrate(bps: number): Promise<void> {
    const sender = this.videoTx?.sender;
    if (!sender) return;
    try {
      const params = sender.getParameters();
      if (!params.encodings?.length) return;
      params.encodings[0]!.maxBitrate = bps;
      await sender.setParameters(params);
    } catch {
      /* encodings not negotiated yet */
    }
  }

  close(): void {
    this.closed = true;
    this.pc.onicecandidate = null;
    this.pc.onnegotiationneeded = null;
    this.pc.ontrack = null;
    this.pc.onconnectionstatechange = null;
    this.pc.close();
  }

  private isReady(): boolean {
    return Boolean(this.audioTx && this.videoTx);
  }

  private async negotiate(): Promise<void> {
    if (this.closed) return;
    try {
      this.makingOffer = true;
      await this.pc.setLocalDescription();
      const desc = this.pc.localDescription;
      if (desc) this.events.signal(this.id, { description: { type: desc.type, sdp: desc.sdp } });
    } catch (err) {
      log('negotiation failed', err);
    } finally {
      this.makingOffer = false;
    }
  }

  private async process({ description, candidate }: SignalData): Promise<void> {
    if (this.closed) return;
    if (description) {
      const readyForOffer =
        !this.makingOffer && (this.pc.signalingState === 'stable' || this.settingRemoteAnswer);
      const offerCollision = description.type === 'offer' && !readyForOffer;
      this.ignoreOffer = !this.polite && offerCollision;
      if (this.ignoreOffer) {
        log(this.id, 'ignoring colliding offer (impolite)');
        return;
      }
      this.settingRemoteAnswer = description.type === 'answer';
      await this.pc.setRemoteDescription(description as RTCSessionDescriptionInit);
      this.settingRemoteAnswer = false;

      if (description.type === 'offer') {
        await this.adoptTransceivers();
        await this.pc.setLocalDescription();
        const desc = this.pc.localDescription;
        if (desc) this.events.signal(this.id, { description: { type: desc.type, sdp: desc.sdp } });
        // If we are presenting, attach our screen once the base session exists.
        const { screen } = this.local();
        if (screen && !this.screenTx) await this.setScreen(screen);
      }
      this.refreshStreams();
    } else if (candidate) {
      try {
        await this.pc.addIceCandidate(candidate as RTCIceCandidateInit);
      } catch (err) {
        if (!this.ignoreOffer) throw err;
      }
    }
  }

  /** On the answering side, bind our mic/camera to the offered m-lines. */
  private async adoptTransceivers(): Promise<void> {
    if (this.isReady()) return;
    const { audio, video } = this.local();
    const transceivers = this.pc.getTransceivers();
    this.audioTx ??= transceivers.find((t) => t.receiver.track.kind === 'audio');
    this.videoTx ??= transceivers.find((t) => t.receiver.track.kind === 'video');
    if (this.audioTx) {
      this.audioTx.direction = 'sendrecv';
      await this.audioTx.sender.replaceTrack(audio);
    }
    if (this.videoTx) {
      this.videoTx.direction = 'sendrecv';
      await this.videoTx.sender.replaceTrack(video);
    }
  }

  private refreshStreams(): void {
    if (this.closed) return;
    let changed = false;

    if (!this.cameraStream && this.audioTx && this.videoTx) {
      this.cameraStream = new MediaStream([
        this.audioTx.receiver.track,
        this.videoTx.receiver.track,
      ]);
      changed = true;
    }

    const remoteScreen = this.pc
      .getTransceivers()
      .find(
        (t) =>
          t !== this.videoTx &&
          t !== this.screenTx &&
          t.receiver.track.kind === 'video' &&
          t.mid !== null,
      );
    if (remoteScreen && remoteScreen !== this.remoteScreenTx) {
      this.remoteScreenTx = remoteScreen;
      this.screenStream = new MediaStream([remoteScreen.receiver.track]);
      changed = true;
    }

    if (changed) {
      this.events.streams(this.id, { camera: this.cameraStream, screen: this.screenStream });
    }
  }
}

/**
 * Full-mesh WebRTC connection manager. The participant that joins later
 * initiates the connection to everyone already present; politeness is
 * derived from socket ids so both sides agree without coordination.
 */
export class PeerManager {
  private readonly peers = new Map<string, PeerSession>();
  private tracks: LocalTracks = { audio: null, video: null, screen: null };

  constructor(
    private readonly selfId: string,
    private readonly config: RTCConfiguration,
    private readonly events: PeerManagerEvents,
  ) {}

  get size(): number {
    return this.peers.size;
  }

  has(peerId: string): boolean {
    return this.peers.has(peerId);
  }

  setLocalTracks(tracks: Partial<LocalTracks>): void {
    const prev = this.tracks;
    this.tracks = { ...prev, ...tracks };
    for (const peer of this.peers.values()) {
      if ('audio' in tracks && tracks.audio !== prev.audio) void peer.setAudio(this.tracks.audio);
      if ('video' in tracks && tracks.video !== prev.video) void peer.setVideo(this.tracks.video);
      if ('screen' in tracks && tracks.screen !== prev.screen)
        void peer.setScreen(this.tracks.screen);
    }
  }

  /** Create an outgoing connection (we are the newcomer). */
  connect(peerId: string): void {
    if (this.peers.has(peerId)) return;
    this.create(peerId, true);
    this.rebalance();
  }

  handleSignal(from: string, data: SignalData): Promise<void> {
    let peer = this.peers.get(from);
    if (!peer) {
      // Only an offer may open a new session; stray candidates are dropped.
      if (data.description?.type !== 'offer') return Promise.resolve();
      peer = this.create(from, false);
      this.rebalance();
    }
    return peer.handleSignal(data);
  }

  remove(peerId: string): void {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    peer.close();
    this.peers.delete(peerId);
    this.rebalance();
  }

  closeAll(): void {
    for (const peer of this.peers.values()) peer.close();
    this.peers.clear();
  }

  /** Expose raw connections for diagnostics / stats panels. */
  connections(): Map<string, RTCPeerConnection> {
    return new Map([...this.peers].map(([id, p]) => [id, p.pc]));
  }

  private create(peerId: string, initiator: boolean): PeerSession {
    const polite = this.selfId < peerId;
    const peer = new PeerSession(
      peerId,
      polite,
      this.config,
      () => this.tracks,
      this.events,
      initiator,
    );
    this.peers.set(peerId, peer);
    return peer;
  }

  /** Mesh uplink budget: share ~2.5 Mbps across peers, never below 250 kbps. */
  private rebalance(): void {
    const n = Math.max(this.peers.size, 1);
    const bps = Math.max(250_000, Math.min(1_500_000, Math.floor(2_500_000 / n)));
    setTimeout(() => {
      for (const peer of this.peers.values()) void peer.setMaxBitrate(bps);
    }, 1500);
  }
}
