import { materialColors } from '@/theme';

import {
  CATEGORY_LABELS,
  detectDeviceLang,
  LANGS,
  type Lang,
  type Localized,
  localizeAisle,
  localizeZone,
  SUBCATEGORY_LABELS,
  UI_COPY,
} from './i18n';
import raw from './innovations.json';

export { detectDeviceLang, LANGS, type Lang, type Localized, localizeAisle, localizeZone, UI_COPY };

export type Innovation = {
  id: string;
  exhibitor: string;
  stand: number;
  /** Scan & Pin link from the export. One link per exhibitor, not per product. */
  pinUrl: string;
  title: Localized;
  description: Localized;
  category: Localized;
  subcategory: Localized;
  images: string[];
};

export const innovations = raw as Innovation[];
export const allInnovationIds = innovations.map((i) => i.id);

/**
 * Product groups (CategorieEN). Short labels follow the Figma wireframe chips; colours follow the
 * styleboard's Le Corbusier material mapping (facade → red ochre, surfaces → sand, energy → amber,
 * openings/sky → cerulean).
 */
export const categories = [
  { key: 'Interior finishing', short: 'Interior finishing', color: materialColors.sand },
  { key: 'Building systems', short: 'Building systems', color: materialColors.amber },
  { key: 'Carcass, building envelope', short: 'Building envelope', color: materialColors.redOchre },
  { key: 'Software & Digital Services', short: 'Software & digital', color: materialColors.cerulean },
] as const;

export type Category = (typeof categories)[number];
export type SubcategoryCount = { name: string; count: number };

// Pre-indexed lookup tables and lowercase search strings built once at module load.
// This keeps card lookups O(1) and avoids allocating/lowercasing strings on every search keystroke.
const categoryByKey = new Map<string, Category>(categories.map((c) => [c.key, c]));
const innovationById = new Map<string, Innovation>();
const innovationsByStand = new Map<number, Innovation[]>();
const subLocalizedByEn = new Map<string, Localized>();
const catLocalizedByEn = new Map<string, Localized>();
const categoryBySub = new Map<string, Category>();
const searchHaystack: Record<Lang, Map<string, string>> = {
  en: new Map(),
  nl: new Map(),
  fr: new Map(),
};

for (const item of innovations) {
  innovationById.set(item.id, item);

  const standList = innovationsByStand.get(item.stand);
  if (standList) standList.push(item);
  else innovationsByStand.set(item.stand, [item]);

  if (!subLocalizedByEn.has(item.subcategory.en)) subLocalizedByEn.set(item.subcategory.en, item.subcategory);
  if (!catLocalizedByEn.has(item.category.en)) catLocalizedByEn.set(item.category.en, item.category);
  if (!categoryBySub.has(item.subcategory.en)) {
    categoryBySub.set(item.subcategory.en, categoryByKey.get(item.category.en) ?? categories[0]);
  }

  for (const lang of LANGS) {
    searchHaystack[lang].set(
      item.id,
      `${item.title[lang]} ${item.exhibitor} ${item.subcategory[lang]} ${item.description[lang]} stand ${item.stand}`.toLowerCase(),
    );
  }
}

// Shared empty fallbacks keep referential equality so React memos/effects don't re-run on misses.
const EMPTY_INNOVATIONS: Innovation[] = [];
const EMPTY_SUBCATEGORIES: SubcategoryCount[] = [];

export const countBy = (pick: (i: Innovation) => string) => {
  const counts: Record<string, number> = {};
  for (const i of innovations) counts[pick(i)] = (counts[pick(i)] ?? 0) + 1;
  return counts;
};

const subcategoriesByCategory = new Map<string, SubcategoryCount[]>(
  categories.map((c) => {
    const counts = countBy((i) => (i.category.en === c.key ? i.subcategory.en : ''));
    delete counts[''];
    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
    return [c.key, sorted];
  }),
);

export const categoryOf = (item: Innovation): Category => categoryByKey.get(item.category.en) ?? categories[0];

export const categoryOfSub = (sub: string): Category | undefined => categoryBySub.get(sub);

export const byId = (id: string) => innovationById.get(id);

export const atStand = (stand: number) => innovationsByStand.get(stand) ?? EMPTY_INNOVATIONS;

/** Subcategories of a group, most products first. */
export const subcategoriesOf = (categoryKey: string) => subcategoriesByCategory.get(categoryKey) ?? EMPTY_SUBCATEGORIES;

export const localizedSub = (en: string, lang: Lang) =>
  SUBCATEGORY_LABELS[en]?.[lang] ?? subLocalizedByEn.get(en)?.[lang] ?? en;

export const localizedCategory = (key: string, lang: Lang) =>
  CATEGORY_LABELS[key]?.[lang] ?? catLocalizedByEn.get(key)?.[lang] ?? key;

export function search(items: Innovation[], query: string, lang: Lang) {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  const haystacks = searchHaystack[lang];
  return items.filter((i) => haystacks.get(i.id)?.includes(q));
}

/**
 * Extracts `{ city, year }` from the Scan & Pin URL slug (e.g. "architect-work-frankfurt-2026")
 * because the Excel export has no dedicated City or Year column.
 */
export const edition = (() => {
  const slug = /event_slug=([^&]+)/.exec(innovations[0]?.pinUrl ?? '')?.[1] ?? '';
  const m = /architect-work-(.+)-(\d{4})$/.exec(slug);
  return { city: m?.[1].replace(/-/g, ' ') ?? '', year: m?.[2] ?? '' };
})();
