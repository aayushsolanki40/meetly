import { cn } from '@/lib/cn';

export interface BadgeProps {
  count: number;
  max?: number;
  className?: string;
  label?: string;
}

export function Badge({ count, max = 99, className, label }: BadgeProps) {
  if (count <= 0) return null;
  return (
    <span
      aria-label={label ?? `${count} new`}
      className={cn(
        'bg-accent pointer-events-none absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-semibold leading-none text-[#062e6f]',
        className,
      )}
    >
      {count > max ? `${max}+` : count}
    </span>
  );
}

export function Dot({ className }: { className?: string }) {
  return (
    <span className={cn('bg-accent absolute right-1 top-1 size-2.5 rounded-full', className)} />
  );
}
