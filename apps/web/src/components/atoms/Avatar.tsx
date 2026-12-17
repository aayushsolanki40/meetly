import { cn } from '@/lib/cn';
import { colorFromName, initials } from '@/lib/format';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const sizes: Record<AvatarSize, string> = {
  xs: 'size-6 text-xs',
  sm: 'size-8 text-sm',
  md: 'size-10 text-base',
  lg: 'size-20 text-3xl',
  xl: 'size-32 text-5xl',
};

export interface AvatarProps {
  name: string;
  size?: AvatarSize;
  className?: string;
  /** Adds a pulsing ring (used for the active speaker on camera-off tiles). */
  speaking?: boolean;
}

export function Avatar({ name, size = 'md', className, speaking }: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium text-white',
        sizes[size],
        speaking && 'animate-pulse-ring',
        className,
      )}
      style={{ backgroundColor: colorFromName(name) }}
    >
      {initials(name)}
    </span>
  );
}
