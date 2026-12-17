import { useCallback, useSyncExternalStore } from 'react';

const isLive = (track: MediaStreamTrack | null | undefined) =>
  !!track && !track.muted && track.readyState === 'live';

/**
 * Whether a (remote) video track is currently delivering frames. Remote
 * tracks report `muted` until RTP arrives and when the sender stops.
 */
export function useTrackLive(track: MediaStreamTrack | null | undefined): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!track) return () => undefined;
      const events = ['mute', 'unmute', 'ended'] as const;
      events.forEach((e) => track.addEventListener(e, onChange));
      return () => events.forEach((e) => track.removeEventListener(e, onChange));
    },
    [track],
  );
  return useSyncExternalStore(
    subscribe,
    () => isLive(track),
    () => false,
  );
}
