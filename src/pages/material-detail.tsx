import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { ImageCarousel } from '@/components/image-carousel';
import { MaterialCard } from '@/components/material-card';
import { AppText, BrandHeader, Button, LanguageFlagSwitch, PinGlyph, Tag } from '@/components/ui';
import { atStand, byId, type Innovation, localizedCategory, UI_COPY } from '@/data';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { colors } from '@/theme';

/**
 * Figma frames are 440 px wide. The page scales with the viewport via container query units, so
 * `px(n)` turns a Figma x/y value into the matching `cqw` length.
 */
const px = (n: number) => `${((n / 440) * 100).toFixed(3)}cqw`;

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
  const { lang, setLang, wall } = useAppState();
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
          dotsBottom={`calc(${px(421 - 268.5)} - 6px)`}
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

      <FindAtLink item={item} label={t.findAt} ariaLabel={t.findAtStand(item.stand)} />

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
          <div className="flex items-start justify-between gap-3">
            <AppText variant="exhibitor" lines={1} className="mt-3 min-w-0 flex-1">
              {item.exhibitor}
            </AppText>
            <LanguageFlagSwitch
              lang={lang}
              onChange={(next) => {
                tap();
                setLang(next);
              }}
            />
          </div>

          <AppText as="h1" variant="title" className="mt-[13px]">
            {item.title[lang]}
          </AppText>

          <div className="mt-[13px] flex flex-wrap gap-2">
            <Tag label={t.standTag(item.stand)} />
            <Tag label={localizedCategory(item.category.en, lang)} />
            <Tag label={item.subcategory[lang]} />
          </div>

          <AppText as="p" variant="bodyLg" className="mt-[22px] whitespace-pre-line">
            {item.description[lang]}
          </AppText>

          {/* The exhibitor's own Scan & Pin page on A@W's site (one link per exhibitor in the export).
              Built like "Find at": accent block, white bar; the box-with-arrow glyph says it leaves the app. */}
          <a
            href={item.pinUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => tap()}
            aria-label={t.scanPinAria(item.exhibitor)}
            className="mt-[23px] flex min-h-[60px] w-full items-stretch gap-3 bg-accent py-2.5 pr-3.5 pl-3 no-underline transition-opacity duration-100 hover:opacity-92 active:opacity-70 select-none"
          >
            <span aria-hidden="true" className="w-0.5 shrink-0 bg-paper" />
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
function FindAtLink({ item, label, ariaLabel }: { item: Innovation; label: string; ariaLabel: string }) {
  return (
    <Link
      to={`/stand/${item.stand}?from=${encodeURIComponent(item.id)}`}
      onClick={() => tap()}
      aria-label={ariaLabel}
      className="absolute z-30 flex h-[71px] min-w-[115px] items-stretch gap-[7px] bg-accent py-3 pr-4 pl-3 no-underline transition-opacity duration-100 hover:opacity-92 active:opacity-70"
      style={{ right: px(21), top: px(197) }}
    >
      <span aria-hidden="true" className="w-0.5 shrink-0 bg-paper" />
      <span className="flex flex-col justify-between">
        <AppText variant="findLabel" className="-mt-[3px] whitespace-nowrap">
          {label}
        </AppText>
        <span className="flex items-end gap-2">
          <AppText variant="findNumber" className="-mb-1.5">
            {item.stand}
          </AppText>
          <FindAtArrow />
        </span>
      </span>
    </Link>
  );
}

/** Figma "Vector 24" + "Line 2": the ↗ arrow, rebuilt from the frame's own stroke paths and rotations. */
function FindAtArrow() {
  return (
    <svg width={30} height={28} viewBox="2 2 32 30" aria-hidden="true" className="mb-0.5 shrink-0 overflow-visible">
      <line
        x1={-14.01}
        x2={14.01}
        y1={0}
        y2={0}
        transform="translate(14.5 22) rotate(-34.82)"
        stroke={colors.text}
        strokeWidth={3}
      />
      <path
        d="M1.14406 0.970112L10.4488 11.9433L19.4328 0.970112"
        transform="translate(22.7 14.64) rotate(-124.62) translate(-10.297 -7.143)"
        stroke={colors.text}
        strokeWidth={3}
        fill="none"
      />
    </svg>
  );
}
