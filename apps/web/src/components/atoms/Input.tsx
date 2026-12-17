import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends Omit<ComponentProps<'input'>, 'size'> {
  label: string;
  /** Visually hide the label but keep it for assistive tech. */
  hideLabel?: boolean;
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
  hint?: string;
  error?: string;
  inputClassName?: string;
}

export function Input({
  label,
  hideLabel,
  leadingIcon,
  trailing,
  hint,
  error,
  className,
  inputClassName,
  id,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = error || hint ? `${inputId}-desc` : undefined;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label
        htmlFor={inputId}
        className={cn('text-ink-2 text-sm font-medium', hideLabel && 'sr-only')}
      >
        {label}
      </label>
      <div
        className={cn(
          'focus-within:border-primary focus-within:ring-primary flex h-12 items-center gap-3 rounded-lg border bg-white px-3 transition-colors focus-within:ring-1',
          error ? 'border-danger' : 'hover:border-ink border-[#80868b]',
        )}
      >
        {leadingIcon && <span className="text-muted flex [&>svg]:size-5">{leadingIcon}</span>}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'text-ink placeholder:text-muted h-full min-w-0 flex-1 bg-transparent text-base outline-none',
            inputClassName,
          )}
          {...props}
        />
        {trailing}
      </div>
      {(error || hint) && (
        <p id={describedBy} className={cn('px-1 text-xs', error ? 'text-danger' : 'text-muted')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
