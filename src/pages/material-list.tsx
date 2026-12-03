import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { MaterialCard } from '@/components/material-card';
import { AppText, Chip, Icon, IconButton, LanguageSwitch } from '@/components/ui';
import {
  categories,
  categoryOfSub,
  countBy,
  edition,
  innovations,
  localizedCategory,
  localizedSub,
  search,
  subcategoriesOf,
  UI_COPY,
} from '@/data';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { colors, space, type } from '@/theme';

const catCounts = countBy((i) => i.category.en);

export function MaterialListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialSub = searchParams.get('sub') ?? undefined;
  const initialCat = initialSub ? categoryOfSub(initialSub)?.key : undefined;

  const { lang, setLang, pinned, togglePin, setResults } = useAppState();
  const t = UI_COPY[lang];
  const [cat, setCat] = useState<string | undefined>(initialCat);
  const [sub, setSub] = useState<string | undefined>(initialSub);
  const [query, setQuery] = useState('');

  const catRowRef = useRef<HTMLDivElement | null>(null);
  const subRowRef = useRef<HTMLDivElement | null>(null);
  const scrolledRef = useRef({ cat: false, sub: false });

  const data = useMemo(() => {
    const filtered = innovations.filter((i) => (!cat || i.category.en === cat) && (!sub || i.subcategory.en === sub));
    return search(filtered, query, lang);
  }, [cat, sub, query, lang]);

  // Sync the currently filtered IDs to session state so Previous / Next on the detail page
  // walks through this selection instead of jumping across all 214 innovations.
  useEffect(() => {
    setResults(data.map((i) => i.id));
  }, [data, setResults]);

  const pickCat = (key?: string) => {
    tap();
    setCat(key);
    setSub(undefined);
  };

  const pickSub = (name: string) => {
    tap();
    setSub(sub === name ? undefined : name);
  };

  const goUp = () => {
    tap();
    navigateBack(navigate, '/');
  };

  return (
    <main
      className="flex h-full w-full flex-col bg-bg"
      style={{ paddingTop: 'var(--safe-top)' }}
    >
      <header className="shrink-0 border-b border-line">
        <div className="relative flex items-center justify-center px-5">
          <IconButton aria-label={t.backToOverview} onClick={goUp}>
            <Icon name="down" size={26} rotate={180} />
          </IconButton>
          <div className="absolute right-5">
            <LanguageSwitch
              compact
              lang={lang}
              onChange={(next) => {
                tap();
                setLang(next);
              }}
            />
          </div>
        </div>

        <div className="mt-1 flex items-end justify-between px-5">
          <AppText as="h1" variant="display">
            {t.innovationsHeading}
          </AppText>
          <AppText variant="label" color={colors.muted} className="mb-[5px]">
            {data.length} ·{' '}
            <AppText variant="label" color={colors.accent}>
              {edition.city}
            </AppText>{' '}
            {edition.year}
          </AppText>
        </div>

        <div className="mx-5 mt-4 flex h-[44px] items-center gap-2 border border-line bg-surface pl-3 transition-colors focus-within:border-paper">
          <Icon name="search" size={18} color={colors.muted} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-text placeholder:text-faint focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            style={type.body}
          />
          {query ? (
            <IconButton
              aria-label={t.clearSearch}
              onClick={() => setQuery('')}
              style={{ width: 36, height: 36 }}
            >
              <Icon name="close" size={16} color={colors.muted} />
            </IconButton>
          ) : null}
        </div>

        <div
          ref={catRowRef}
          role="region"
          aria-label={t.productGroupsRegion}
          className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3"
        >
          <Chip
            label={t.allFilter}
            count={innovations.length}
            selected={!cat}
            onClick={() => pickCat()}
          />
          {categories.map((c) => (
            <Chip
              key={c.key}
              label={localizedCategory(c.key, lang)}
              count={catCounts[c.key]}
              dot={c.color}
              selected={cat === c.key}
              onClick={() => pickCat(c.key)}
              // Scroll the deep-linked category chip into view once on mount (e.g. arriving from Home
              // via /materials?sub=...) without fighting the user's manual scrolling afterwards.
              buttonRef={(el) => {
                if (el && !scrolledRef.current.cat && c.key === initialCat && catRowRef.current) {
                  scrolledRef.current.cat = true;
                  catRowRef.current.scrollLeft = Math.max(0, el.offsetLeft - space.xl);
                }
              }}
            />
          ))}
        </div>

        {cat ? (
          <div
            ref={subRowRef}
            role="region"
            aria-label={t.subcategoriesRegion}
            className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-3"
          >
            {subcategoriesOf(cat).map((s) => {
              const isSelected = sub === s.name;
              return (
                <button
                  key={s.name}
                  ref={(el) => {
                    if (el && !scrolledRef.current.sub && s.name === initialSub && subRowRef.current) {
                      scrolledRef.current.sub = true;
                      subRowRef.current.scrollLeft = Math.max(0, el.offsetLeft - space.xl);
                    }
                  }}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => pickSub(s.name)}
                  className="mr-2 shrink-0 border-0 border-b-2 bg-transparent px-0 py-1.5 transition-opacity duration-100 hover:opacity-85 active:opacity-60 select-none"
                  style={{ borderBottomColor: isSelected ? colors.accent : 'transparent' }}
                >
                  <AppText variant="chip" color={isSelected ? colors.text : colors.muted}>
                    {localizedSub(s.name, lang)}{' '}
                    <AppText variant="chip" color={colors.faint}>
                      {s.count}
                    </AppText>
                  </AppText>
                </button>
              );
            })}
          </div>
        ) : null}
      </header>

      <section
        aria-label={t.innovationsListRegion}
        className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-5 pt-5"
        style={{ paddingBottom: `calc(var(--safe-bottom) + ${space.xxxl}px)` }}
      >
        {data.length > 0 ? (
          <div className="flex flex-col gap-3">
            {data.map((item, index) => (
              <MaterialCard
                key={item.id}
                item={item}
                index={index}
                lang={lang}
                pinned={pinned.has(item.id)}
                onPin={togglePin}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-2 pt-7">
            <AppText as="h2" variant="heading">
              {t.noResultsTitle}
            </AppText>
            <AppText as="p" variant="small" color={colors.muted}>
              {query.trim() ? t.noResultsQuery(query) : t.noResultsEmpty}
            </AppText>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                pickCat();
              }}
              className="mt-2 border-0 bg-paper px-3 py-2.5 transition-opacity duration-100 hover:opacity-90 active:opacity-65"
            >
              <AppText variant="chip" color={colors.ink}>
                {t.clearSearchAndFilters}
              </AppText>
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
