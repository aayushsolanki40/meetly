import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type IconButtonVariant =
  'control' | 'active' | 'danger' | 'ghost' | 'ghost-light' | 'overlay';
export type IconButtonSize = 'xs' | 'sm' | 'md' | 'lg';

const variants: Record<IconButtonVariant, string> = {
  control: 'bg-control text-white hover:bg-control-hover',
  active: 'bg-accent-soft text-[#062e6f] hover:bg-[#bcd3fb]',
  danger: 'bg-danger text-white hover:bg-danger-hover',
  ghost: 'text-white/90 hover:bg-white/10',
  'ghost-light': 'text-muted hover:bg-ink/[0.06] hover:text-ink',
  overlay: 'bg-black/45 text-white backdrop-blur-sm hover:bg-black/60',
};

const sizes: Record<IconButtonSize, string> = {
  xs: 'size-7 [&>svg]:size-4',
  sm: 'size-9 [&>svg]:size-5',
  md: 'size-10 [&>svg]:size-5',
  lg: 'size-12 [&>svg]:size-6',
};

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children'> {
  /** Accessible label (also used as the default tooltip text). */
  label: string;
  icon: ReactNode;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  pressed?: boolean;
}

export function IconButton({
  label,
  icon,
  variant = 'ghost-light',
  size = 'md',
  pressed,
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
}
