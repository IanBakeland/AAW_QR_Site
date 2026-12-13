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

export const categoryOfSub = (sub: string): Category | undefined => categoryBySub.get(sub);

export const byId = (id: string) => innovationById.get(id);

export const atStand = (stand: number) => innovationsByStand.get(stand) ?? EMPTY_INNOVATIONS;

export type Country = 'be' | 'nl' | 'lu' | 'fr';
const EXAMPLE_COUNTRIES: Country[] = ['be', 'nl', 'lu', 'fr'];

/**
 * STAND-IN, not in the Excel export: a country of origin per exhibitor (Benelux or France), picked from a
 * hash of the exhibitor's name, so every product of one exhibitor shows the same flag. Shown
 * without a marker at the client's request (an exception to AGENTS.md rule 2). Replace with a real `Country`
 * column in data/source/innovations.xlsx.
 */
export function exampleCountry(exhibitor: string): Country {
  let h = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < exhibitor.length; i++) h = Math.imul(h ^ exhibitor.charCodeAt(i), 0x01000193);
  return EXAMPLE_COUNTRIES[(h >>> 0) % EXAMPLE_COUNTRIES.length];
}

/** Subcategories of a group, most products first. */
export const subcategoriesOf = (categoryKey: string) => subcategoriesByCategory.get(categoryKey) ?? EMPTY_SUBCATEGORIES;

export const localizedSub = (en: string, lang: Lang) =>
  SUBCATEGORY_LABELS[en]?.[lang] ?? subLocalizedByEn.get(en)?.[lang] ?? en;

export const localizedCategory = (key: string, lang: Lang) =>
  CATEGORY_LABELS[key]?.[lang] ?? catLocalizedByEn.get(key)?.[lang] ?? key;

// ─── Search ───
// Client-side: 214 innovations, scored per keystroke in well under a millisecond, so no index library and
// no debounce. Everything is compared lowercase and without accents ("facade" finds "Façade"), with
// punctuation as word breaks ("ln line" finds "LN-LINE"). Every query word must match somewhere; where it
// matches decides the order. Nothing is added to the data: a result is always text the export contains.

/** Where a word matches, and what that is worth. Description last: long texts match almost anything. */
const FIELD_WEIGHT = { exhibitor: 8, title: 6, titleEn: 5, group: 4, description: 1 } as const;
type Field = keyof typeof FIELD_WEIGHT;
const STAND_EXACT = 100; // "120" is stand 120 before anything that merely contains 120
const STAND_PREFIX = 6; // "12" also finds stands 120–129, below a name match
const WORD_START = 3; // a word that starts with the query word ("alu" → "aluminium") beats one that contains it
const PHRASE = 12; // the whole query, as typed, in the exhibitor or title
const MIN_INSIDE = 3; // shorter query words only match at the start of a word ("ln", not every "...ln...")
const STAND_WORDS = new Set(['stand', 'standnummer', 'nr', 'no']); // "stand 120" = "120"

/** Lowercase, no accents, punctuation as spaces, with a leading space so " word" finds word starts. */
const fold = (text: string) =>
  ' ' +
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

type Indexed = { item: Innovation; fields: [Field, string][]; words: string[] };

/** Levenshtein distance, stopping once it passes max (query words against title / exhibitor words). */
function within(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, row[j]);
    }
    if (best > max) return false;
    prev = row;
  }
  return prev[b.length] <= max;
}

const searchIndex = new Map<Lang, Indexed[]>();
function indexFor(lang: Lang) {
  let index = searchIndex.get(lang);
  if (!index) {
    index = innovations.map((item) => {
      const fields: [Field, string][] = [
        ['exhibitor', fold(item.exhibitor)],
        ['title', fold(item.title[lang])],
        // the name on the stand is often the English one
        ...(lang === 'en' ? [] : ([['titleEn', fold(item.title.en)]] as [Field, string][])),
        ['group', fold(`${item.subcategory[lang]} ${item.category[lang]}`)],
        ['description', fold(item.description[lang])],
      ];
      const names = fields.filter(([f]) => f !== 'description').map(([, text]) => text);
      const words = [...new Set(names.join(' ').split(' ').filter((w) => w.length >= 4))];
      return { item, fields, words };
    });
    searchIndex.set(lang, index);
  }
  return index;
}

/** Score of one query word in one innovation; 0 = no match (the innovation is then left out). */
function scoreWord(e: Indexed, word: string) {
  if (/^\d+$/.test(word)) {
    const stand = String(e.item.stand);
    if (stand === word) return STAND_EXACT;
    let score = stand.startsWith(word) ? STAND_PREFIX : 0;
    // numbers in names ("XS4", "F10"), never in descriptions: "30 mm" is not what a visitor looks for
    for (const [field, text] of e.fields) {
      if (field !== 'description' && text.includes(` ${word}`)) score = Math.max(score, FIELD_WEIGHT[field] * WORD_START);
    }
    return score;
  }
  let score = 0;
  for (const [field, text] of e.fields) {
    if (field === 'description' && word.length < MIN_INSIDE) continue; // "a" starts a word in every text
    const weight = FIELD_WEIGHT[field];
    if (text.includes(` ${word}`)) score = Math.max(score, weight * WORD_START);
    else if (word.length >= MIN_INSIDE && text.includes(word)) score = Math.max(score, weight);
  }
  // a small typo in a name: one letter off from 4 letters on, two from 8 ("sallto", "aluminum")
  if (!score && word.length >= 4) {
    const max = word.length >= 8 ? 2 : 1;
    if (e.words.some((w) => within(word, w, max) || (w.length > word.length && within(word, w.slice(0, word.length), max)))) {
      score = FIELD_WEIGHT.group;
    }
  }
  return score;
}

export type StandHit = { stand: number; exhibitor: string; count: number };
export type SearchResult = { items: Innovation[]; stands: StandHit[] };
const NO_RESULT: SearchResult = { items: EMPTY_INNOVATIONS, stands: [] };

/**
 * Innovations matching every word of the query, best first, plus the stands it points at: an exact stand
 * number, or an exhibitor whose name matches (at most MAX_STANDS), so the route is one tap away.
 */
const MAX_STANDS = 3;
export function search(query: string, lang: Lang): SearchResult {
  const words = fold(query).split(' ').filter(Boolean);
  const hasNumber = words.some((w) => /^\d+$/.test(w));
  const terms = hasNumber ? words.filter((w) => !STAND_WORDS.has(w)) : words;
  if (!terms.length) return NO_RESULT;
  const phrase = ` ${terms.join(' ')}`;

  const hits: { e: Indexed; score: number; order: number; standMatch: boolean }[] = [];
  indexFor(lang).forEach((e, order) => {
    let score = 0;
    for (const w of terms) {
      const s = scoreWord(e, w);
      if (!s) return;
      score += s;
    }
    const [[, exhibitor], [, title]] = e.fields;
    if (exhibitor.includes(phrase) || title.includes(phrase)) score += PHRASE;
    const standMatch =
      terms.some((w) => String(e.item.stand) === w) ||
      (!hasNumber && phrase.length > MIN_INSIDE && terms.every((w) => exhibitor.includes(` ${w}`)));
    hits.push({ e, score, order, standMatch });
  });
  hits.sort((a, b) => b.score - a.score || a.order - b.order);

  const stands = new Map<number, StandHit>();
  for (const h of hits) {
    if (!h.standMatch) continue;
    const s = stands.get(h.e.item.stand);
    if (s) s.count++;
    else if (stands.size < MAX_STANDS) stands.set(h.e.item.stand, { stand: h.e.item.stand, exhibitor: h.e.item.exhibitor, count: 1 });
  }
  return { items: hits.map((h) => h.e.item), stands: [...stands.values()] };
}

/** Configured prototype edition displayed across Home and Material List headers. */
export const edition = { city: 'Kortrijk', year: '2027' } as const;
