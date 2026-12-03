import { useEffect, useRef, useState } from 'react';

import { type Lang, UI_COPY } from '@/data';
import { tap } from '@/state/app-state';
import { colors } from '@/theme';

type Props = {
  images: string[];
  title: string;
  categoryColor: string;
  height: number;
  lang: Lang;
};

/**
 * Native CSS scroll-snap hero gallery (Modern Web Guidance: carousel + optimize-image-priority).
 * - First image is elevated with fetchPriority="high" (LCP candidate); off-screen slides use fetchPriority="low" + loading="lazy".
 * - Active slide marker widens into a short pill alongside colour change so active state never relies on colour alone (WCAG 1.4.1).
 * - Settles via native `scrollend` with a debounced `scroll` fallback, announcing slide changes politely to assistive tech.
 */
export function ImageCarousel({ images, title, categoryColor, height, lang }: Props) {
  const t = UI_COPY[lang];
  const tRef = useRef(t);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);
  const [settledAnnouncement, setSettledAnnouncement] = useState('');
  const settledIndexRef = useRef(0);
  // Tracks programmatic dot-tap scrolls so intermediate scroll events don't flicker the active dot.
  const pendingTargetRef = useRef<number | null>(null);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || images.length <= 1) return;

    let rafId = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const getNearestSlide = () => {
      const w = Math.max(1, track.clientWidth);
      return Math.max(0, Math.min(images.length - 1, Math.round(track.scrollLeft / w)));
    };

    const onSettled = () => {
      const idx = getNearestSlide();
      pendingTargetRef.current = null;
      setActive(idx);
      if (idx !== settledIndexRef.current) {
        settledIndexRef.current = idx;
        setSettledAnnouncement(tRef.current.slideAnnounce(idx + 1, images.length));
      }
    };

    const onScroll = () => {
      if (pendingTargetRef.current === null && !rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const idx = getNearestSlide();
          setActive((prev) => (prev === idx ? prev : idx));
        });
      }
      // Fallback for browsers without native `scrollend` (e.g. older Safari) so settlement still fires.
      if (!('onscrollend' in window)) {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(onSettled, 140);
      }
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    if ('onscrollend' in window) {
      track.addEventListener('scrollend', onSettled, { passive: true });
    }

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(settleTimer);
      track.removeEventListener('scroll', onScroll);
      if ('onscrollend' in window) {
        track.removeEventListener('scrollend', onSettled);
      }
    };
  }, [images.length]);

  const goToSlide = (idx: number) => {
    const track = trackRef.current;
    if (!track || idx === active) return;
    tap();
    pendingTargetRef.current = idx;
    setActive(idx);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({
      left: idx * track.clientWidth,
      behavior: reduced ? 'auto' : 'smooth',
    });
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t.carouselAria(title)}
      className="relative w-full overflow-hidden bg-raised"
      style={{ height }}
    >
      <div
        ref={trackRef}
        tabIndex={images.length > 1 ? 0 : undefined}
        role="group"
        aria-label={t.productImagesAria}
        className="carousel-track no-scrollbar h-full w-full"
      >
        {images.map((uri, i) => (
          <div
            key={`${uri}-${i}`}
            role="group"
            aria-roledescription="slide"
            aria-label={t.slideOf(i + 1, images.length)}
            className="relative h-full w-full shrink-0 bg-raised"
          >
            <img
              src={uri}
              alt={t.photoAlt(title, i + 1, images.length)}
              fetchPriority={i === 0 ? 'high' : 'low'}
              loading={i === 0 ? undefined : 'lazy'}
              decoding="async"
              className="h-full w-full object-cover select-none"
              draggable={false}
            />
          </div>
        ))}
      </div>

      <p className="sr-only-live" role="status" aria-live="polite">
        {settledAnnouncement}
      </p>

      {images.length > 1 ? (
        <nav
          aria-label={t.choosePhoto}
          className="absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-1"
        >
          {images.map((uri, i) => {
            const isCurrent = i === active;
            return (
              <button
                key={`${uri}-${i}`}
                type="button"
                aria-label={t.goToPhoto(i + 1)}
                aria-current={isCurrent ? 'true' : undefined}
                onClick={() => goToSlide(i)}
                className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center border-0 bg-transparent p-1.5"
              >
                <span
                  className={`block h-[7px] rounded-full transition-all duration-150 ${
                    isCurrent ? 'w-4' : 'w-[7px]'
                  }`}
                  style={{ backgroundColor: isCurrent ? colors.text : colors.dotIdle }}
                />
              </button>
            );
          })}
        </nav>
      ) : null}

      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[3px]"
        style={{ backgroundColor: categoryColor }}
        aria-hidden="true"
      />
    </section>
  );
}
