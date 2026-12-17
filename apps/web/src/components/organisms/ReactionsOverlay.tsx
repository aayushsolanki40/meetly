import { useMeetingStore } from '@/store/meetingStore';

/** Floating emoji reactions rising from the bottom-left of the stage. */
export function ReactionsOverlay() {
  const reactions = useMeetingStore((s) => s.reactions);
  const selfId = useMeetingStore((s) => s.self?.id);
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-full overflow-hidden"
      aria-live="polite"
    >
      {reactions.map((r) => {
        const offset = (parseInt(r.id.replace(/\D/g, '').slice(0, 3) || '0', 10) % 160) + 16;
        return (
          <div
            key={r.id}
            data-testid="reaction"
            className="animate-float-up absolute bottom-4 flex flex-col items-center gap-1"
            style={{ left: offset }}
          >
            <span className="text-4xl drop-shadow-lg">{r.emoji}</span>
            <span className="whitespace-nowrap rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">
              {r.senderId === selfId ? 'You' : r.senderName}
            </span>
          </div>
        );
      })}
    </div>
  );
}
