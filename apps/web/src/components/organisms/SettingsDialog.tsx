import { Camera, Mic, Volume2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Button, Select, VideoElement } from '@/components/atoms';
import { Dialog } from '@/components/molecules';
import { useMediaStore } from '@/store/mediaStore';

const toOptions = (list: MediaDeviceInfo[], fallback: string) =>
  list.map((d, i) => ({ value: d.deviceId, label: d.label || `${fallback} ${i + 1}` }));

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useMediaStore(
    useShallow((st) => ({
      devices: st.devices,
      audioInputId: st.audioInputId ?? st.audioTrack?.getSettings().deviceId,
      videoInputId: st.videoInputId ?? st.videoTrack?.getSettings().deviceId,
      audioOutputId: st.audioOutputId,
      previewStream: st.previewStream,
    })),
  );
  const selectDevice = useMediaStore.getState().selectDevice;
  const supportsOutput =
    typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Settings"
      footer={<Button onClick={onClose}>Done</Button>}
      className="w-[min(92vw,34rem)]"
    >
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-3">
          <h3 className="text-primary text-sm font-medium">Audio</h3>
          <Select
            label="Microphone"
            icon={<Mic />}
            value={s.audioInputId}
            options={toOptions(s.devices.audioinput, 'Microphone')}
            onChange={(e) => void selectDevice('audioinput', e.target.value)}
          />
          {supportsOutput && (
            <Select
              label="Speaker"
              icon={<Volume2 />}
              value={s.audioOutputId}
              options={toOptions(s.devices.audiooutput, 'Speaker')}
              onChange={(e) => void selectDevice('audiooutput', e.target.value)}
            />
          )}
        </section>
        <section className="flex flex-col gap-3">
          <h3 className="text-primary text-sm font-medium">Video</h3>
          <Select
            label="Camera"
            icon={<Camera />}
            value={s.videoInputId}
            options={toOptions(s.devices.videoinput, 'Camera')}
            onChange={(e) => void selectDevice('videoinput', e.target.value)}
          />
          <div className="bg-stage aspect-video overflow-hidden rounded-lg">
            {s.previewStream ? (
              <VideoElement stream={s.previewStream} mirrored />
            ) : (
              <p className="flex h-full items-center justify-center text-sm text-white/70">
                Camera is off
              </p>
            )}
          </div>
        </section>
      </div>
    </Dialog>
  );
}
