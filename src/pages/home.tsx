import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';

import { ParticleField } from '@/components/particle-field';
import { AppText, Icon, LanguageSwitch, Logo } from '@/components/ui';
import { categoryOfSub, countBy, edition, innovations, type Lang, localizedSub, UI_COPY } from '@/data';
import { tap, useAppState } from '@/state/app-state';
import { colors, materialColors, space } from '@/theme';

/** Subcategory tags and their positions, taken 1:1 from the Figma "home" frame (402 × 874). */
const TAGS: [string, number, number][] = [
  ['Fixed lighting', 31, 162],
  ['Façade and exterior cladding', 163, 184],
  ['Soft Flooring', 67, 240],
  ['Sanitary ware', 202, 262],
  ['Interior layout/design', 43, 318],
  ['Decorative panels', 206, 340],
  ['Other Interior finishing', 83, 396],
  ['Hard Flooring', 258, 435],
  ['Partition walls and acoustic walls', 27, 474],
  ['Other Building systems', 59, 530],
  ['Interior joinery', 255, 552],
  ['Ceilings', 39, 608],
  ['Exterior joinery', 124, 630],
  ['Wall coverings', 269, 608],
  ['Roof covering', 152, 686],
];
const FRAME_TOP = 100;
const FRAME_HEIGHT = 690;

const subCounts = countBy((i) => i.subcategory.en);
const colorOfSub = (sub: string) => categoryOfSub(sub)?.color ?? materialColors.sand;

type PlacedTag = { sub: string; label: string; left: number; top: number; maxWidth: number };

/**
 * Places tags from the 402×874 Figma coordinates while clamping right-edge overflow (e.g. longer NL/FR labels)
 * and nudging vertically when compact heights (such as iPhone SE) compress adjacent rows.
 */
function placeTags(width: number, height: number, lang: Lang, compact: boolean): PlacedTag[] {
  if (!width || !height) return [];
  const sx = width / 402;
  const sy = height / FRAME_HEIGHT;
  const margin = space.md;
  const tagH = compact ? 21 : 25;
  const gapY = compact ? 3 : 4;
  const charW = compact ? 6.3 : 6.9;
  const chromeW = compact ? 26 : 30;

  const items = TAGS.map(([sub, x, y]) => {
    const label = localizedSub(sub, lang);
    const estW = Math.min(width - margin * 2, chromeW + label.length * charW);
    const left = Math.max(margin, Math.min(x * sx, width - margin - estW));
    const top = Math.max(0, Math.min((y - FRAME_TOP) * sy, height - tagH));
    return { sub, label, left, top, w: estW };
  });

  // Iterative 4-pass collision solver: Figma positions assume a fixed 402×874 English screen,
  // so shorter phones (iPhone SE) or longer Dutch/French labels can cause tags to overlap.
  // Each pass tries horizontal separation first to keep the staggered silhouette, then nudges vertically.
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const hOverlap = a.left < b.left + b.w + 6 && a.left + a.w + 6 > b.left;
        if (!hOverlap) continue;
        const [upper, lower] = a.top <= b.top ? [a, b] : [b, a];
        const vDist = lower.top - upper.top;
        if (vDist < tagH + gapY) {
          if (a.w + b.w + margin * 2 + 8 <= width) {
            const [leftItem, rightItem] = a.left <= b.left ? [a, b] : [b, a];
            leftItem.left = Math.max(margin, rightItem.left - leftItem.w - 8);
            rightItem.left = Math.min(width - margin - rightItem.w, leftItem.left + leftItem.w + 8);
            if (leftItem.left + leftItem.w + 6 <= rightItem.left) continue;
          }
          const push = (tagH + gapY - vDist) / 2;
          upper.top = Math.max(0, upper.top - push);
          lower.top = Math.min(height - tagH, upper.top + tagH + gapY);
          if (lower.top - upper.top < tagH + gapY) {
            upper.top = Math.max(0, lower.top - tagH - gapY);
          }
        }
      }
    }
  }

  return items.map(({ sub, label, left, top }) => ({
    sub,
    label,
    left,
    top,
    maxWidth: Math.max(80, width - left - margin),
  }));
}

export function HomePage() {
  const { lang, setLang } = useAppState();
  const t = UI_COPY[lang];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  // Measure the actual flex stage rather than window.innerHeight so particles and tag coordinates
  // stay aligned regardless of mobile browser toolbars, safe-area insets, or header/footer wrapping.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const width = Math.round(el.clientWidth);
      const height = Math.round(el.clientHeight);
      setStage((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const compact = stage.height > 0 && stage.height < 560;
  const placed = useMemo(
    () => placeTags(stage.width, stage.height, lang, compact),
    [stage.width, stage.height, lang, compact],
  );

  return (
    <main
      className="flex h-full w-full flex-col bg-bg"
      style={{
        paddingTop: `calc(var(--safe-top) + ${space.md}px)`,
        paddingBottom: `calc(var(--safe-bottom) + ${space.sm}px)`,
      }}
    >
      <header className="flex items-start justify-between px-5">
        <Logo />
        <div className="flex flex-col items-end gap-1.5 select-none">
          <div className="flex items-baseline gap-1.5">
            <AppText
              variant="label"
              color={colors.accent}
              style={{ fontSize: '11px', lineHeight: '14px', letterSpacing: '0.9px' }}
            >
              {edition.city}
            </AppText>
            <AppText
              variant="label"
              color={colors.textSoft}
              style={{ fontSize: '11px', lineHeight: '14px', letterSpacing: '0.9px', fontWeight: 400 }}
            >
              {edition.year}
            </AppText>
          </div>
          <LanguageSwitch
            compact
            lang={lang}
            onChange={(next) => {
              tap();
              setLang(next);
            }}
          />
        </div>
      </header>

      <AppText as="p" variant="small" color={colors.muted} className="mt-3 max-w-[336px] px-5">
        {t.homeIntro}
      </AppText>

      <div ref={stageRef} className="relative mt-2 min-h-0 flex-1">
        <ParticleField width={stage.width} height={stage.height} frameTop={FRAME_TOP} frameHeight={FRAME_HEIGHT} />
        <nav aria-label={t.subcategoriesNav} className="absolute inset-0">
          {placed.map(({ sub, label, left, top, maxWidth }) => (
            <Link
              key={sub}
              to={`/materials?sub=${encodeURIComponent(sub)}`}
              onClick={() => tap()}
              aria-label={`${label}, ${t.innovationsCount(subCounts[sub] ?? 0)}`}
              className={`absolute inline-flex items-center bg-paper no-underline transition-colors duration-75 hover:bg-paper/90 active:bg-accent select-none after:absolute after:-inset-y-2 after:-inset-x-1 after:content-[''] ${
                compact ? 'gap-[5px] px-[7px] py-[3px]' : 'gap-1.5 px-[9px] py-[5px]'
              }`}
              style={{ left, top, maxWidth }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0"
                style={{ backgroundColor: colorOfSub(sub) }}
                aria-hidden="true"
              />
              <AppText
                variant="chip"
                color={colors.ink}
                lines={1}
                style={{
                  fontWeight: 700,
                  ...(compact ? { fontSize: '11px', lineHeight: '14px' } : {}),
                }}
              >
                {label}
              </AppText>
            </Link>
          ))}
        </nav>
      </div>

      <footer className="flex justify-center pt-2">
        <Link
          to="/materials"
          onClick={() => tap()}
          className="inline-flex min-h-[56px] flex-col items-center justify-center gap-2 px-6 no-underline transition-opacity duration-100 hover:opacity-85 active:opacity-60 select-none"
        >
          <AppText variant="label" color={colors.textSoft}>
            {t.allInnovations(innovations.length)}
          </AppText>
          <Icon name="down" size={compact ? 24 : 30} color={colors.text} />
        </Link>
      </footer>
    </main>
  );
}
