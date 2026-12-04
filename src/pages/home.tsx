import { AnimatePresence } from 'motion/react';
import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { HomeField, type HomePulse } from '@/components/home-field';
import { HomeWelcome } from '@/components/home-welcome';
import { askTiltPermission, holdTilt, startTilt, tilt, updateTilt } from '@/components/tilt';
import { countBy, innovations, UI_COPY } from '@/data';
import { tap, useAppState } from '@/state/app-state';
import { wallConnected } from '@/state/wall-link';
import { colors, type } from '@/theme';

/**
 * Home, on the Figma "home" frame (Frame 58, 440 × 956): centred A@W wordmark and intro, the
 * fifteen subcategory tags joined by one thin line, the wall cloud and three chevrons to the
 * full list. English only, like the frame. The tags keep the frame's look but are respaced on an
 * even rhythm (no overlaps, nothing past the screen edge). Positions scale with the screen: x with
 * the width, y with the height, sizes with the smaller of the two so rows never collide.
 * Tilting the phone leans the web and the cloud a little (tilt.ts).
 */

const DESIGN_W = 440;
const DESIGN_H = 956;
const COPY = UI_COPY.en;

/**
 * Subcategory tags: [subcategory (source name), x, y, width, depth] in frame px. Ten rows on one
 * rhythm (66 px), alternating a pair and a single that steps left / right, so the web zigzags down
 * the screen with at least 24 px to the screen edges and 18 px between tags (one tag of each pair
 * sits 8 px off the row, so the web never reads as a grid). Widths fit the
 * uppercase labels. Depth (0..1) scales how far a tag leans with the phone (parallax); tags near a
 * screen edge stay at 0.7 or less so that even at full tilt they never touch it.
 */
const TAGS: [string, number, number, number, number][] = [
  ['Fixed lighting', 60, 192, 148, 0.7],
  ['Ceilings', 313, 184, 103, 0.45],
  ['Façade and exterior cladding', 116, 258, 300, 0.65],
  ['Soft Flooring', 24, 324, 151, 0.55],
  ['Sanitary ware', 223, 332, 153, 1],
  ['Interior layout/design', 72, 390, 233, 1],
  ['Decorative panels', 36, 456, 193, 0.5],
  ['Hard Flooring', 260, 448, 156, 0.65],
  ['Other Interior finishing', 141, 522, 243, 0.65],
  ['Partition walls and acoustic walls', 30, 588, 353, 0.7],
  ['Interior joinery', 24, 654, 171, 0.6],
  ['Wall coverings', 238, 662, 166, 0.8],
  ['Other Building systems', 147, 720, 239, 0.9],
  ['Exterior joinery', 50, 786, 176, 0.9],
  ['Roof covering', 259, 778, 157, 0.55],
];
const TAG_H = 40;
const TAG_LEAN = 28; // px a tag of depth 1 moves at full tilt: clearly visible; the lean freezes under a finger

/**
 * The network line: from beside the intro, through a point inside every tag (hidden under it, so the
 * line runs edge to edge between tags), and into the chevrons to the full list. The order skips
 * between rows now and then, so a few long diagonals cross the web like in the Figma frame.
 * Tag points are [tag index, u, v] (fractions of the tag); free ends are [-1, x, y] in frame px.
 */
const LINE: [number, number, number][] = [
  [-1, 388, 160],
  [1, 0.5, 0.4], [3, 0.4, 0.5], [0, 0.35, 0.6], [2, 0.3, 0.5], [4, 0.7, 0.4], [5, 0.6, 0.5],
  [7, 0.4, 0.4], [9, 0.25, 0.4], [6, 0.3, 0.6], [8, 0.5, 0.5], [11, 0.6, 0.6], [13, 0.35, 0.5],
  [10, 0.4, 0.4], [12, 0.55, 0.5], [14, 0.65, 0.4],
  [-1, 220, 858],
];

const subCounts = countBy((i) => i.subcategory.en);
const idsOfSub = (sub: string) => innovations.filter((i) => i.subcategory.en === sub).map((i) => i.id);
// the filter event gathers at the tag and is sent up out of the screen (to the wall) before the overview opens
const PULSE_TO_NAVIGATE_MS = 1100;

/** Line vertices in px for a stage scale; `lean(k)` = the current offset of tag k. */
function linePoints(sx: number, sy: number, k: number, lean: (tag: number) => [number, number]) {
  return LINE.map(([tag, u, v]) => {
    if (tag < 0) return `${(u * sx).toFixed(1)},${(v * sy).toFixed(1)}`;
    const [, x, y, w] = TAGS[tag];
    const [lx, ly] = lean(tag);
    return `${(x * sx + u * w * k + lx).toFixed(1)},${(y * sy + v * TAG_H * k + ly).toFixed(1)}`;
  }).join(' ');
}

const noLean = (): [number, number] => [0, 0];

// EXPERIMENT: ?edge=1 lets the particles run behind Safari's bars (see html.edge in index.css).
// Read once per page load, so it survives in-app navigation back to Home.
const EDGE_EXPERIMENT = new URLSearchParams(window.location.search).get('edge') === '1';

// The welcome step shows once per page load, only when the site was opened from the wall's QR code.
let welcomed = false;

export function HomePage() {
  const navigate = useNavigate();
  const { wall } = useAppState();
  const [pulse, setPulse] = useState<HomePulse>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const lineRef = useRef<SVGPolylineElement | null>(null);
  const tagRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [welcome, setWelcome] = useState(() => wallConnected && !welcomed);

  // The tap that closes the welcome is also the one Safari needs to ask for the motion sensor.
  const start = () => {
    tap();
    askTiltPermission();
    welcomed = true;
    setWelcome(false);
  };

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

  const line = useMemo(() => linePoints(sx, sy, k, noLean), [sx, sy, k]);

  // Tilt: the tags lean by their depth and the line follows them. Written straight to the DOM once
  // per frame (no React render), only while the sensor sends data. Off with reduced motion.
  useEffect(() => {
    if (!stage.width || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const stop = startTilt();
    const lean = (tag: number): [number, number] => [tilt.x * TAG_LEAN * TAGS[tag][4] * k, tilt.y * TAG_LEAN * TAGS[tag][4] * k];
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (document.hidden || !updateTilt(dt)) return;
      tagRefs.current.forEach((el, i) => {
        if (!el) return;
        const [lx, ly] = lean(i);
        el.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0)`;
      });
      lineRef.current?.setAttribute('points', linePoints(sx, sy, k, lean));
    };
    raf = requestAnimationFrame(frame);
    const release = () => holdTilt(false);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      cancelAnimationFrame(raf);
      stop();
      release();
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [stage.width, sx, sy, k]);

  // EXPERIMENT (?edge=1): while Home is shown, the document scrolls by --edge-top so Safari draws
  // the page behind its bars; leaving Home restores the locked page for every other screen.
  useEffect(() => {
    if (!EDGE_EXPERIMENT) return;
    const root = document.documentElement;
    root.classList.add('edge');
    const settle = () => {
      const top = parseFloat(getComputedStyle(root).getPropertyValue('--edge-top')) || 0;
      if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, left: 0, behavior: 'instant' });
    };
    settle();
    window.addEventListener('resize', settle);
    return () => {
      window.removeEventListener('resize', settle);
      root.classList.remove('edge');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    };
  }, []);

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
  // while the welcome is up, the web waits underneath: hidden, and out of reach of taps and focus
  const reveal = `transition-opacity duration-700 ${welcome ? 'opacity-0' : 'opacity-100'}`;

  return (
    <main
      ref={stageRef}
      className="edge-stage relative h-full w-full overflow-hidden bg-bg select-none"
      // the lean freezes under a finger; iOS asks for the motion sensor on a tap beside the tags
      onPointerDown={() => holdTilt(true)}
      onClick={(e) => {
        if (!(e.target as Element).closest('a')) askTiltPermission();
      }}
    >
      {stage.width > 0 && (
        <>
          <h1
            className="absolute inset-x-0 m-0 text-center"
            style={{ ...type.wordmark, color: colors.text, top: 52 * sy, fontSize: fs(40), lineHeight: fs(46) }}
          >
            A@W
          </h1>
          <p
            className={`absolute left-1/2 m-0 -translate-x-1/2 text-center ${reveal}`}
            style={{ ...type.homeIntro, color: colors.text, top: 115 * sy, width: 283 * k, fontSize: fs(16), lineHeight: fs(18) }}
          >
            {COPY.homeIntro}
          </p>

          <svg aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${reveal}`} fill="none">
            <polyline ref={lineRef} points={line} stroke={colors.paper} strokeWidth={1} />
          </svg>

          <nav aria-label={COPY.subcategoriesNav} className={`absolute inset-0 ${reveal}`} inert={welcome}>
            {TAGS.map(([sub, x, y, w], i) => {
              const active = leaving === sub;
              return (
                <Link
                  key={sub}
                  ref={(el) => {
                    tagRefs.current[i] = el;
                  }}
                  to={`/materials?sub=${encodeURIComponent(sub)}`}
                  onClick={(e) => openSub(e, sub)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && !leaving) pulseAt(sub, e.currentTarget);
                  }}
                  aria-label={`${sub}, ${COPY.innovationsCount(subCounts[sub] ?? 0)}`}
                  className={`group absolute flex items-center justify-center no-underline transition-colors duration-75 hover:bg-accent active:bg-accent ${
                    active ? 'bg-accent' : 'bg-paper'
                  }`}
                  style={{ left: x * sx, top: y * sy, minWidth: w * k, height: TAG_H * k, paddingInline: 10 * k }}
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

          <div className={reveal} inert={welcome}>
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
          </div>

          <AnimatePresence>{welcome && <HomeWelcome k={k} top={300 * sy} onStart={start} />}</AnimatePresence>
        </>
      )}
    </main>
  );
}
