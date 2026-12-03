import { memo, useState } from 'react';
import { Link } from 'react-router';

import { atStand, categoryOf, type Innovation, type Lang, localizedCategory, UI_COPY } from '@/data';
import { tap } from '@/state/app-state';
import { colors } from '@/theme';
import { AppText, Icon, IconButton, Tag } from './ui';

type Props = {
  item: Innovation;
  index: number;
  lang: Lang;
  pinned: boolean;
  onPin: (id: string) => void;
};

/**
 * List card from the Figma "material list" wireframe: image left (108 px),
 * exhibitor → title → excerpt → stand/subcategory tags → group + "+N more at this stand".
 *
 * Uses a stretched <Link> inside <article> so the pin <button> is a sibling, keeping HTML5
 * semantics valid (no <button> nested inside <a>) while keeping the entire card tappable.
 */
export const MaterialCard = memo(function MaterialCard({ item, index, lang, pinned, onPin }: Props) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const more = atStand(item.stand).length - 1;
  const cat = categoryOf(item);
  const t = UI_COPY[lang];
  // First 6 cards sit above the fold on mobile: keep them eager (with index 0 as LCP) and defer the rest
  // via CSS `content-visibility: auto` + native lazy loading so scrolling 214 cards stays smooth.
  const deferred = index >= 6;
  const isLcp = index === 0;

  return (
    <article
      className={`group relative flex min-h-[172px] bg-surface transition-opacity duration-100 active:opacity-80 ${
        deferred ? 'card-deferred' : ''
      }`}
    >
      <div className="relative w-[108px] shrink-0 overflow-hidden bg-raised">
        {item.images[0] ? (
          <img
            src={item.images[0]}
            alt=""
            loading={deferred ? 'lazy' : undefined}
            fetchPriority={isLcp ? 'high' : undefined}
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-250 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : null}
        <div
          className=" absolute inset-x-0 bottom-0 h-[3px]"
          style={{ backgroundColor: cat.color }}
          aria-hidden="true"
        />
        <IconButton
          onDark
          aria-label={pinned ? t.unpinCardAria(item.title[lang]) : t.pinCardAria(item.title[lang])}
          aria-pressed={pinned}
          onClick={() => onPin(item.id)}
          className="absolute top-0 right-0 z-10"
          style={{ width: 36, height: 36 }}
        >
          <Icon name="pin" size={16} strokeWidth={1.6} color={pinned ? colors.accent : colors.text} filled={pinned} />
        </IconButton>
      </div>

      <div className="flex min-w-0 flex-1 flex-col px-4 py-3.5">
        <AppText variant="label" color={colors.muted} lines={1}>
          {item.exhibitor}
        </AppText>

        <h2 className="m-0 mt-1">
          <Link
            to={`/materials/${encodeURIComponent(item.id)}`}
            onClick={() => tap()}
            aria-label={`${item.title[lang]}, ${item.exhibitor}, ${t.standTag(item.stand)}`}
            className="no-underline after:absolute after:inset-0 after:z-0 after:content-['']"
          >
            <AppText variant="cardTitle" lines={3} className="group-hover:underline">
              {item.title[lang]}
            </AppText>
          </Link>
        </h2>

        <AppText as="p" variant="small" color={colors.muted} lines={2} className="mt-1.5">
          {item.description[lang]}
        </AppText>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Tag label={t.standTag(item.stand)} strong />
          <Tag label={item.subcategory[lang]} maxWidth={140} />
        </div>

        <AppText variant="small" color={colors.faint} lines={1} className="mt-2" style={{ fontSize: '11px' }}>
          {localizedCategory(item.category.en, lang)}
          {more > 0 ? `  ·  ${t.moreAtStandInline(more)}` : ''}
        </AppText>
      </div>
    </article>
  );
});
