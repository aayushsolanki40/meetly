import type { ComponentProps, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<ComponentProps<'select'>, 'children'> {
  label: string;
  options: SelectOption[];
  icon?: ReactNode;
  tone?: 'light' | 'pill';
}

export function Select({ label, options, icon, tone = 'light', className, ...props }: SelectProps) {
  return (
    <label
      className={cn(
        'relative flex min-w-0 items-center gap-2 transition-colors',
        tone === 'pill'
          ? 'border-line text-ink-2 hover:bg-canvas h-9 rounded-full border bg-white pl-3 pr-8 text-sm'
          : 'text-ink focus-within:border-primary focus-within:ring-primary h-12 rounded-lg border border-[#80868b] bg-white pl-3 pr-9 text-sm focus-within:ring-1',
        className,
      )}
    >
      {icon && <span className="text-muted flex shrink-0 [&>svg]:size-[18px]">{icon}</span>}
      <span className="sr-only">{label}</span>
      <select
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
        aria-label={label}
        {...props}
      >
        {options.length === 0 && <option value="">Default</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span className="pointer-events-none truncate">
        {options.find((o) => o.value === props.value)?.label ?? options[0]?.label ?? 'Default'}
      </span>
      <ChevronDown
        className="text-muted pointer-events-none absolute right-2.5 size-4"
        aria-hidden
      />
    </label>
  );
}
