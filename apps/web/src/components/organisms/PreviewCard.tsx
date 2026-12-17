import { Camera, Mic, MicOff, Video, VideoOff, Volume2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Select, Spinner, Tooltip, VideoElement } from '@/components/atoms';
import { AudioIndicator } from '@/components/molecules';
import { useAudioLevel } from '@/hooks/useAudioLevel';
import { MOD_LABEL } from '@/hooks/useKeyboardShortcuts';
import { cn } from '@/lib/cn';
import { useMediaStore } from '@/store/mediaStore';

const toOptions = (list: MediaDeviceInfo[], fallback: string) =>
  list.map((d, i) => ({ value: d.deviceId, label: d.label || `${fallback} ${i + 1}` }));

function PreviewToggle({
  on,
  label,
  onIcon,
  offIcon,
  onClick,
  disabled,
}: {
  on: boolean;
  label: string;
  onIcon: React.ReactNode;
  offIcon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={!on}
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'flex size-14 items-center justify-center rounded-full transition-colors disabled:opacity-50 [&>svg]:size-6',
          on
            ? 'border border-white text-white hover:bg-white/15'
            : 'bg-danger hover:bg-danger-hover text-white',
        )}
      >
        {on ? onIcon : offIcon}
      </button>
    </Tooltip>
  );
}

/** Lobby self-preview with device toggles and device pickers. */
export function PreviewCard({ displayName }: { displayName: string }) {
  const m = useMediaStore(
    useShallow((s) => ({
      previewStream: s.previewStream,
      audioTrack: s.audioTrack,
      audioEnabled: s.audioEnabled,
      videoEnabled: s.videoEnabled,
      videoStarting: s.videoStarting,
      permission: s.permission,
      error: s.error,
      devices: s.devices,
      audioInputId: s.audioInputId ?? s.audioTrack?.getSettings().deviceId,
      videoInputId: s.videoInputId ?? s.videoTrack?.getSettings().deviceId,
      audioOutputId: s.audioOutputId,
    })),
  );
  const { toggleAudio, toggleVideo, selectDevice } = useMediaStore.getState();
  const level = useAudioLevel(m.audioTrack, m.audioEnabled);
  const supportsOutput =
    typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;

  const status =
    m.permission === 'pending' || m.videoStarting
      ? 'Camera is starting'
      : m.videoEnabled
        ? null
        : 'Camera is off';

  return (
    <div className="flex w-full max-w-[740px] flex-col gap-4">
      <div
        className="bg-stage shadow-elevated relative aspect-video w-full overflow-hidden rounded-xl"
        data-testid="preview"
      >
        {m.previewStream && m.videoEnabled && (
          <VideoElement
            stream={m.previewStream}
            mirrored
            data-testid="preview-video"
            className="absolute inset-0"
          />
        )}
        {status && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-xl text-white">
            {status === 'Camera is starting' && <Spinner className="size-8 text-white/70" />}
            <span>{status}</span>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/50 to-transparent" />
        {displayName && (
          <span className="absolute left-4 top-4 text-base font-medium text-white">
            {displayName}
          </span>
        )}
        <AudioIndicator
          level={level}
          muted={!m.audioEnabled}
          className="absolute bottom-4 left-4"
        />
        <div className="absolute inset-x-0 bottom-0 flex h-24 items-end justify-center gap-6 bg-gradient-to-t from-black/50 to-transparent pb-4">
          <PreviewToggle
            on={m.audioEnabled}
            label={`${m.audioEnabled ? 'Turn off microphone' : 'Turn on microphone'} (${MOD_LABEL} + D)`}
            onIcon={<Mic />}
            offIcon={<MicOff />}
            onClick={() => void toggleAudio()}
          />
          <PreviewToggle
            on={m.videoEnabled}
            label={`${m.videoEnabled ? 'Turn off camera' : 'Turn on camera'} (${MOD_LABEL} + E)`}
            onIcon={<Video />}
            offIcon={<VideoOff />}
            onClick={() => void toggleVideo()}
            disabled={m.videoStarting}
          />
        </div>
      </div>

      {m.error && (
        <p role="alert" className="rounded-lg bg-[#fce8e6] px-4 py-3 text-sm text-[#a50e0e]">
          {m.error}
        </p>
      )}

      {m.permission === 'granted' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Select
            tone="pill"
            label="Microphone"
            icon={<Mic />}
            value={m.audioInputId}
            options={toOptions(m.devices.audioinput, 'Microphone')}
            onChange={(e) => void selectDevice('audioinput', e.target.value)}
          />
          {supportsOutput && (
            <Select
              tone="pill"
              label="Speaker"
              icon={<Volume2 />}
              value={m.audioOutputId}
              options={toOptions(m.devices.audiooutput, 'Speaker')}
              onChange={(e) => void selectDevice('audiooutput', e.target.value)}
            />
          )}
          <Select
            tone="pill"
            label="Camera"
            icon={<Camera />}
            value={m.videoInputId}
            options={toOptions(m.devices.videoinput, 'Camera')}
            onChange={(e) => void selectDevice('videoinput', e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
