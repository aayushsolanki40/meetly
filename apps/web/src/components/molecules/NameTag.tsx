import { cn } from '@/lib/cn';

export function NameTag({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        'max-w-[calc(100%-1rem)] truncate text-sm font-medium text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.6)]',
        className,
      )}
    >
      {name}
    </span>
  );
}
