import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { ImageCarousel } from '@/components/image-carousel';
import { MaterialCard } from '@/components/material-card';
import { AppText, BrandHeader, Button, PinGlyph, Tag } from '@/components/ui';
import { atStand, byId, type Innovation, type Lang, localizedCategory, UI_COPY } from '@/data';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { colors } from '@/theme';

/**
 * Figma frames are 440 px wide. The page scales with the viewport via container query units, so
 * `px(n)` turns a Figma x/y value into the matching `cqw` length.
 */
const px = (n: number) => `${((n / 440) * 100).toFixed(3)}cqw`;

/**
 * Descriptions, laid out to read on a phone without changing a word:
 * - The exhibitor's own structure first. The English text keeps the export's line breaks
 *   (scripts/import-excel.py): every line is a paragraph, lines starting with - • ✔ + * form a list.
 * - A paragraph longer than PARA_MAX (the NL / FR translations are one block) is cut at sentence ends into
 *   paragraphs of about PARA_TARGET. Intl.Segmenter finds the sentences; it tells "i.e." and "30 mm." apart.
 * - A short first sentence ("Reduced to the maximum.") is the lead.
 * Without Intl.Segmenter (Safari before 14.1) long paragraphs stay whole.
 */
const PARA_TARGET = 260; // characters per cut paragraph: about five lines in the detail panel
const PARA_MAX = 480; // a paragraph up to this length stays whole (about nine lines)
const PARA_MIN = 90; // a shorter last piece joins the one before it
const LEAD_MAX = 160; // a first sentence up to this length is the lead, in a text longer than LEAD_TEXT
const LEAD_TEXT = 300;
const BULLET = /^[-–•✔+*]\s+/;

type Block = { kind: 'lead' | 'p'; text: string } | { kind: 'list'; items: string[] };

function sentencesOf(text: string, lang: Lang) {
  if (typeof Intl.Segmenter !== 'function') return [text];
  return [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text)].map((s) => s.segment.trim()).filter(Boolean);
}

/** Sentences into paragraphs of about PARA_TARGET characters. */
function group(sentences: string[]) {
  const out: string[] = [];
  let current = '';
  for (const s of sentences) {
    current = current ? `${current} ${s}` : s;
    if (current.length >= PARA_TARGET) {
      out.push(current);
      current = '';
    }
  }
  if (current && out.length && current.length < PARA_MIN) out[out.length - 1] += ` ${current}`;
  else if (current) out.push(current);
  return out;
}

function layoutDescription(text: string, lang: Lang): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = line.match(BULLET);
    const last = blocks.at(-1);
    if (!line) continue;
    if (!bullet) blocks.push({ kind: 'p', text: line });
    else if (last?.kind === 'list') last.items.push(line.slice(bullet[0].length));
    else blocks.push({ kind: 'list', items: [line.slice(bullet[0].length)] });
  }

  const first = blocks[0];
  if (first?.kind === 'p' && text.length > LEAD_TEXT) {
    const [lead, ...rest] = sentencesOf(first.text, lang);
    if (lead.length <= LEAD_MAX && (rest.length || blocks.length > 1)) {
      blocks.splice(0, 1, { kind: 'lead', text: lead }, ...(rest.length ? [{ kind: 'p' as const, text: rest.join(' ') }] : []));
    }
  }

  return blocks.flatMap((b) =>
    b.kind === 'p' && b.text.length > PARA_MAX ? group(sentencesOf(b.text, lang)).map((t) => ({ kind: 'p' as const, text: t })) : [b],
  );
}

function Description({ text, lang }: { text: string; lang: Lang }) {
  const blocks = layoutDescription(text, lang);
  return (
    <div className="mt-[22px] flex flex-col gap-3">
      {blocks.map((b, i) => {
        if (b.kind === 'list') {
          return (
            // role: Safari drops list semantics with list-style none
            <ul key={i} role="list" className="m-0 flex list-none flex-col gap-1.5 p-0">
              {b.items.map((item, j) => (
                <li key={j} className="flex gap-2.5">
                  <span aria-hidden="true" className="mt-[9px] size-[5px] shrink-0 bg-accent" />
                  <AppText variant="bodyLg" style={{ textWrap: 'pretty' }}>
                    {item}
                  </AppText>
                </li>
              ))}
            </ul>
          );
        }
        // the lead, and a short "Advantages at a glance:" right above a list, in medium weight
        const next = blocks[i + 1];
        const strong = b.kind === 'lead' || (next?.kind === 'list' && b.text.endsWith(':') && b.text.length <= 60);
        return (
          <AppText key={i} as="p" variant="bodyLg" style={{ textWrap: 'pretty', fontWeight: strong ? 500 : undefined }}>
            {b.text}
          </AppText>
        );
      })}
    </div>
  );
}

/**
 * Photos light behind the header (mostly white): there the «« and A@W turn black. Judged from the
 * 8 x 8 colour grid of each innovation's photo (particle-palettes.json, also used by the particles;
 * the image host sends no CORS headers, so the site cannot read the photo's pixels itself): mean
 * linear luminance of the cells under the header (rows 2-3, columns 2-6) above LIGHT.
 * ponytail: only the first photo has a grid (the wall's copy); other slides keep white marks.
 * Per-slide grids need scripts/extract-palettes.py to sample every image.
 */
const LIGHT = 0.4; // linear luminance 0..1; from about here white marks become hard to read
let lightPhotos: Promise<Set<string>> | undefined;
const loadLightPhotos = () =>
  (lightPhotos ??= import('@/data/particle-palettes.json').then(({ default: grids }) => {
    const channel = (hex: string, i: number) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const lum = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 2) + 0.0722 * channel(hex, 4);
    const light = new Set<string>();
    for (const [id, grid] of Object.entries(grids as Record<string, string>)) {
      let sum = 0;
      for (const row of [1, 2]) for (let col = 1; col <= 5; col++) sum += lum(grid.slice((row * 8 + col) * 6, (row * 8 + col) * 6 + 6));
      if (sum / 10 > LIGHT) light.add(id);
    }
    return light;
  }));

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

  // Keying by item.id resets the panel scroll position and carousel slide when moving between innovations
  return <MaterialDetailView key={item.id} item={item} />;
}

/**
 * Product detail (Figma "final designs", Frames 52–54): full-bleed photo carousel with diamond
 * indicators, «« / A@W header, blue "FIND AT <stand> ↗" block, and a black content panel that overlaps
 * the photo inside an open white bracket. The panel scrolls on its own; the photo stays put.
 */
function MaterialDetailView({ item }: { item: Innovation }) {
  const navigate = useNavigate();
  const { lang, wall } = useAppState();
  const t = UI_COPY[lang];
  const more = atStand(item.stand).filter((i) => i.id !== item.id);

  // Opening an innovation forms it in the visitor's zone on the touch wall.
  useEffect(() => wall.showInnovation(item.id), [wall, item.id]);

  const [slide, setSlide] = useState(0);
  const [lightFirst, setLightFirst] = useState(false);
  useEffect(() => {
    let live = true;
    loadLightPhotos().then((light) => live && setLightFirst(light.has(item.id)), () => undefined);
    return () => {
      live = false;
    };
  }, [item.id]);

  const goBack = () => {
    tap();
    navigateBack(navigate, '/materials');
  };

  return (
    <main className="edge-stage relative h-full w-full overflow-hidden bg-bg" style={{ containerType: 'inline-size' }}>
      {/* on phones the photo runs up behind Safari's status bar (--edge-top is 0 elsewhere) */}
      <div className="absolute inset-x-0 z-0" style={{ top: 'calc(-1 * var(--edge-top, 0px))' }}>
        <ImageCarousel
          images={item.images}
          title={item.title[lang]}
          height={`calc(${px(421)} + var(--edge-top, 0px))`}
          lang={lang}
          dotsBottom={`calc(${px(421 - 281)} + 66px)`} // above the map button
          onSlide={setSlide}
        />
      </div>

      {/* Figma "Rectangle 29": photo fades into the black hall behind the panel. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 z-10"
        style={{
          top: px(290),
          height: px(140),
          backgroundImage: `linear-gradient(to bottom, rgba(30,30,38,0) 4.327%, ${colors.ink} 71.635%)`,
        }}
      />

      <div className="absolute inset-x-0 z-30" style={{ top: 'max(52px, calc(var(--safe-top) + 12px))' }}>
        <BrandHeader onBack={goBack} backLabel={t.back} homeLabel={t.toHome} dark={lightFirst && slide === 0} />
      </div>

      <RouteLink item={item} lang={lang} />

      {/* Figma "Rectangle 24": open white bracket; the panel covers its top and right edges. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-10 border-3 border-solid border-paper"
        style={{
          left: px(47),
          right: px(20),
          top: px(306),
          bottom: 'calc(var(--safe-bottom) + 48px)',
        }}
      />

      <article
        className="absolute right-0 z-20 overflow-x-hidden overflow-y-auto overscroll-y-contain bg-ink"
        style={{
          left: px(62),
          top: px(281),
          bottom: 'calc(var(--safe-bottom) + 51px)',
        }}
      >
        <div className="flex flex-col pt-[17px] pr-[22px] pb-6 pl-[13px]">
          <AppText variant="exhibitor" lines={1} className="mt-3">
            {item.exhibitor}
          </AppText>

          <AppText as="h1" variant="title" className="mt-[13px]">
            {item.title[lang]}
          </AppText>

          <div className="mt-[13px] flex flex-wrap gap-2">
            <Tag label={t.standTag(item.stand)} />
            <Tag label={localizedCategory(item.category.en, lang)} />
            <Tag label={item.subcategory[lang]} />
          </div>

          <Description text={item.description[lang]} lang={lang} />

          {/* The exhibitor's own Scan & Pin page on A@W's site (one link per exhibitor in the export).
              An accent block like Find on map; the box-with-arrow glyph says it leaves the app, and it opens in a new tab. */}
          <a
            href={item.pinUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => tap()}
            aria-label={t.scanPinAria(item.exhibitor)}
            className="mt-[23px] flex min-h-[60px] w-full items-stretch gap-3 bg-accent py-2.5 pr-3.5 pl-4 no-underline transition-[opacity,scale] duration-100 hover:opacity-92 active:scale-[0.98] active:opacity-80 select-none"
          >
            <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px]">
              <AppText variant="bodyLg" style={{ fontWeight: 700 }}>
                {t.scanPin}
              </AppText>
              <AppText variant="label" color={colors.text} style={{ opacity: 0.78 }}>
                {t.scanPinNote}
              </AppText>
            </span>
            <span className="flex items-center">
              <PinGlyph size={28} />
            </span>
          </a>

          {more.length > 0 ? (
            <>
              <hr className="mt-[35px] mb-0 h-0 border-0 border-t-[0.5px] border-solid border-paper" />
              <AppText as="h2" variant="title" className="mt-4">
                {t.moreAtStandHeading(item.stand)}
              </AppText>
              <div className="mt-4 flex flex-col gap-4">
                {more.map((m, i) => (
                  <MaterialCard key={m.id} item={m} index={i} lang={lang} size="sm" />
                ))}
              </div>
            </>
          ) : null}
        </div>
      </article>
    </main>
  );
}

/** Figma "Rectangle 31": blue block with a white rule, "FIND AT", the stand number and a ↗ arrow. */
/**
 * The way to the stand. User tests: "Find at 112" read as a label; a full-width bar then shouted.
 * Now a small button floating on the photo just above the panel: accent fill (the site's action
 * colour), a pin and two words that say what a tap does, a soft shadow that lifts it off the
 * photo, square corners like every tag and card here. No stand number: the panel shows it right
 * below. The whole button is the link; it opens the floor plan with this stand as the destination.
 */
function RouteLink({ item, lang }: { item: Innovation; lang: Lang }) {
  const t = UI_COPY[lang];
  return (
    <Link
      to={`/stand/${item.stand}?from=${encodeURIComponent(item.id)}`}
      onClick={() => tap()}
      aria-label={t.routeAria(item.stand)}
      className="group absolute z-30 flex h-[44px] -translate-y-full items-center gap-2 bg-accent pr-4 pl-3 no-underline shadow-[0_6px_18px_rgba(0,0,0,0.4)] transition-[scale,filter,box-shadow] duration-100 hover:shadow-[0_8px_22px_rgba(0,0,0,0.5)] hover:brightness-110 active:scale-[0.96] active:shadow-[0_2px_6px_rgba(0,0,0,0.4)] active:brightness-90 select-none"
      style={{ right: px(20), top: `calc(${px(281)} - 12px)` }}
    >
      <MapPinGlyph />
      <AppText variant="bodyStrong" className="whitespace-nowrap" style={{ fontWeight: 700 }}>
        {t.findOnMap}
      </AppText>
      <span className="ml-1.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0.5 group-active:-translate-y-0.5">
        <GoArrow />
      </span>
    </Link>
  );
}

/** The small ↗ at the end: "this goes somewhere", the cue that makes it read as a button. */
function GoArrow() {
  return (
    <svg width={11} height={11} viewBox="0 0 11 11" aria-hidden="true" className="block">
      <path d="M1.5 9.5l8-8M3.5 1.5h6v6" stroke={colors.text} strokeWidth={1.8} fill="none" />
    </svg>
  );
}

function MapPinGlyph() {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden="true" className="shrink-0">
      <path
        d="M9 16.5s-5.25-5-5.25-9a5.25 5.25 0 0 1 10.5 0c0 4-5.25 9-5.25 9z"
        stroke={colors.text}
        strokeWidth={1.8}
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx={9} cy={7.5} r={1.9} fill={colors.text} />
    </svg>
  );
}
