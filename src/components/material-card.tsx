import { memo, useState } from 'react';
import { Link } from 'react-router';

import { type Innovation, type Lang, localizedCategory, UI_COPY } from '@/data';
import { tap } from '@/state/app-state';
import { colors } from '@/theme';
import { AppText, ForwardChevrons, Tag } from './ui';

type Props = {
  item: Innovation;
  index: number;
  lang: Lang;
  /** `lg` = overview list card, `sm` = "More at stand" card on the detail page. */
  size?: 'lg' | 'sm';
  /** Hide the product-group tag when the list is already filtered on that group (Figma Frame 56). */
  showCategory?: boolean;
};

/**
 * The three hand-drawn card variants from the Figma "final designs" overview (Vector 33 / 31 / 35),
 * cycled by list position. Each pairs an open white outline (top edge, left edge, slanted foot) with a
 * matching slanted photo crop.
 */
const VARIANTS = [
  {
    box: '0 0 416 213',
    d: 'M22 212L1 210V1H416',
    clip: 'polygon(0 0, 100% 0, 87% 100%, 0 95%)',
    top: { lg: 6, sm: 8 },
  },
  {
    box: '0 0 414 212',
    d: 'M25.5 211L1 208V27L194.5 16L413.5 1',
    clip: 'polygon(0 4%, 100% 0, 100% 100%, 0 94%)',
    top: { lg: 26, sm: 20 },
  },
  {
    box: '0 0 405 205',
    d: 'M29.5 200.5L1 204V1H405',
    clip: 'polygon(0 0, 100% 0, 100% 91%, 3% 100%)',
    top: { lg: 6, sm: 8 },
  },
] as const;

/**
 * Innovation card (Figma "final designs", Frame 55): slanted photo left; exhibitor, title and white
 * tags right; »»» in the bottom-right corner.
 *
 * The whole card is one stretched <Link> on the title (`after:absolute after:inset-0`) inside a
 * `relative` <article>, so the card stays fully tappable with valid HTML5 semantics.
 */
export const MaterialCard = memo(function MaterialCard({ item, index, lang, size = 'lg', showCategory = true }: Props) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const t = UI_COPY[lang];
  const v = VARIANTS[index % VARIANTS.length];
  const lg = size === 'lg';
  // First 6 cards sit above the fold on mobile: keep them eager (with index 0 as LCP) and defer the rest
  // via CSS `content-visibility: auto` + native lazy loading so scrolling 214 cards stays smooth.
  const deferred = lg && index >= 6;
  const isLcp = lg && index === 0;

  return (
    <article
      className={`group relative flex transition-opacity duration-100 active:opacity-80 ${deferred ? 'card-deferred' : ''}`}
      style={{
        paddingTop: v.top[size],
        paddingLeft: 7,
        paddingRight: lg ? 12 : 8,
        paddingBottom: lg ? 40 : 18,
      }}
    >
      <svg
        aria-hidden="true"
        viewBox={v.box}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      >
        <path d={v.d} stroke={colors.paper} strokeWidth={lg ? 2 : 1} fill="none" vectorEffect="non-scaling-stroke" />
      </svg>

      <div
        className="relative shrink-0 self-start overflow-hidden bg-raised"
        style={{
          width: lg ? '41%' : 96,
          aspectRatio: lg ? '169 / 165' : '96 / 94',
          clipPath: v.clip,
        }}
      >
        {item.images[0] ? (
          <img
            src={item.images[0]}
            alt=""
            loading={deferred || !lg ? 'lazy' : undefined}
            fetchPriority={isLcp ? 'high' : undefined}
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-250 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : null}
      </div>

      <div className={`flex min-w-0 flex-1 flex-col ${lg ? 'pt-[15px] pl-2' : 'pt-3.5 pl-2.5'}`}>
        <AppText variant="exhibitor" lines={1}>
          {item.exhibitor}
        </AppText>

        <h2 className="m-0 mt-[5px]">
          <Link
            to={`/materials/${encodeURIComponent(item.id)}`}
            onClick={() => tap()}
            aria-label={`${item.title[lang]}, ${item.exhibitor}, ${t.standTag(item.stand)}`}
            className="no-underline after:absolute after:inset-0 after:z-0 after:content-['']"
          >
            <AppText variant="cardHeading" lines={3} className="group-hover:underline">
              {item.title[lang]}
            </AppText>
          </Link>
        </h2>

        {/* Overview only: start of the description, clamped to 2 lines with an ellipsis (…) */}
        {lg ? (
          <AppText as="p" variant="small" color={colors.textSoft} lines={2} className="mt-1.5">
            {item.description[lang]}
          </AppText>
        ) : null}

        <div className={`flex items-start gap-[7px] ${lg ? 'mt-auto flex-col pt-3' : 'mt-2.5 flex-wrap'}`}>
          <Tag size="lg" label={t.standTag(item.stand)} />
          {showCategory ? <Tag size="lg" label={localizedCategory(item.category.en, lang)} /> : null}
        </div>
      </div>

      {lg ? (
        <span className="pointer-events-none absolute right-2 bottom-[3px]">
          <ForwardChevrons />
        </span>
      ) : null}
    </article>
  );
});
