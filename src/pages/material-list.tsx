import { type KeyboardEvent, type RefObject, type UIEvent, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { MaterialCard } from '@/components/material-card';
import { AppText, BrandHeader, Chip, GoArrow, Icon, MapPinGlyph } from '@/components/ui';
import { type FieldFilter, WallField } from '@/components/wall-field';
import {
  categories,
  categoryOfSub,
  innovations,
  type Lang,
  localizedCategory,
  localizedSub,
  search,
  type StandHit,
  subcategoriesOf,
  UI_COPY,
} from '@/data';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { wallConnected } from '@/state/wall-link';
import { colors, motionTokens, space, type } from '@/theme';

// The «« / A@W bar: at rest its row sits BAR_TOP from the top (clear of a notch); stuck, BAR px stay
// in view: 10 px above the 46 px row.
const BAR_TOP = 'max(52px, calc(var(--safe-top) + 12px))';
const BAR_REST = `(${BAR_TOP} + 46px)`;
const BAR = 56;
const SAVE_QUERY_MS = 300; // the query goes into the URL (?q=) after a pause, so Back from a result restores it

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
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSub = searchParams.get('sub') ?? undefined;
  const initialCat = initialSub ? categoryOfSub(initialSub)?.key : undefined;

  const { lang, setResults } = useAppState();
  const t = UI_COPY[lang];
  const [cat, setCat] = useState<string | undefined>(initialCat);
  const [sub, setSub] = useState<string | undefined>(initialSub);

  // Search: the filter line turns into a search field. It searches all innovations (the filters wait
  // until it is closed); an empty field shows the list as it was.
  const [searching, setSearching] = useState(searchParams.has('q'));
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const typed = useDeferredValue(query); // typing stays instant; the list follows a frame later if busy
  const found = useMemo(() => (searching && typed.trim() ? search(typed, lang) : null), [searching, typed, lang]);

  const data = useMemo(
    () => innovations.filter((i) => (!cat || i.category.en === cat) && (!sub || i.subcategory.en === sub)),
    [cat, sub],
  );

  // The wall field shows the active filter (subcategory wins over its product group).
  const fieldFilter = useMemo<FieldFilter>(
    () => (sub ? { key: `sub:${sub}`, ids: data.map((i) => i.id) } : cat ? { key: `cat:${cat}`, ids: data.map((i) => i.id) } : null),
    [cat, sub, data],
  );

  const shown = found ? found.items : data;

  // Sync the shown IDs to session state so the detail page's Previous / Next walks this selection.
  useEffect(() => {
    setResults(shown.map((i) => i.id));
  }, [shown, setResults]);

  // ?q= in the URL (replaced, not pushed): Back from a result comes back to the same search
  const saveQuery = () => {
    const next = new URLSearchParams(window.location.search);
    if (searching) next.set('q', query);
    else next.delete('q');
    if (next.toString() !== window.location.search.replace(/^\?/, '')) setSearchParams(next, { replace: true });
  };
  const saveQueryRef = useRef(saveQuery);
  useEffect(() => {
    saveQueryRef.current = saveQuery;
  });
  useEffect(() => {
    const id = setTimeout(() => saveQueryRef.current(), SAVE_QUERY_MS);
    return () => clearTimeout(id);
  }, [searching, query]);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openSearch = () => {
    tap();
    // render the field now, inside this tap: iOS only opens the keyboard for a focus() during a user gesture.
    // The heading band leaves while searching, so the field sits right under the bar and the results get
    // the screen above the keyboard, whatever the scroll position (iOS moves it when the keyboard opens).
    flushSync(() => setSearching(true));
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
    inputRef.current?.focus({ preventScroll: true });
  };
  const closeSearch = () => {
    tap();
    setSearching(false);
    setQuery('');
  };
  const clearQuery = () => {
    tap();
    setQuery('');
    inputRef.current?.focus();
  };
  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') e.currentTarget.blur(); // "Search" on the keyboard: hide it, show the results
    if (e.key === 'Escape') closeSearch();
  };
  // dragging the list puts the keyboard away, as in iOS's own lists
  const onTouchMove = () => {
    if (document.activeElement === inputRef.current) inputRef.current?.blur();
  };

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
      <div
        ref={scrollerRef}
        className="edge-scroll h-full w-full overflow-x-hidden overflow-y-auto overscroll-y-contain"
        onScroll={onScroll}
        onTouchMove={searching ? onTouchMove : undefined}
      >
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

          {!searching && (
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
          )}

          {/* The filter line sticks right under the bar; cards fade out beneath it. The search starts
              from its first button and takes the line's place, so it costs no extra height. */}
          <div
            className="sticky z-20 bg-bg pt-2 pb-2 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-4 after:bg-gradient-to-b after:from-bg after:to-transparent after:content-['']"
            style={{ top: `calc(var(--edge-top, 0px) + ${BAR}px)`, marginTop: -1 }}
          >
            {searching ? (
              <SearchField
                inputRef={inputRef}
                query={query}
                lang={lang}
                onChange={setQuery}
                onClear={clearQuery}
                onCancel={closeSearch}
                onKeyDown={onSearchKey}
              />
            ) : (
              <div
                ref={rowRef}
                role="region"
                aria-label={t.productGroupsRegion}
                className="no-scrollbar flex gap-2.5 overflow-x-auto px-3"
              >
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label={t.openSearch}
                  className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center border border-solid border-paper bg-transparent p-0 transition-opacity duration-100 select-none hover:opacity-90 active:opacity-65"
                >
                  <Icon name="search" size={20} color={colors.text} />
                </button>
                <Chip label={t.allFilter} selected={!cat} onClick={() => pickCat()} />
                {chips.map((c) => (
                  <motion.div key={c.id} layout="position" transition={motionTokens.snappy} className="shrink-0">
                    <Chip label={c.label} selected={c.selected} onClick={c.pick} />
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          {found ? (
            // a tap on a result saves the query first (the debounced save may not have run yet)
            <section
              aria-label={t.innovationsListRegion}
              className="relative mt-[7px] pr-[13px] pl-3"
              onClickCapture={saveQuery}
            >
              <AppText as="p" variant="label" color={colors.muted} aria-live="polite" className="mb-2.5">
                {found.items.length ? t.searchCount(found.items.length) : ''}
              </AppText>
              {found.stands.length > 0 && (
                <div className="mb-3.5 flex flex-col gap-2">
                  {found.stands.map((s) => (
                    <StandRow key={s.stand} hit={s} lang={lang} />
                  ))}
                </div>
              )}
              {found.items.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  {found.items.map((item, index) => (
                    <MaterialCard key={item.id} item={item} index={index} lang={lang} size="sm" />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-start gap-2 pt-4">
                  <AppText as="h2" variant="heading">
                    {t.noResultsTitle}
                  </AppText>
                  <AppText as="p" variant="small" color={colors.muted}>
                    {t.noResultsQuery(typed.trim())}
                  </AppText>
                </div>
              )}
            </section>
          ) : (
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
          )}
        </div>
      </div>
    </main>
  );
}

/**
 * The search field in the filter line's place: same height and white outline as the chips, the accent
 * blue on focus. 16 px text, or iOS zooms the page in on focus.
 */
function SearchField({
  inputRef,
  query,
  lang,
  onChange,
  onClear,
  onCancel,
  onKeyDown,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  lang: Lang;
  onChange: (q: string) => void;
  onClear: () => void;
  onCancel: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
}) {
  const t = UI_COPY[lang];
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : motionTokens.ui, ease: motionTokens.ease }}
      className="flex items-center gap-1 pr-1 pl-3"
    >
      <label className="flex h-[42px] min-w-0 flex-1 cursor-text items-center border border-solid border-paper pl-3 transition-colors duration-200 focus-within:border-accent focus-within:shadow-[inset_0_0_0_1px_var(--color-accent)]">
        <Icon name="search" size={18} color={colors.text} />
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          value={query}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t.searchPlaceholder}
          aria-label={t.openSearch}
          className="search-input h-full min-w-0 flex-1 border-0 bg-transparent py-0 pr-1 pl-2.5 text-text caret-accent placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none"
          style={{ ...type.bodyLg, fontWeight: 400 }}
        />
        {query ? (
          <button
            type="button"
            aria-label={t.clearSearch}
            onPointerDown={(e) => e.preventDefault()} // keep the keyboard open
            onClick={onClear}
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center border-0 bg-transparent p-0 active:opacity-60"
          >
            <Icon name="close" size={16} color={colors.text} />
          </button>
        ) : null}
      </label>
      <button
        type="button"
        onClick={onCancel}
        className="h-[44px] shrink-0 border-0 bg-transparent px-2.5 text-text transition-opacity duration-100 select-none active:opacity-60"
      >
        <AppText variant="tagLg">{t.cancelSearch}</AppText>
      </button>
    </motion.div>
  );
}

/** A stand the query names (its number, or its exhibitor): straight to the route, as Find on map does. */
function StandRow({ hit, lang }: { hit: StandHit; lang: Lang }) {
  const t = UI_COPY[lang];
  return (
    <Link
      to={`/stand/${hit.stand}`}
      onClick={() => tap()}
      aria-label={t.standRouteAria(hit.exhibitor, hit.stand)}
      className="flex min-h-[52px] items-center gap-3 bg-accent py-2 pr-4 pl-3 no-underline transition-[scale,filter] duration-100 select-none active:scale-[0.98] active:brightness-90"
    >
      <MapPinGlyph />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <AppText variant="exhibitor" lines={1} style={{ fontSize: 13, lineHeight: '15px' }}>
          {hit.exhibitor}
        </AppText>
        <AppText variant="bodyStrong" style={{ fontWeight: 700 }}>
          {t.standTag(hit.stand)} · {t.findOnMap}
        </AppText>
      </span>
      <GoArrow />
    </Link>
  );
}
