import { motion, useScroll, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { ImageCarousel } from '@/components/image-carousel';
import { AppText, Button, Chevrons, Icon, IconButton, LanguageSwitch, Tag } from '@/components/ui';
import { allInnovationIds, atStand, byId, categoryOf, type Innovation, localizedCategory, UI_COPY } from '@/data';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { colors, space } from '@/theme';

const LONG = 520;

export function MaterialDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { lang } = useAppState();
  const t = UI_COPY[lang];
  const item = byId(decodeURIComponent(id));

  if (!item) {
    return (
      <main className="flex h-full w-full flex-col items-center justify-center gap-4 bg-bg p-7">
        <AppText as="h1" variant="heading">
          {t.notFoundTitle}
        </AppText>
        <div className="w-full max-w-[260px]">
          <Button label={t.backToInnovations} onClick={() => navigate('/materials', { replace: true })} />
        </div>
      </main>
    );
  }

  // Keying by item.id resets scroll position, carousel slide, and "Read more" state on Previous / Next
  return <MaterialDetailView key={item.id} item={item} />;
}

function MaterialDetailView({ item }: { item: Innovation }) {
  const navigate = useNavigate();
  const { lang, setLang, pinned, togglePin, results } = useAppState();
  const t = UI_COPY[lang];
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [viewWidth, setViewWidth] = useState(390);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setViewWidth(Math.max(320, Math.round(el.clientWidth)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const heroH = Math.round(viewWidth * 0.8);
  // Drive the sticky header's opacity directly from scrollY via MotionValue so scrolling stays 60–120 fps
  // without triggering React re-renders. Fades in over the last 70 px before the hero clears the top bar.
  const { scrollY } = useScroll({ container: scrollRef });
  const barOpacity = useTransform(scrollY, [Math.max(0, heroH - 140), Math.max(1, heroH - 70)], [0, 1]);

  const cat = categoryOf(item);
  const isPinned = pinned.has(item.id);
  const more = atStand(item.stand).filter((i) => i.id !== item.id);
  const order = results.length ? results : allInnovationIds;
  const pos = order.indexOf(item.id);
  const prev = pos > 0 ? order[pos - 1] : undefined;
  const next = pos >= 0 && pos < order.length - 1 ? order[pos + 1] : undefined;
  const desc = item.description[lang];

  // Use `replace: true` so stepping through Previous / Next does not stack dozens of history entries;
  // tapping Back always returns straight to the list.
  const go = (to?: string) => {
    if (!to) return;
    tap();
    navigate(`/materials/${encodeURIComponent(to)}`, { replace: true });
  };

  const goBack = () => {
    tap();
    navigateBack(navigate, '/materials');
  };

  return (
    <main className="relative h-full w-full overflow-hidden bg-bg">
      <div
        ref={scrollRef}
        className="h-full w-full overflow-y-auto overscroll-y-contain"
        style={{ paddingBottom: `calc(var(--safe-bottom) + ${space.xxxl}px)` }}
      >
        <ImageCarousel
          images={item.images}
          title={item.title[lang]}
          categoryColor={cat.color}
          height={heroH}
          lang={lang}
        />

        <div className="flex flex-col gap-4 px-7 pt-7">
          <div className="flex items-center gap-3">
            <AppText variant="label" color={colors.muted} lines={1} className="min-w-0 flex-1">
              {item.exhibitor}
            </AppText>
            <LanguageSwitch
              lang={lang}
              onChange={(next) => {
                tap();
                setLang(next);
              }}
            />
          </div>

          <AppText as="h1" variant="title">
            {item.title[lang]}
          </AppText>

          <div className="flex flex-wrap gap-2">
            <Tag label={t.standTag(item.stand)} strong />
            <Tag label={localizedCategory(item.category.en, lang)} />
            <Tag label={item.subcategory[lang]} />
          </div>

          <div>
            <AppText
              as="p"
              variant="body"
              color={colors.textSoft}
              lines={expanded || desc.length <= LONG ? undefined : 9}
            >
              {desc}
            </AppText>
            {desc.length > LONG ? (
              <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                className="relative mt-2 border-0 bg-transparent p-0 after:absolute after:-inset-2.5 after:content-['']"
              >
                <AppText variant="label" color={colors.accent}>
                  {expanded ? t.showLess : t.readMore}
                </AppText>
              </button>
            ) : null}
          </div>

          <Button
            label={isPinned ? t.pinnedViaScanPin : t.pinMaterial}
            icon={isPinned ? 'check' : 'pin'}
            variant={isPinned ? 'accent' : 'primary'}
            onClick={() => togglePin(item.id)}
          />

          <Link
            to={`/stand/${item.stand}?from=${encodeURIComponent(item.id)}`}
            onClick={() => tap()}
            className="flex items-center gap-3 border border-line bg-surface px-4 py-3.5 no-underline transition-opacity duration-100 hover:opacity-90 active:opacity-70"
          >
            <div className="min-w-0 flex-1">
              <AppText as="div" variant="bodyStrong">
                {t.findAtStand(item.stand)}
              </AppText>
              <AppText as="div" variant="small" color={colors.muted}>
                {t.routeFromInstallation}
              </AppText>
            </div>
            <Chevrons />
          </Link>

          {more.length > 0 ? (
            <>
              <hr className="my-1 border-0 border-t border-line" />
              <AppText as="h2" variant="heading">
                {t.moreAtStandHeading(item.stand)}
              </AppText>
              <div className="flex flex-col gap-3">
                {more.map((m) => (
                  <Link
                    key={m.id}
                    to={`/materials/${encodeURIComponent(m.id)}`}
                    onClick={() => tap()}
                    className="flex items-center gap-3 bg-surface pr-3 no-underline transition-opacity duration-100 hover:opacity-90 active:opacity-70"
                  >
                    {m.images[0] ? (
                      <img
                        src={m.images[0]}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-[72px] w-[72px] shrink-0 bg-raised object-cover"
                      />
                    ) : (
                      <div className="h-[72px] w-[72px] shrink-0 bg-raised" />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1 py-2">
                      <AppText variant="cardTitle" lines={2} style={{ fontSize: '13px', lineHeight: '16px' }}>
                        {m.title[lang]}
                      </AppText>
                      <AppText variant="small" color={colors.muted} style={{ fontSize: '12px' }}>
                        {m.subcategory[lang]}
                      </AppText>
                    </div>
                    <Icon name="forward" size={18} color={colors.muted} />
                  </Link>
                ))}
              </div>
            </>
          ) : null}

          <nav aria-label={t.paginationAria} className="flex items-center justify-between pt-3">
            <button
              type="button"
              disabled={!prev}
              onClick={() => go(prev)}
              className="inline-flex min-h-[44px] items-center gap-1.5 border-0 bg-transparent p-0 transition-opacity duration-100 disabled:opacity-30"
            >
              <Icon name="back" size={18} />
              <AppText variant="bodyStrong" style={{ fontSize: '14px' }}>
                {t.previous}
              </AppText>
            </button>

            <AppText variant="label" color={colors.faint}>
              {pos >= 0 ? `${pos + 1} / ${order.length}` : ''}
            </AppText>

            <button
              type="button"
              disabled={!next}
              onClick={() => go(next)}
              className="inline-flex min-h-[44px] items-center gap-1.5 border-0 bg-transparent p-0 transition-opacity duration-100 disabled:opacity-30"
            >
              <AppText variant="bodyStrong" style={{ fontSize: '14px' }}>
                {t.next}
              </AppText>
              <Icon name="forward" size={18} />
            </button>
          </nav>
        </div>
      </div>

      {/* Solid header bar fades in once the hero scrolls away so floating buttons never overlap text */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-end justify-center border-b border-line bg-bg px-[76px] pb-[15px]"
        style={{
          height: `calc(var(--safe-top) + ${space.sm + 52}px)`,
          opacity: barOpacity,
        }}
      >
        <AppText variant="cardTitle" lines={1} className="text-center" style={{ fontSize: '14px' }}>
          {item.title[lang]}
        </AppText>
      </motion.div>

      <div
        className="pointer-events-none absolute inset-x-4 z-30 flex justify-between"
        style={{ top: `calc(var(--safe-top) + ${space.sm}px)` }}
      >
        <IconButton onDark aria-label={t.back} onClick={goBack} className="pointer-events-auto">
          <Icon name="back" />
        </IconButton>
        <IconButton
          onDark
          aria-label={isPinned ? t.unpinMaterial : t.pinMaterial}
          aria-pressed={isPinned}
          onClick={() => togglePin(item.id)}
          className="pointer-events-auto"
        >
          <Icon name="pin" color={isPinned ? colors.accent : colors.text} filled={isPinned} />
        </IconButton>
      </div>
    </main>
  );
}
