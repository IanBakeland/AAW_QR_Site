import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { HomeField, type HomePulse } from '@/components/home-field';
import { countBy, innovations, UI_COPY } from '@/data';
import { tap, useAppState } from '@/state/app-state';
import { colors, type } from '@/theme';

/**
 * Home, 1:1 the Figma "home" frame (Frame 58, 440 × 956): centred A@W wordmark and intro, the
 * fifteen subcategory tags joined by one thin line, the wall cloud and three chevrons to the
 * full list. English only, like the frame. Positions scale with the screen: x with the width,
 * y with the height, sizes with the smaller of the two so rows never collide.
 */

const DESIGN_W = 440;
const DESIGN_H = 956;
const COPY = UI_COPY.en;

/** Subcategory tags: [subcategory (source name), x, y, width, height] in frame px. */
const TAGS: [string, number, number, number, number][] = [
  ['Fixed lighting', 29, 204, 139, 43],
  ['Façade and exterior cladding', 147, 245, 300, 41],
  ['Soft Flooring', 37, 309, 150, 42],
  ['Sanitary ware', 207.5, 326, 153, 39],
  ['Interior layout/design', 20, 381, 232, 42],
  ['Decorative panels', 225.5, 399, 192, 40],
  ['Other Interior finishing', 28.5, 460, 243, 42],
  ['Hard Flooring', 279.5, 494, 156, 38],
  ['Partition walls and acoustic walls', -16, 537, 353, 42],
  ['Interior joinery', 266, 593, 171, 36],
  ['Other Building systems', 37, 612, 239, 42],
  ['Ceilings', 58, 671, 103, 42],
  ['Wall coverings', 262.5, 671.5, 166, 42],
  ['Exterior joinery', 151.5, 712, 176, 43],
  ['Roof covering', 148, 798, 157, 42],
];

/** The network line (Figma "Vector 24") in frame px. */
const LINE: [number, number][] = [
  [321.253, 22.499], [0.253, 0.499], [171.753, 101], [156.253, 156.499], [35.753, 101], [52.753, 235],
  [296.753, 204], [327.253, 275], [208.753, 334.499], [54.753, 258], [26.753, 368.499], [363.753, 390],
  [344.253, 470], [71.253, 445.499], [241.753, 516], [111.753, 556], [233.753, 579.499],
].map(([x, y]) => [x + 55, y + 226]);

/** Every line vertex pinned to its nearest tag, so the line follows the tags when they scale. */
const ANCHORS = LINE.map(([x, y]) => {
  let best = 0;
  let bestD = Infinity;
  TAGS.forEach(([, tx, ty, tw, th], k) => {
    const d = Math.hypot(Math.max(tx - x, 0, x - tx - tw), Math.max(ty - y, 0, y - ty - th));
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  });
  return { tag: best, dx: x - TAGS[best][1], dy: y - TAGS[best][2] };
});

const subCounts = countBy((i) => i.subcategory.en);
const idsOfSub = (sub: string) => innovations.filter((i) => i.subcategory.en === sub).map((i) => i.id);
// the filter event gathers at the tag and is sent up out of the screen (to the wall) before the overview opens
const PULSE_TO_NAVIGATE_MS = 1100;

export function HomePage() {
  const navigate = useNavigate();
  const { wall } = useAppState();
  const [pulse, setPulse] = useState<HomePulse>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  // Measure the page itself (not window.innerHeight) so tags, line and particles share one frame.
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

  const sx = stage.width / DESIGN_W;
  const sy = stage.height / DESIGN_H;
  const k = Math.min(sx, sy);

  const line = useMemo(
    () =>
      ANCHORS.map(({ tag, dx, dy }) => `${(TAGS[tag][1] * sx + dx * k).toFixed(1)},${(TAGS[tag][2] * sy + dy * k).toFixed(1)}`).join(' '),
    [sx, sy, k],
  );

  // A tag is a filter: its photos gather into a formation at the tag (like a phone zone on the wall).
  const pulseAt = (sub: string, el: HTMLElement) =>
    setPulse((prev) => ({
      key: (prev?.key ?? 0) + 1,
      x: el.offsetLeft + el.offsetWidth / 2,
      y: el.offsetTop + el.offsetHeight / 2,
      ids: idsOfSub(sub),
    }));

  const openSub = (e: MouseEvent<HTMLAnchorElement>, sub: string) => {
    tap();
    wall.showSubcategory(sub);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // new tab / window and reduced motion: plain link behaviour
    if (reduced || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (leaving) return;
    setLeaving(sub);
    pulseAt(sub, e.currentTarget);
    window.setTimeout(() => navigate(`/materials?sub=${encodeURIComponent(sub)}`), PULSE_TO_NAVIGATE_MS);
  };

  const fs = (px: number) => `${(px * k).toFixed(2)}px`;

  return (
    <main ref={stageRef} className="relative h-full w-full overflow-hidden bg-bg select-none">
      {stage.width > 0 && (
        <>
          <h1
            className="absolute inset-x-0 m-0 text-center"
            style={{ ...type.wordmark, color: colors.text, top: 52 * sy, fontSize: fs(40), lineHeight: fs(46) }}
          >
            A@W
          </h1>
          <p
            className="absolute left-1/2 m-0 -translate-x-1/2 text-center"
            style={{ ...type.homeIntro, color: colors.text, top: 115 * sy, width: 283 * k, fontSize: fs(16), lineHeight: fs(18) }}
          >
            {COPY.homeIntro}
          </p>

          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
            <polyline points={line} stroke={colors.paper} strokeWidth={1} />
          </svg>

          <nav aria-label={COPY.subcategoriesNav} className="absolute inset-0">
            {TAGS.map(([sub, x, y, w, h]) => {
              const active = leaving === sub;
              return (
                <Link
                  key={sub}
                  to={`/materials?sub=${encodeURIComponent(sub)}`}
                  onClick={(e) => openSub(e, sub)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && !leaving) pulseAt(sub, e.currentTarget);
                  }}
                  aria-label={`${sub}, ${COPY.innovationsCount(subCounts[sub] ?? 0)}`}
                  className={`group absolute flex items-center justify-center no-underline transition-colors duration-75 hover:bg-accent active:bg-accent ${
                    active ? 'bg-accent' : 'bg-paper'
                  }`}
                  style={{ left: x * sx, top: y * sy, minWidth: w * k, height: h * k, paddingInline: 10 * k }}
                >
                  <span
                    className={`whitespace-nowrap group-hover:text-paper group-active:text-paper ${active ? 'text-paper' : 'text-ink'}`}
                    style={{ ...type.cardHeading, fontSize: fs(16), lineHeight: fs(18) }}
                  >
                    {sub}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* the wall cloud, over the tags with lighten blending as in the frame */}
          <HomeField pulse={pulse} />

          <Link
            to="/materials"
            onClick={() => tap()}
            aria-label={COPY.allInnovations(innovations.length)}
            className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center p-3 no-underline transition-opacity duration-100 hover:opacity-80 active:opacity-60"
            style={{ top: 870 * sy - 12 }}
          >
            <svg width={30.8 * k} height={46.3 * k} viewBox="0 0 30.8 46.3" fill="none" aria-hidden="true">
              {[0, 13, 26].map((dy) => (
                <path key={dy} d={`M1.14 ${0.97 + dy}L15.64 ${17.97 + dy}L29.64 ${0.97 + dy}`} stroke={colors.paper} strokeWidth={3} />
              ))}
            </svg>
          </Link>
        </>
      )}
    </main>
  );
}
