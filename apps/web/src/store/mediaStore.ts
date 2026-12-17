import { create } from 'zustand';
import {
  describeMediaError,
  EMPTY_DEVICES,
  getCameraTrack,
  getMicrophoneTrack,
  listDevices,
  type DeviceLists,
} from '@/lib/media/devices';
import { loadPreferences, savePreferences } from '@/lib/preferences';

type Permission = 'idle' | 'pending' | 'granted' | 'denied';

interface MediaState {
  audioTrack: MediaStreamTrack | null;
  videoTrack: MediaStreamTrack | null;
  screenTrack: MediaStreamTrack | null;
  /** Video-only stream for the local self-view (audio excluded to avoid echo). */
  previewStream: MediaStream | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
  videoStarting: boolean;
  permission: Permission;
  error: string | null;
  devices: DeviceLists;
  audioInputId?: string;
  videoInputId?: string;
  audioOutputId?: string;

  init(): Promise<void>;
  setAudioEnabled(enabled: boolean): Promise<void>;
  toggleAudio(): Promise<void>;
  setVideoEnabled(enabled: boolean): Promise<void>;
  toggleVideo(): Promise<void>;
  selectDevice(kind: keyof DeviceLists, deviceId: string): Promise<void>;
  startScreenShare(): Promise<boolean>;
  stopScreenShare(): void;
  refreshDevices(): Promise<void>;
  release(): void;
}

const previewOf = (video: MediaStreamTrack | null) => (video ? new MediaStream([video]) : null);

export const useMediaStore = create<MediaState>((set, get) => {
  const prefs = loadPreferences();

  const setVideoTrack = (track: MediaStreamTrack | null) => {
    const prev = get().videoTrack;
    if (prev && prev !== track) prev.stop();
    set({ videoTrack: track, previewStream: previewOf(track) });
  };

  return {
    audioTrack: null,
    videoTrack: null,
    screenTrack: null,
    previewStream: null,
    audioEnabled: prefs.audioEnabled,
    videoEnabled: prefs.videoEnabled,
    videoStarting: false,
    permission: 'idle',
    error: null,
    devices: EMPTY_DEVICES,
    audioInputId: prefs.audioInputId,
    videoInputId: prefs.videoInputId,
    audioOutputId: prefs.audioOutputId,

    async init() {
      if (get().permission === 'pending' || get().permission === 'granted') return;
      if (!navigator.mediaDevices?.getUserMedia) {
        set({ permission: 'denied', error: 'Your browser does not support video calls.' });
        return;
      }
      set({ permission: 'pending', error: null, videoStarting: get().videoEnabled });
      const { audioInputId, videoInputId, videoEnabled, audioEnabled } = get();

      // Acquire independently so a missing camera doesn't block the microphone.
      const [audio, video] = await Promise.allSettled([
        getMicrophoneTrack(audioInputId).catch(() => getMicrophoneTrack()),
        videoEnabled
          ? getCameraTrack(videoInputId).catch(() => getCameraTrack())
          : Promise.resolve(null),
      ]);

      const audioTrack = audio.status === 'fulfilled' ? audio.value : null;
      const videoTrack = video.status === 'fulfilled' ? video.value : null;
      if (audioTrack) audioTrack.enabled = audioEnabled;
      const failure = [audio, video].find((r) => r.status === 'rejected') as
        PromiseRejectedResult | undefined;

      set({
        audioTrack,
        videoTrack,
        previewStream: previewOf(videoTrack),
        audioEnabled: audioEnabled && !!audioTrack,
        videoEnabled: videoEnabled && !!videoTrack,
        videoStarting: false,
        permission: audioTrack || videoTrack ? 'granted' : 'denied',
        error: failure ? describeMediaError(failure.reason) : null,
      });
      await get().refreshDevices();
      navigator.mediaDevices.ondevicechange = () => void get().refreshDevices();
    },

    async setAudioEnabled(enabled) {
      let { audioTrack } = get();
      if (enabled && !audioTrack) {
        try {
          audioTrack = await getMicrophoneTrack(get().audioInputId);
          set({ audioTrack, error: null });
        } catch (err) {
          set({ error: describeMediaError(err) });
          return;
        }
      }
      if (audioTrack) audioTrack.enabled = enabled;
      set({ audioEnabled: enabled && !!audioTrack });
      savePreferences({ audioEnabled: enabled });
    },

    toggleAudio() {
      return get().setAudioEnabled(!get().audioEnabled);
    },

    async setVideoEnabled(enabled) {
      if (!enabled) {
        setVideoTrack(null);
        set({ videoEnabled: false });
        savePreferences({ videoEnabled: false });
        return;
      }
      if (get().videoTrack) {
        set({ videoEnabled: true });
        return;
      }
      set({ videoStarting: true, videoEnabled: true });
      try {
        const track = await getCameraTrack(get().videoInputId).catch(() => getCameraTrack());
        // The user may have toggled off while the camera was starting.
        if (!get().videoEnabled) {
          track.stop();
          return;
        }
        setVideoTrack(track);
        set({ error: null });
        savePreferences({ videoEnabled: true });
      } catch (err) {
        set({ videoEnabled: false, error: describeMediaError(err) });
      } finally {
        set({ videoStarting: false });
      }
    },

    toggleVideo() {
      return get().setVideoEnabled(!get().videoEnabled);
    },

    async selectDevice(kind, deviceId) {
      if (kind === 'audiooutput') {
        set({ audioOutputId: deviceId });
        savePreferences({ audioOutputId: deviceId });
        return;
      }
      if (kind === 'audioinput') {
        set({ audioInputId: deviceId });
        savePreferences({ audioInputId: deviceId });
        try {
          const track = await getMicrophoneTrack(deviceId);
          track.enabled = get().audioEnabled;
          get().audioTrack?.stop();
          set({ audioTrack: track });
        } catch (err) {
          set({ error: describeMediaError(err) });
        }
        return;
      }
      set({ videoInputId: deviceId });
      savePreferences({ videoInputId: deviceId });
      if (!get().videoEnabled) return;
      try {
        setVideoTrack(await getCameraTrack(deviceId));
      } catch (err) {
        set({ error: describeMediaError(err) });
      }
    },

    async startScreenShare() {
      if (!navigator.mediaDevices?.getDisplayMedia) return false;
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 15, max: 30 } },
          audio: false,
        });
        const track = stream.getVideoTracks()[0];
        if (!track) return false;
        track.contentHint = 'detail';
        track.addEventListener('ended', () => {
          if (get().screenTrack === track) get().stopScreenShare();
        });
        get().screenTrack?.stop();
        set({ screenTrack: track });
        return true;
      } catch {
        return false; // user cancelled the picker
      }
    },

    stopScreenShare() {
      get().screenTrack?.stop();
      set({ screenTrack: null });
    },

    async refreshDevices() {
      set({ devices: await listDevices() });
    },

    release() {
      const { audioTrack, videoTrack, screenTrack } = get();
      audioTrack?.stop();
      videoTrack?.stop();
      screenTrack?.stop();
      if (navigator.mediaDevices) navigator.mediaDevices.ondevicechange = null;
      const p = loadPreferences();
      set({
        audioTrack: null,
        videoTrack: null,
        screenTrack: null,
        previewStream: null,
        permission: 'idle',
        audioEnabled: p.audioEnabled,
        videoEnabled: p.videoEnabled,
      });
    },
  };
});
