import {
  ClientEvents,
  ServerEvents,
  type ChatMessageDTO,
  type GenericAck,
  type HostChangedEvent,
  type IceServerDTO,
  type IncomingSignal,
  type JoinRoomAck,
  type MediaState,
  type ParticipantDTO,
  type ParticipantLeftEvent,
  type ReactionDTO,
} from '@meetly/shared';
import { io, type Socket } from 'socket.io-client';
import { api } from '@/lib/api';
import { PeerManager } from '@/lib/webrtc/PeerManager';
import { useMediaStore } from '@/store/mediaStore';
import { useMeetingStore } from '@/store/meetingStore';
import { toast } from '@/store/toastStore';

const REACTION_TTL_MS = 4200;

type AckWith<T> = ({ ok: true } & T) | { ok: false; error: string; message: string };

/**
 * Orchestrates a meeting session: Socket.IO signaling, the WebRTC mesh and
 * the UI stores. Framework-agnostic so React only renders state.
 */
export class MeetingClient {
  private socket: Socket | null = null;
  private peers: PeerManager | null = null;
  private iceServers: IceServerDTO[] = [];
  private unsubscribeMedia: (() => void) | null = null;
  private displayName = '';
  private disposed = false;

  constructor(private readonly code: string) {}

  private get meeting() {
    return useMeetingStore.getState();
  }

  private get media() {
    return useMediaStore.getState();
  }

  /* ───────────────────────────── lifecycle ───────────────────────────── */

  async join(name: string): Promise<boolean> {
    this.displayName = name;
    this.meeting.setPhase('joining');
    try {
      const config = await api.getClientConfig();
      this.iceServers = config.iceServers;
    } catch {
      this.iceServers = [];
    }

    this.socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
    });
    this.registerSocketHandlers(this.socket);

    return this.emitJoin();
  }

  leave(): void {
    if (this.socket?.connected) this.socket.emit(ClientEvents.LeaveRoom);
    this.teardown();
    this.meeting.setPhase('left');
  }

  dispose(): void {
    this.teardown();
  }

  /* ───────────────────────────── actions ───────────────────────────── */

  async sendChat(text: string): Promise<boolean> {
    const ack = await this.request<AckWith<{ message: ChatMessageDTO }>>(ClientEvents.SendChat, {
      text,
    });
    if (ack?.ok) {
      this.meeting.addMessage(ack.message, true);
      return true;
    }
    toast('Message could not be sent');
    return false;
  }

  async sendReaction(emoji: string): Promise<void> {
    const ack = await this.request<AckWith<{ reaction: ReactionDTO }>>(ClientEvents.SendReaction, {
      emoji,
    });
    if (ack?.ok) this.showReaction(ack.reaction);
  }

  async toggleHand(): Promise<void> {
    const raised = !this.meeting.self?.handRaised;
    const ack = await this.request<AckWith<{ participant: ParticipantDTO }>>(
      ClientEvents.ToggleHand,
      { raised },
    );
    if (ack?.ok) this.meeting.setSelf({ ...this.meeting.self!, ...ack.participant });
  }

  async muteParticipant(participantId: string): Promise<void> {
    const ack = await this.request<GenericAck>(ClientEvents.HostMute, { participantId });
    if (ack?.ok) {
      const name = this.meeting.peers[participantId]?.participant.name ?? 'Participant';
      toast(`You muted ${name}`);
    }
  }

  async removeParticipant(participantId: string): Promise<void> {
    const name = this.meeting.peers[participantId]?.participant.name ?? 'Participant';
    const ack = await this.request<GenericAck>(ClientEvents.HostRemove, { participantId });
    if (ack?.ok) toast(`${name} was removed from the meeting`);
  }

  /* ───────────────────────────── internals ───────────────────────────── */

  private async emitJoin(): Promise<boolean> {
    const socket = this.socket;
    if (!socket) return false;
    const { audioEnabled, videoTrack, screenTrack } = this.media;
    const media: MediaState = { audio: audioEnabled, video: !!videoTrack, screen: !!screenTrack };

    let ack: JoinRoomAck;
    try {
      ack = (await socket.timeout(10_000).emitWithAck(ClientEvents.JoinRoom, {
        code: this.code,
        name: this.displayName,
        media,
      })) as JoinRoomAck;
    } catch {
      this.meeting.setPhase('error', 'Could not reach the meeting server. Check your connection.');
      this.teardown();
      return false;
    }

    if (!ack.ok) {
      const messages: Record<string, string> = {
        NOT_FOUND: "This meeting doesn't exist or has ended.",
        ROOM_FULL: 'This meeting is full.',
      };
      this.meeting.setPhase('error', messages[ack.error] ?? ack.message);
      this.teardown();
      return false;
    }

    this.peers?.closeAll();
    this.meeting.clearPeers();
    this.peers = new PeerManager(
      socket.id!,
      { iceServers: this.iceServers, bundlePolicy: 'max-bundle' },
      {
        signal: (to, data) => socket.emit(ClientEvents.Signal, { to, data }),
        streams: (id, streams) => this.meeting.setPeerStreams(id, streams),
        connectionState: (id, state) => this.meeting.setPeerConnection(id, state),
      },
    );
    // Local media may have changed while the join request was in flight (e.g.
    // the camera finished starting). Read the current state *now* and bind the
    // store subscription in the same tick so no change can slip through.
    const current = this.media;
    this.peers.setLocalTracks({
      audio: current.audioTrack,
      video: current.videoTrack,
      screen: current.screenTrack,
    });
    const actual: MediaState = {
      audio: current.audioEnabled,
      video: !!current.videoTrack,
      screen: !!current.screenTrack,
    };
    if (
      actual.audio !== media.audio ||
      actual.video !== media.video ||
      actual.screen !== media.screen
    ) {
      ack.self.media = actual;
      void this.request(ClientEvents.UpdateMedia, actual);
    }
    this.bindLocalMedia();

    this.meeting.setSelf(ack.self);
    this.meeting.setMessages(ack.messages);
    for (const p of ack.participants) {
      this.meeting.upsertParticipant(p);
      this.peers.connect(p.id); // newcomer initiates to everyone present
    }
    this.meeting.setPhase('in-call');
    this.meeting.setReconnecting(false);
    return true;
  }

  private registerSocketHandlers(socket: Socket): void {
    socket.on(ServerEvents.ParticipantJoined, (p: ParticipantDTO) => {
      this.meeting.upsertParticipant(p);
      toast(`${p.name} joined`);
    });

    socket.on(ServerEvents.ParticipantLeft, ({ participantId }: ParticipantLeftEvent) => {
      const name = this.meeting.peers[participantId]?.participant.name;
      this.peers?.remove(participantId);
      this.meeting.removeParticipant(participantId);
      if (name) toast(`${name} left the meeting`);
    });

    socket.on(ServerEvents.ParticipantUpdated, (p: ParticipantDTO) => {
      const before = this.meeting.peers[p.id]?.participant;
      this.meeting.upsertParticipant(p);
      if (p.id !== this.meeting.self?.id && p.handRaised && !before?.handRaised) {
        toast(`${p.name} raised a hand`);
      }
    });

    socket.on(ServerEvents.HostChanged, ({ hostId }: HostChangedEvent) => {
      if (hostId === this.meeting.self?.id) {
        this.meeting.patchSelf({ isHost: true });
        toast('You are now the meeting host');
      }
    });

    // The server emits "participant:joined" before relaying that peer's first
    // offer, so the participant is always known by the time media arrives.
    socket.on(ServerEvents.Signal, ({ from, data }: IncomingSignal) => {
      void this.peers?.handleSignal(from, data);
    });

    socket.on(ServerEvents.ChatMessage, (m: ChatMessageDTO) => {
      this.meeting.addMessage(m);
      if (this.meeting.panel !== 'chat') toast(m.senderName, { detail: m.text, durationMs: 5000 });
    });

    socket.on(ServerEvents.Reaction, (r: ReactionDTO) => this.showReaction(r));

    socket.on(ServerEvents.MutedByHost, ({ by }: { by: string }) => {
      void this.media.setAudioEnabled(false);
      toast(`${by} muted you`);
    });

    socket.on(ServerEvents.RemovedByHost, () => {
      this.teardown();
      this.meeting.setPhase('removed');
    });

    socket.on('disconnect', (reason) => {
      if (this.disposed || reason === 'io client disconnect') return;
      this.meeting.setReconnecting(true);
      this.peers?.closeAll();
    });

    socket.io.on('reconnect', () => {
      if (this.disposed) return;
      void this.emitJoin();
    });
  }

  /** Push local media changes to peers and to the server. */
  private bindLocalMedia(): void {
    this.unsubscribeMedia?.();
    this.unsubscribeMedia = useMediaStore.subscribe((state, prev) => {
      if (state.audioTrack !== prev.audioTrack)
        this.peers?.setLocalTracks({ audio: state.audioTrack });
      if (state.videoTrack !== prev.videoTrack)
        this.peers?.setLocalTracks({ video: state.videoTrack });
      if (state.screenTrack !== prev.screenTrack)
        this.peers?.setLocalTracks({ screen: state.screenTrack });

      const next: Partial<MediaState> = {};
      if (state.audioEnabled !== prev.audioEnabled) next.audio = state.audioEnabled;
      if (!!state.videoTrack !== !!prev.videoTrack) next.video = !!state.videoTrack;
      if (!!state.screenTrack !== !!prev.screenTrack) next.screen = !!state.screenTrack;
      if (Object.keys(next).length > 0) {
        const self = this.meeting.self;
        if (self) this.meeting.patchSelf({ media: { ...self.media, ...next } });
        void this.request(ClientEvents.UpdateMedia, next);
      }
    });
  }

  private showReaction(reaction: ReactionDTO): void {
    this.meeting.addReaction(reaction);
    setTimeout(() => this.meeting.removeReaction(reaction.id), REACTION_TTL_MS);
  }

  private async request<T>(event: string, payload?: unknown): Promise<T | null> {
    if (!this.socket?.connected) return null;
    try {
      return (await this.socket.timeout(5000).emitWithAck(event, payload)) as T;
    } catch {
      return null;
    }
  }

  private teardown(): void {
    this.disposed = true;
    this.unsubscribeMedia?.();
    this.unsubscribeMedia = null;
    this.peers?.closeAll();
    this.peers = null;
    this.socket?.removeAllListeners();
    this.socket?.io.removeAllListeners();
    this.socket?.disconnect();
    this.socket = null;
    this.meeting.clearPeers();
  }
}
