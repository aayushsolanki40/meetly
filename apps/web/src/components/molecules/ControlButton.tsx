import type { ReactNode } from 'react';
import { IconButton, Tooltip, type IconButtonVariant } from '@/components/atoms';
import { cn } from '@/lib/cn';

export interface ControlButtonProps {
  label: string;
  tooltip?: ReactNode;
  icon: ReactNode;
  onClick?: () => void;
  /** `off` renders the red "disabled device" state; `active` the highlighted toggle. */
  state?: 'default' | 'off' | 'active';
  disabled?: boolean;
  pressed?: boolean;
  badge?: ReactNode;
  className?: string;
  tooltipSide?: 'top' | 'bottom';
}

const stateToVariant: Record<NonNullable<ControlButtonProps['state']>, IconButtonVariant> = {
  default: 'control',
  off: 'danger',
  active: 'active',
};

/** Round call-control button with tooltip (mic, camera, present, …). */
export function ControlButton({
  label,
  tooltip,
  icon,
  onClick,
  state = 'default',
  disabled,
  pressed,
  badge,
  className,
  tooltipSide = 'top',
}: ControlButtonProps) {
  return (
    <Tooltip content={tooltip ?? label} side={tooltipSide}>
      <span className="relative inline-flex">
        <IconButton
          label={label}
          icon={icon}
          size="lg"
          variant={stateToVariant[state]}
          onClick={onClick}
          disabled={disabled}
          pressed={pressed}
          className={cn('max-sm:size-11', className)}
        />
        {badge}
      </span>
    </Tooltip>
  );
}
