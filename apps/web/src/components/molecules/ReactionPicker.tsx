import { REACTIONS } from '@meetly/shared';
import { cn } from '@/lib/cn';

export interface ReactionPickerProps {
  onPick: (emoji: string) => void;
  className?: string;
}

export function ReactionPicker({ onPick, className }: ReactionPickerProps) {
  return (
    <div
      role="toolbar"
      aria-label="Send a reaction"
      className={cn(
        'animate-slide-up bg-panel-dark shadow-menu flex items-center gap-1 rounded-full p-1.5',
        className,
      )}
    >
      {REACTIONS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          aria-label={`React with ${emoji}`}
          onClick={() => onPick(emoji)}
          className="flex size-10 items-center justify-center rounded-full text-2xl transition-transform hover:scale-125 hover:bg-white/10 active:scale-95"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
