import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'tonal' | 'outline' | 'text' | 'danger' | 'dark';
export type ButtonSize = 'sm' | 'md' | 'lg';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white shadow-sm hover:bg-primary-hover hover:shadow-md active:bg-primary-active disabled:bg-ink/10 disabled:text-ink/40 disabled:shadow-none',
  tonal: 'bg-primary-soft text-primary hover:bg-[#d2e3fc] disabled:opacity-50',
  outline:
    'border border-line bg-white text-primary hover:bg-primary-soft/60 hover:border-[#d2e3fc] disabled:text-ink/40',
  text: 'text-primary hover:bg-primary-soft/70 disabled:text-ink/40 disabled:hover:bg-transparent',
  danger: 'bg-danger text-white hover:bg-danger-hover disabled:opacity-50',
  dark: 'bg-accent text-[#062e6f] hover:bg-accent-soft disabled:opacity-50',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
};

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  leadingIcon,
  trailingIcon,
  fullWidth,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-medium tracking-[0.01em] transition-all duration-150 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {leadingIcon && <span className="-ml-1 flex shrink-0 [&>svg]:size-5">{leadingIcon}</span>}
      {children}
      {trailingIcon && <span className="-mr-1 flex shrink-0 [&>svg]:size-5">{trailingIcon}</span>}
    </button>
  );
}
