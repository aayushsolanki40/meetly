import { MicOff } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface AudioIndicatorProps {
  level: number;
  muted: boolean;
  className?: string;
}

/** Meet-style tile badge: animated bars while speaking, red mic-off when muted. */
export function AudioIndicator({ level, muted, className }: AudioIndicatorProps) {
  if (muted) {
    return (
      <span
        className={cn(
          'flex size-7 items-center justify-center rounded-full bg-black/45',
          className,
        )}
        aria-label="Microphone off"
        data-testid="mic-off-indicator"
      >
        <MicOff className="size-4 text-white" aria-hidden />
      </span>
    );
  }
  const bars = [0.55, 1, 0.55].map((w) => Math.max(0.18, Math.min(1, level * 2.2 * w)));
  return (
    <span
      className={cn(
        'bg-accent/90 flex size-7 items-center justify-center gap-[3px] rounded-full',
        level < 0.04 && 'bg-black/35',
        className,
      )}
      aria-hidden
    >
      {bars.map((h, i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-white transition-[height] duration-100"
          style={{ height: `${Math.round(h * 14)}px` }}
        />
      ))}
    </span>
  );
}
