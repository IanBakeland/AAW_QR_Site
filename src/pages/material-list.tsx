import { type UIEvent, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate, useSearchParams } from 'react-router';

import { MaterialCard } from '@/components/material-card';
import { AppText, BrandHeader, Chip } from '@/components/ui';
import { type FieldFilter, WallField } from '@/components/wall-field';
import { categories, categoryOfSub, innovations, localizedCategory, localizedSub, subcategoriesOf, UI_COPY } from '@/data';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { wallConnected } from '@/state/wall-link';
import { colors, motionTokens, space } from '@/theme';

// The «« / A@W bar: at rest its row sits BAR_TOP from the top (clear of a notch); stuck, BAR px stay
// in view: 10 px above the 46 px row.
const BAR_TOP = 'max(52px, calc(var(--safe-top) + 12px))';
const BAR_REST = `(${BAR_TOP} + 46px)`;
const BAR = 56;

/**
 * Product overview + filter (Figma "final designs", Frames 55 / 56):
 * «« / A@W header, "Innovations" heading, one horizontal filter line (white = selected, outline = idle):
 * "All", the picked group and subcategory, the group's other subcategories, the other groups; then the cards.
 * Everything lives in one scroll container so the header field scrolls away with the heading. The
 * «« / A@W bar and the filter line stick: the bar first scrolls up by its top margin, shrinking its
 * marks (--brand-shrink) and fading in a backdrop, then stays, with the filter line right under it.
 * Sticky offsets add --edge-top, the part of the scroller behind Safari's status bar (index.css).
 * The header band is a live port of the material wall (WallField): forms coloured by the real
 * product photos; picking a filter recolours it with that selection and gathers a formation.
 */
export function MaterialListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialSub = searchParams.get('sub') ?? undefined;
  const initialCat = initialSub ? categoryOfSub(initialSub)?.key : undefined;

  const { lang, setResults } = useAppState();
  const t = UI_COPY[lang];
  const [cat, setCat] = useState<string | undefined>(initialCat);
  const [sub, setSub] = useState<string | undefined>(initialSub);

  const data = useMemo(
    () => innovations.filter((i) => (!cat || i.category.en === cat) && (!sub || i.subcategory.en === sub)),
    [cat, sub],
  );

  // The wall field shows the active filter (subcategory wins over its product group).
  const fieldFilter = useMemo<FieldFilter>(
    () => (sub ? { key: `sub:${sub}`, ids: data.map((i) => i.id) } : cat ? { key: `cat:${cat}`, ids: data.map((i) => i.id) } : null),
    [cat, sub, data],
  );

  // Sync the currently filtered IDs to session state so the detail page knows the active selection.
  useEffect(() => {
    setResults(data.map((i) => i.id));
  }, [data, setResults]);

  // Filters only filter: the touch wall shows materials, not categories (an opened innovation).
  const pickCat = (key?: string) => {
    tap();
    setCat(key);
    setSub(undefined);
  };

  const pickSub = (name: string) => {
    tap();
    const next = sub === name ? undefined : name;
    setSub(next);
  };

  const pickCatRef = useRef(pickCat);
  const pickSubRef = useRef(pickSub);
  useEffect(() => {
    pickCatRef.current = pickCat;
    pickSubRef.current = pickSub;
  });

  const goUp = () => {
    tap();
    navigateBack(navigate, '/');
  };

  // One filter line: "All", then whatever is picked (group, subcategory), then the group's other
  // subcategories to refine with, then the other product groups.
  const chips = useMemo(() => {
    const groups = categories.map((c) => ({ id: `cat:${c.key}`, label: localizedCategory(c.key, lang), selected: cat === c.key, pick: () => pickCatRef.current(c.key) }));
    const subs = cat
      ? subcategoriesOf(cat).map((s) => ({ id: `sub:${s.name}`, label: localizedSub(s.name, lang), selected: sub === s.name, pick: () => pickSubRef.current(s.name) }))
      : [];
    const picked = [...groups.filter((c) => c.selected), ...subs.filter((c) => c.selected)];
    return [...picked, ...subs.filter((c) => !c.selected), ...groups.filter((c) => !c.selected)];
  }, [cat, sub, lang]);

  // The bar shrinks over the distance it scrolls before it sticks (its top margin, BAR_REST - BAR).
  // Once per frame, reading layout before writing: iOS fires scroll events faster than it paints, and
  // reading offsetHeight right after the previous write forced a style recalculation on every event.
  const barRef = useRef<HTMLDivElement | null>(null);
  const scrollFrame = useRef(0);
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const scroller = e.currentTarget;
    if (scrollFrame.current) return;
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = 0;
      const bar = barRef.current;
      if (!bar) return;
      const p = Math.min(1, scroller.scrollTop / Math.max(1, bar.offsetHeight - BAR)).toFixed(3);
      if (bar.style.getPropertyValue('--brand-shrink') !== p) bar.style.setProperty('--brand-shrink', p);
    });
  };
  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);

  // the picked filters sit right after "All": bring the line back to its start when they change
  const rowRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    rowRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, [cat, sub]);

  return (
    <main className="edge-stage relative h-full w-full overflow-hidden bg-bg">
      {/* edge-scroll: on phones the list scrolls on behind Safari's bars */}
      <div className="edge-scroll h-full w-full overflow-x-hidden overflow-y-auto overscroll-y-contain" onScroll={onScroll}>
        <div
          className="relative"
          style={{ containerType: 'inline-size', paddingBottom: `calc(var(--safe-bottom) + ${space.xxxl}px)` }}
        >

          {/* «« / A@W: sticks with BAR px left in view; the band below slides under it */}
          <div
            ref={barRef}
            className="pointer-events-none sticky z-30"
            style={{ top: `calc(var(--edge-top, 0px) + ${BAR}px - ${BAR_REST})`, paddingTop: BAR_TOP }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 bg-bg"
              style={{ top: 'calc(-1 * var(--edge-top, 0px))', opacity: 'var(--brand-shrink, 0)' }}
            />
            <BrandHeader onBack={goUp} backLabel={t.backToOverview} homeLabel={t.toHome} />
          </div>

          <header className="relative" style={{ marginTop: `calc(-1 * ${BAR_REST})` }}>
            {/* Header band: the only place the filter flight may appear */}
            <div className="relative" style={{ paddingTop: `calc${BAR_REST}` }}>
              <WallField filter={fieldFilter} />

              <AppText as="h1" variant="hero" className="relative mt-[76px] px-3">
                {t.innovationsHeading}
              </AppText>
              {/* one hint, once, where the picking starts (not on every card); full white, medium weight and
                  a soft shadow, because it sits on the drifting particles (thin muted type was unreadable) */}
              {wallConnected && (
                <AppText
                  as="p"
                  variant="bodyStrong"
                  className="relative mt-1.5 px-3 pb-1"
                  style={{ textShadow: '0 1px 8px rgba(10,10,12,0.9)' }}
                >
                  {t.wallHint}
                </AppText>
              )}
            </div>
          </header>

          {/* The filter line sticks right under the bar; cards fade out beneath it */}
          <div
            className="sticky z-20 bg-bg pt-2 pb-2 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-4 after:bg-gradient-to-b after:from-bg after:to-transparent after:content-['']"
            style={{ top: `calc(var(--edge-top, 0px) + ${BAR}px)`, marginTop: -1 }}
          >
            <div
              ref={rowRef}
              role="region"
              aria-label={t.productGroupsRegion}
              className="no-scrollbar flex gap-2.5 overflow-x-auto px-3"
            >
              <Chip label={t.allFilter} selected={!cat} onClick={() => pickCat()} />
              {chips.map((c) => (
                <motion.div key={c.id} layout="position" transition={motionTokens.snappy} className="shrink-0">
                  <Chip label={c.label} selected={c.selected} onClick={c.pick} />
                </motion.div>
              ))}
            </div>
          </div>

          <section aria-label={t.innovationsListRegion} className="relative mt-[7px] pr-[13px] pl-3">
            {data.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {data.map((item, index) => (
                  <MaterialCard key={item.id} item={item} index={index} lang={lang} showCategory={!cat} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-start gap-2 pt-7">
                <AppText as="h2" variant="heading">
                  {t.noResultsTitle}
                </AppText>
                <AppText as="p" variant="small" color={colors.muted}>
                  {t.noResultsEmpty}
                </AppText>
                <div className="mt-2">
                  <Chip label={t.allFilter} onClick={() => pickCat()} />
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
