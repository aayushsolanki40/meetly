import { useEffect, useRef, type ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export interface VideoElementProps extends Omit<ComponentProps<'video'>, 'src'> {
  stream: MediaStream | null;
  mirrored?: boolean;
  fit?: 'cover' | 'contain';
}

/** <video> bound to a MediaStream. Always muted — audio is rendered separately. */
export function VideoElement({
  stream,
  mirrored,
  fit = 'cover',
  className,
  ...props
}: VideoElementProps) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) el.srcObject = stream;
    if (stream) void el.play().catch(() => undefined);
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={cn(
        'size-full',
        fit === 'cover' ? 'object-cover' : 'object-contain',
        mirrored && 'mirror',
        className,
      )}
      {...props}
    />
  );
}
