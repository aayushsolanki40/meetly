import { MonitorUp } from 'lucide-react';
import { Button } from '@/components/atoms';
import { cn } from '@/lib/cn';

/** Replaces our own screen-share preview to avoid the "hall of mirrors" effect. */
export function PresentingNotice({
  onStop,
  className,
}: {
  onStop: () => void;
  className?: string;
}) {
  return (
    <div
      data-testid="presenting-notice"
      className={cn(
        'flex flex-col items-center justify-center gap-4 rounded-lg bg-[#28292c] p-6 text-center text-white',
        className,
      )}
    >
      <span className="bg-accent/15 text-accent flex size-14 items-center justify-center rounded-full">
        <MonitorUp className="size-7" aria-hidden />
      </span>
      <p className="text-lg">You are presenting to everyone</p>
      <Button variant="dark" onClick={onStop}>
        Stop presenting
      </Button>
    </div>
  );
}
