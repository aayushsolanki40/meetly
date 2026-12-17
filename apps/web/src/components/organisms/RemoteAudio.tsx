import { useEffect, useRef } from 'react';
import { useMediaStore } from '@/store/mediaStore';
import { useMeetingStore } from '@/store/meetingStore';

type SinkAudio = HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };

function PeerAudio({ stream, sinkId }: { stream: MediaStream; sinkId?: string }) {
  const ref = useRef<SinkAudio>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = new MediaStream(stream.getAudioTracks());
    void el.play().catch(() => undefined);
  }, [stream]);

  useEffect(() => {
    if (sinkId && ref.current?.setSinkId) void ref.current.setSinkId(sinkId).catch(() => undefined);
  }, [sinkId]);

  return <audio ref={ref} autoPlay data-testid="remote-audio" />;
}

/**
 * Plays every remote participant's audio independently of which tiles are
 * visible, and routes it to the selected output device.
 */
export function RemoteAudio() {
  const peers = useMeetingStore((s) => s.peers);
  const sinkId = useMediaStore((s) => s.audioOutputId);
  return (
    <div className="hidden" aria-hidden>
      {Object.entries(peers).map(([id, peer]) =>
        peer.camera ? <PeerAudio key={id} stream={peer.camera} sinkId={sinkId} /> : null,
      )}
    </div>
  );
}
