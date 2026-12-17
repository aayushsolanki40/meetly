import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '@/components/atoms';
import { cn } from '@/lib/cn';

export interface SidePanelProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

/** White floating panel on the right of the stage (full-screen sheet on mobile). */
export function SidePanel({ title, onClose, children, className }: SidePanelProps) {
  return (
    <aside
      aria-label={title}
      className={cn(
        'animate-slide-in-right text-ink flex flex-col overflow-hidden bg-white',
        'max-md:fixed max-md:inset-0 max-md:z-40',
        'md:my-0 md:w-[360px] md:shrink-0 md:rounded-xl',
        className,
      )}
    >
      <header className="flex h-16 shrink-0 items-center justify-between pl-6 pr-2">
        <h2 className="text-lg font-normal">{title}</h2>
        <IconButton label={`Close ${title.toLowerCase()}`} icon={<X />} onClick={onClose} />
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </aside>
  );
}
