import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate, useSearchParams } from 'react-router';

import { MaterialCard } from '@/components/material-card';
import { AppText, BrandHeader, Chip } from '@/components/ui';
import { type FieldFilter, WallField } from '@/components/wall-field';
import { categories, categoryOfSub, innovations, localizedCategory, localizedSub, subcategoriesOf, UI_COPY } from '@/data';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { colors, space } from '@/theme';

/**
 * Product overview + filter (Figma "final designs", Frames 55 / 56):
 * «« / A@W header, "Innovations" heading, one horizontal filter line (white = selected, outline = idle):
 * "All", the picked group and subcategory, the group's other subcategories, the other groups; then the cards.
 * Everything lives in one scroll container so the header field scrolls away with the heading.
 * The header band is a live port of the material wall (WallField): forms coloured by the real
 * product photos; picking a filter recolours it with that selection and gathers a formation.
 */
export function MaterialListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialSub = searchParams.get('sub') ?? undefined;
  const initialCat = initialSub ? categoryOfSub(initialSub)?.key : undefined;

  const { lang, setResults, wall } = useAppState();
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

  // The visitor's zone on the touch wall follows the subcategory filter. A product group alone
  // has no zone on the wall (zones show one subcategory), so picking one leaves the wall.
  const pickCat = (key?: string) => {
    tap();
    setCat(key);
    setSub(undefined);
    wall.showSubcategory(undefined);
  };

  const pickSub = (name: string) => {
    tap();
    const next = sub === name ? undefined : name;
    setSub(next);
    wall.showSubcategory(next);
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

  // the picked filters sit right after "All": bring the line back to its start when they change
  const rowRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    rowRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, [cat, sub]);

  return (
    <main className="edge-stage relative h-full w-full overflow-hidden bg-bg">
      {/* edge-scroll: on phones the list scrolls on behind Safari's bars */}
      <div className="edge-scroll h-full w-full overflow-x-hidden overflow-y-auto overscroll-y-contain">
        <div
          className="relative"
          style={{ containerType: 'inline-size', paddingBottom: `calc(var(--safe-bottom) + ${space.xxxl}px)` }}
        >

          <header className="relative">
            {/* Header band: the only place the filter flight may appear */}
            <div className="relative" style={{ paddingTop: 'max(52px, calc(var(--safe-top) + 12px))' }}>
              <WallField filter={fieldFilter} />
              <BrandHeader onBack={goUp} backLabel={t.backToOverview} homeLabel={t.toHome} />

              <AppText as="h1" variant="hero" className="relative mt-[76px] px-3">
                {t.innovationsHeading}
              </AppText>
            </div>

            <div
              ref={rowRef}
              role="region"
              aria-label={t.productGroupsRegion}
              className="no-scrollbar mt-[7px] flex gap-2.5 overflow-x-auto px-3"
            >
              <Chip label={t.allFilter} selected={!cat} onClick={() => pickCat()} />
              {chips.map((c) => (
                <motion.div key={c.id} layout="position" transition={{ type: 'spring', stiffness: 520, damping: 42 }} className="shrink-0">
                  <Chip label={c.label} selected={c.selected} onClick={c.pick} />
                </motion.div>
              ))}
            </div>
          </header>

          <section aria-label={t.innovationsListRegion} className="relative mt-[15px] pr-[13px] pl-3">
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
