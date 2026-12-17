import { useCallback, useId, useRef, useState, type ReactNode } from 'react';
import { useDismiss } from '@/hooks/useDismiss';
import { cn } from '@/lib/cn';

export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  checked?: boolean;
  danger?: boolean;
}

export interface MenuProps {
  /** Render prop receiving props that must be spread on the trigger button. */
  trigger: (props: {
    onClick: () => void;
    'aria-expanded': boolean;
    'aria-haspopup': 'menu';
    'aria-controls': string;
  }) => ReactNode;
  items: MenuItem[];
  align?: 'start' | 'end';
  placement?: 'top' | 'bottom';
  tone?: 'light' | 'dark';
  className?: string;
}

export function Menu({
  trigger,
  items,
  align = 'start',
  placement = 'bottom',
  tone = 'light',
  className,
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, close, open);

  return (
    <div ref={ref} className={cn('relative inline-flex', className)}>
      {trigger({
        onClick: () => setOpen((o) => !o),
        'aria-expanded': open,
        'aria-haspopup': 'menu',
        'aria-controls': id,
      })}
      {open && (
        <ul
          id={id}
          role="menu"
          className={cn(
            'animate-pop shadow-menu absolute z-50 min-w-60 overflow-hidden rounded-lg py-2',
            tone === 'light' ? 'text-ink bg-white' : 'bg-panel-dark text-white',
            align === 'start' ? 'left-0' : 'right-0',
            placement === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-3',
          )}
        >
          {items.map((item) => (
            <li key={item.id} role="none">
              <button
                type="button"
                role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
                aria-checked={item.checked}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
                className={cn(
                  'flex h-12 w-full items-center gap-4 px-4 text-left text-sm transition-colors [&>svg]:size-5 [&>svg]:shrink-0',
                  tone === 'light' ? 'hover:bg-ink/[0.06]' : 'hover:bg-white/10',
                  item.danger && 'text-danger',
                )}
              >
                {item.icon}
                <span className="flex-1">{item.label}</span>
                {item.checked && <span className="bg-accent size-2 rounded-full" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
