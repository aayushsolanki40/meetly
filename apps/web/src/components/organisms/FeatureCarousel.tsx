import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Link2, Lock, Users } from 'lucide-react';
import { IconButton } from '@/components/atoms';
import { cn } from '@/lib/cn';

const SLIDES = [
  {
    title: 'Get a link you can share',
    body: 'Click New meeting to get a link you can send to people you want to meet with.',
    icon: Link2,
    tint: 'from-[#e8f0fe] to-[#d2e3fc]',
    accent: '#1a73e8',
  },
  {
    title: 'See everyone together',
    body: 'An adaptive grid, spotlight and screen sharing keep everyone in view.',
    icon: Users,
    tint: 'from-[#e6f4ea] to-[#ceead6]',
    accent: '#188038',
  },
  {
    title: 'Your meeting is safe',
    body: 'Media flows peer-to-peer and is always encrypted in transit.',
    icon: Lock,
    tint: 'from-[#fef7e0] to-[#feefc3]',
    accent: '#e37400',
  },
];

function Illustration({ index }: { index: number }) {
  const slide = SLIDES[index]!;
  const Icon = slide.icon;
  return (
    <div
      className={cn(
        'relative mx-auto flex size-64 items-center justify-center rounded-full bg-gradient-to-br sm:size-[300px]',
        slide.tint,
      )}
    >
      <div className="grid grid-cols-2 gap-2.5">
        {['#4f46e5', '#0ea5a4', '#e8710a', '#d01884'].map((c, i) => (
          <div
            key={c}
            className="flex h-16 w-24 items-end justify-start rounded-lg p-1.5 shadow-md sm:h-20 sm:w-28"
            style={{
              background: `linear-gradient(135deg, ${c}, ${c}cc)`,
              transform: `rotate(${[-4, 3, 2, -3][i]}deg)`,
            }}
          >
            <span className="h-1.5 w-10 rounded-full bg-white/80" />
          </div>
        ))}
      </div>
      <span
        className="shadow-elevated absolute -right-1 bottom-6 flex size-16 items-center justify-center rounded-full bg-white"
        style={{ color: slide.accent }}
      >
        <Icon className="size-8" aria-hidden />
      </span>
    </div>
  );
}

export function FeatureCarousel() {
  const [index, setIndex] = useState(0);
  const go = (delta: number) => setIndex((i) => (i + delta + SLIDES.length) % SLIDES.length);

  useEffect(() => {
    const id = setInterval(() => go(1), 6000);
    return () => clearInterval(id);
  }, [index]);

  const slide = SLIDES[index]!;
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Meetly features"
      className="flex flex-col items-center gap-6 text-center"
    >
      <div className="flex items-center gap-2 sm:gap-6">
        <IconButton label="Previous slide" icon={<ChevronLeft />} onClick={() => go(-1)} />
        <div key={index} className="animate-fade-in">
          <Illustration index={index} />
        </div>
        <IconButton label="Next slide" icon={<ChevronRight />} onClick={() => go(1)} />
      </div>
      <div
        key={`t-${index}`}
        className="animate-fade-in flex max-w-sm flex-col gap-2"
        aria-live="polite"
      >
        <h2 className="text-ink text-2xl">{slide.title}</h2>
        <p className="text-muted text-sm">{slide.body}</p>
      </div>
      <div className="flex gap-2" role="tablist" aria-label="Choose slide">
        {SLIDES.map((s, i) => (
          <button
            key={s.title}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Slide ${i + 1}`}
            onClick={() => setIndex(i)}
            className={cn(
              'size-2 rounded-full transition-colors',
              i === index ? 'bg-primary' : 'bg-line',
            )}
          />
        ))}
      </div>
    </section>
  );
}
