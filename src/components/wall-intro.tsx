import { useEffect, useRef } from 'react';

import { here } from '@/state/qr-link';
import { WALL_PLACES } from '@/state/wall-link';
import { colors } from '@/theme';

import { buildFormation, clearFrame, dot, type Library, loadLibrary, photoColor, rnd } from './wall-particles';

/**
 * The phone → wall demonstration (welcome step and WallInfo), in the wall's own particle language
 * (wall-particles.ts: real photo colour grids, formationPoint(), the lit-sphere sprite):
 *   0.0 s  a material appears on the phone's screen as particles, and is selected (accent frame)
 *   0.9 s  its particles leave the phone and arc over to a place on the wall
 *   2.0 s  they settle into a formation there, as the wall forms a pick in its place
 * then a few seconds of calm breathing, and the loop stops (one last still frame): no endless
 * animation. Tap to play it again. With reduced motion: the last frame only.
 *
 * A demonstration, not a live preview: the site never sees the wall's image. WallInfo passes the
 * visitor's real pick and place, so the drawing matches what they did; the welcome shows a demo pick.
 * Opened from the LED portal's QR code (qr-link.ts `here`), the particles fly into the portal instead:
 * its two LED walls and floor seen straight into the opening, the pick forming on its left or right wall (portalPoint()).
 */

const W = 300; // design space, CSS px; the canvas scales it to its width
const H = 190;
const SKEW = Math.tan((16 * Math.PI) / 180); // the brand's card perspective, one plane
const WALL = { x: 96, w: 196, h: 82 }; // 6 × 2.5 m, like the wall image
const WALL_Y = 8 + WALL.w * SKEW; // top-left corner, so the top-right corner sits 8 px from the top
const PHONE = { x: 14, y: 104, w: 40, h: 72 };
const SCREEN = { x: PHONE.x + 4, y: PHONE.y + 9, w: PHONE.w - 8, h: PHONE.h - 18 };
const RESIDENT = 520; // particles that stay on the phone's screen (the photo, legible)
const TRAVEL = 900; // particles that fly to the wall
const SELECT_AT = 0.5; // s, the selection frame
const LEAVE_AT = 0.9; // s, first particle leaves
const LEAVE_SPREAD = 0.8; // s over which they leave
const FLIGHT = 1.0; // s per particle
const ARRIVED = LEAVE_AT + LEAVE_SPREAD + FLIGHT; // all on the wall
const STOP_AT = ARRIVED + 3.5; // s, the loop ends here
const POINT = 1.15; // sprite radius, CSS px
// formation radius on the wall, as a fraction of the wall (the wall's zone radius 0.9 m on 6 × 2.5 m)
const RU = 0.135;
const RV = 0.32;

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

/** How big the portal's far opening looks next to its near one (its depth in perspective). */
const PORTAL_BACK = 0.45;

/**
 * A point on the LED portal's walls, drawn as a tunnel seen straight into its opening. (u, v) is a point
 * of the wall image, which the portal splits like TouchWall's src/portal/model.js: the left half on the
 * left wall from the front (where the visitor stands) to the back, the right half on the right wall from
 * the back to the front. The opening has its centre at (cx, cy) and half size (hw, hh).
 * Also draws the header's portal icon (wall-status.tsx).
 */
export function portalPoint(u: number, v: number, cx: number, cy: number, hw: number, hh: number): [number, number] {
  const left = u < 0.5;
  const depth = left ? u * 2 : (1 - u) * 2; // 0 at the front, 1 at the back
  const scale = 1 / (1 + depth * (1 / PORTAL_BACK - 1)); // perspective: how big that depth looks
  return [cx + (left ? -hw : hw) * scale, cy + (1 - 2 * v) * hh * scale];
}

// the portal's opening in design px: 3 m wide, 2.5 m high, beside the phone like the wall
const PORTAL = { cx: 195, cy: 95, hw: 83, hh: 69 };

/** (u, v) on the wall image (u left → right, v bottom → top) → design px: on the wall, or in the portal. */
function onWall(u: number, v: number): [number, number] {
  if (here === 'portal') return portalPoint(u, v, PORTAL.cx, PORTAL.cy, PORTAL.hw, PORTAL.hh);
  return [WALL.x + u * WALL.w, WALL_Y + (1 - v) * WALL.h - u * WALL.w * SKEW];
}

/**
 * The portal as lines, without its roof (with it, the tunnel reads as a box you look into from either
 * side): its two LED walls in perspective, and the floor between them, fainter.
 */
function portalLines(ctx: CanvasRenderingContext2D) {
  const { cx, cy, hw, hh } = PORTAL;
  const point = (side: number, y: number, s: number): [number, number] => [cx + side * hw * s, cy + y * hh * s];
  for (const side of [-1, 1]) {
    const wall = [point(side, -1, 1), point(side, -1, PORTAL_BACK), point(side, 1, PORTAL_BACK), point(side, 1, 1)];
    ctx.beginPath();
    wall.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  for (const s of [1, PORTAL_BACK]) {
    ctx.moveTo(...point(-1, 1, s));
    ctx.lineTo(...point(1, 1, s));
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function stageAt(t: number): 0 | 1 | 2 {
  return t < LEAVE_AT ? 0 : t < LEAVE_AT + LEAVE_SPREAD + FLIGHT * 0.5 ? 1 : 2;
}

function mostColourful(lib: Library) {
  let best = lib.vivid[0];
  let bestSum = -1;
  for (const p of lib.vivid) {
    let sum = 0;
    for (let o = p * 192; o < p * 192 + 192; o += 3) {
      sum += Math.max(lib.grid[o], lib.grid[o + 1], lib.grid[o + 2]) - Math.min(lib.grid[o], lib.grid[o + 1], lib.grid[o + 2]);
    }
    if (sum > bestSum) [best, bestSum] = [p, sum];
  }
  return best;
}

type Scene = {
  ox: Float32Array; oy: Float32Array; tx: Float32Array; ty: Float32Array; col: Float32Array;
  rx: Float32Array; ry: Float32Array; rcol: Float32Array;
};

function buildScene(lib: Library, ids: string[] | undefined, place: number): Scene {
  let photos = (ids ?? []).map((id) => lib.index.get(id)).filter((p): p is number => p !== undefined);
  if (!photos.length) photos = [mostColourful(lib)]; // demo pick: the most colourful product photo
  const [pu, pv] = WALL_PLACES[place] ?? WALL_PLACES[2];
  const fx = new Float32Array(TRAVEL);
  const fy = new Float32Array(TRAVEL);
  const fpid = new Int32Array(TRAVEL);
  buildFormation(photos[0] + 11, photos, fx, fy, fpid, 1);

  const s: Scene = {
    ox: new Float32Array(TRAVEL), oy: new Float32Array(TRAVEL), tx: new Float32Array(TRAVEL), ty: new Float32Array(TRAVEL),
    col: new Float32Array(TRAVEL * 3), rx: new Float32Array(RESIDENT), ry: new Float32Array(RESIDENT), rcol: new Float32Array(RESIDENT * 3),
  };
  const c = new Float32Array(3);
  for (let i = 0; i < TRAVEL; i++) {
    const u = rnd(i, 401);
    const v = rnd(i, 402);
    s.ox[i] = SCREEN.x + u * SCREEN.w;
    s.oy[i] = SCREEN.y + v * SCREEN.h;
    [s.tx[i], s.ty[i]] = onWall(clamp01(pu + fx[i] * RU), clamp01(pv + fy[i] * RV));
    photoColor(lib, fpid[i], u, v, c);
    s.col.set(c, i * 3);
  }
  for (let i = 0; i < RESIDENT; i++) {
    const u = rnd(i, 411);
    const v = rnd(i, 412);
    s.rx[i] = SCREEN.x + u * SCREEN.w;
    s.ry[i] = SCREEN.y + v * SCREEN.h;
    photoColor(lib, photos[0], u, v, c);
    s.rcol.set(c, i * 3);
  }
  return s;
}

/** Outlines over the particles: the wall plane (or the portal), the phone, and the selection frame. */
function strokes(ctx: CanvasRenderingContext2D, k: number, t: number) {
  ctx.save();
  ctx.scale(k, k);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = colors.paper;
  if (here === 'portal') portalLines(ctx);
  else {
    ctx.beginPath();
    [onWall(0, 0), onWall(1, 0), onWall(1, 1), onWall(0, 1)].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.roundRect(PHONE.x, PHONE.y, PHONE.w, PHONE.h, 6);
  ctx.stroke();
  const sel = clamp01((t - SELECT_AT) / 0.2);
  if (sel > 0) {
    ctx.globalAlpha = sel;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(SCREEN.x - 1.5, SCREEN.y - 1.5, SCREEN.w + 3, SCREEN.h + 3);
  }
  ctx.restore();
}

function draw(ctx: CanvasRenderingContext2D, img: ImageData, k: number, s: Scene, t: number) {
  clearFrame(img);
  const r = POINT * k;
  // the phone keeps a dimmer copy of the pick once it has been sent
  const keep = 1 - 0.6 * clamp01((t - LEAVE_AT) / 1.1);
  const show = clamp01(t / 0.35);
  for (let i = 0; i < RESIDENT; i++) {
    dot(img, s.rx[i] * k, s.ry[i] * k, r, s.rcol[i * 3], s.rcol[i * 3 + 1], s.rcol[i * 3 + 2], show * keep);
  }
  for (let i = 0; i < TRAVEL; i++) {
    const p = ease(clamp01((t - LEAVE_AT - rnd(i, 403) * LEAVE_SPREAD) / FLIGHT));
    // an arc up and over, each particle on its own curve
    const mx = (s.ox[i] + s.tx[i]) / 2 + (rnd(i, 404) - 0.5) * 30;
    const my = Math.min(s.oy[i], s.ty[i]) - 26 - rnd(i, 405) * 30;
    let x = (1 - p) * (1 - p) * s.ox[i] + 2 * (1 - p) * p * mx + p * p * s.tx[i];
    let y = (1 - p) * (1 - p) * s.oy[i] + 2 * (1 - p) * p * my + p * p * s.ty[i];
    if (p >= 1) {
      // settled: breathing a little, like a formation on the wall
      const ph = rnd(i, 406) * 6.283;
      x += 0.7 * Math.sin(t * 1.3 + ph);
      y += 0.5 * Math.cos(t * 1.1 + ph);
    }
    const a = p > 0 ? 1 : 0; // still on the phone: the resident layer draws it
    if (a) dot(img, x * k, y * k, r * (p < 1 ? 1.15 : 1), s.col[i * 3], s.col[i * 3 + 1], s.col[i * 3 + 2], a);
  }
  ctx.putImageData(img, 0, 0);
  strokes(ctx, k, t);
}

export function WallIntro({
  ids,
  place = here === 'portal' ? 0 : 2,
  onStage,
  replayLabel,
}: {
  /** innovations whose photo colours the pick (the visitor's own pick in WallInfo) */
  ids?: string[];
  /**
   * the place on the wall (0..5, WALL_PLACES); the welcome uses the centre, or in the portal the left wall
   * halfway in (the centre lies at the far end of both walls there, too small to read)
   */
  place?: number;
  onStage?: (stage: 0 | 1 | 2) => void;
  replayLabel: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const replay = useRef<() => void>(() => {});
  const stageRef = useRef(onStage);
  useEffect(() => {
    stageRef.current = onStage;
  });
  const idsKey = (ids ?? []).join(',');

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let start = 0;
    let stage = -1;
    let alive = true;
    let scene: Scene | null = null;
    let img: ImageData | null = null;
    let k = 1;

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || W;
      k = (cssW / W) * dpr;
      canvas.width = Math.round(W * k);
      canvas.height = Math.round(H * k);
      img = ctx.createImageData(canvas.width, canvas.height);
    };
    const tell = (t: number) => {
      const next = reduced ? 2 : stageAt(t);
      if (next !== stage) stageRef.current?.((stage = next));
    };
    const frame = (now: number) => {
      if (!scene || !img) return;
      const t = (now - start) / 1000;
      tell(t);
      draw(ctx, img, k, scene, Math.min(t, STOP_AT));
      raf = t < STOP_AT ? requestAnimationFrame(frame) : 0;
    };
    const play = () => {
      if (!scene || !img) return;
      cancelAnimationFrame(raf);
      if (reduced) {
        tell(STOP_AT);
        draw(ctx, img, k, scene, STOP_AT);
        return;
      }
      start = performance.now();
      raf = requestAnimationFrame(frame);
    };
    replay.current = play;

    size();
    void loadLibrary().then((lib) => {
      if (!alive) return;
      scene = buildScene(lib, idsKey ? idsKey.split(',') : undefined, place);
      play();
    });
    const ro = new ResizeObserver(() => {
      const before = canvas.width;
      size();
      if (canvas.width !== before && scene && img && !raf) draw(ctx, img, k, scene, STOP_AT);
    });
    ro.observe(canvas);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [idsKey, place]);

  return (
    <button
      type="button"
      aria-label={replayLabel}
      onClick={() => replay.current()}
      className="block w-full border-0 bg-transparent p-0"
    >
      <canvas ref={ref} aria-hidden="true" className="block h-auto w-full" style={{ aspectRatio: `${W} / ${H}` }} />
    </button>
  );
}
