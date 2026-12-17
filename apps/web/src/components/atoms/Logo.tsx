import { cn } from '@/lib/cn';

export interface LogoProps {
  className?: string;
  showWordmark?: boolean;
  tone?: 'light' | 'dark';
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn('size-10', className)}>
      <defs>
        <linearGradient id="meetly-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#0ea5a4" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#meetly-logo)" />
      <rect x="10" y="15" width="20" height="18" rx="4" fill="#fff" />
      <path d="M31 21.5 38 17v14l-7-4.5z" fill="#fff" opacity=".85" />
    </svg>
  );
}

export function Logo({ className, showWordmark = true, tone = 'light' }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)} aria-label="Meetly">
      <LogoMark />
      {showWordmark && (
        <span
          className={cn(
            'text-[22px] font-medium tracking-tight',
            tone === 'light' ? 'text-muted' : 'text-white',
          )}
        >
          Meet<span className="text-primary font-semibold">ly</span>
        </span>
      )}
    </span>
  );
}
