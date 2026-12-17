import { useEffect, useState } from 'react';

let sharedContext: AudioContext | null = null;
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  sharedContext ??= new AudioContext();
  if (sharedContext.state === 'suspended') void sharedContext.resume();
  return sharedContext;
}

/**
 * Normalised (0..1) RMS level of an audio track, sampled ~10×/s. Returns 0
 * when the track is missing, disabled or muted.
 */
export function useAudioLevel(track: MediaStreamTrack | null | undefined, enabled = true): number {
  const [level, setLevel] = useState(0);
  const active = !!track && enabled && track.readyState !== 'ended';

  useEffect(() => {
    if (!track || !active) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const source = ctx.createMediaStreamSource(new MediaStream([track]));
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.4;
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);

    const id = setInterval(() => {
      if (!track.enabled) {
        setLevel(0);
        return;
      }
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const rms = Math.sqrt(sum / buf.length);
      setLevel((prev) => {
        const next = Math.min(1, rms * 6);
        return Math.abs(next - prev) < 0.02 ? prev : next;
      });
    }, 100);

    return () => {
      clearInterval(id);
      source.disconnect();
      analyser.disconnect();
    };
  }, [track, active]);

  return active ? level : 0;
}

export const SPEAKING_THRESHOLD = 0.08;
