import { X } from 'lucide-react';
import { IconButton } from '@/components/atoms';
import { cn } from '@/lib/cn';
import { useToastStore } from '@/store/toastStore';

export function ToastViewport({ className }: { className?: string }) {
  const { toasts, dismiss } = useToastStore();
  return (
    <div
      role="region"
      aria-label="Notifications"
      className={cn(
        'pointer-events-none fixed bottom-6 left-4 z-[60] flex flex-col items-start gap-2',
        className,
      )}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          data-testid="toast"
          className="animate-slide-up shadow-elevated pointer-events-auto flex min-w-64 max-w-sm items-center gap-3 rounded-md bg-[#303134] py-2 pl-4 pr-2 text-sm text-white"
        >
          <div className="min-w-0 flex-1 py-1">
            <p className={cn(t.detail && 'font-medium')}>{t.message}</p>
            {t.detail && <p className="mt-0.5 line-clamp-2 text-white/80">{t.detail}</p>}
          </div>
          <IconButton
            label="Dismiss"
            icon={<X />}
            variant="ghost"
            size="sm"
            onClick={() => dismiss(t.id)}
          />
        </div>
      ))}
    </div>
  );
}
