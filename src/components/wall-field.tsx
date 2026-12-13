import { memo, useEffect, useRef } from 'react';

import {
  buildFormation,
  clearFrame,
  dot,
  type Library,
  loadLibrary,
  mirror,
  mix,
  NoiseGrid,
  photoColor,
  rnd,
  smoothstep,
  snoise,
  TAU,
} from './wall-particles';

/**
 * Wall fragments for the overview header: now and then a small piece of the A@W material wall
 * (ThreeToTouchDesigner, src/wall/shaders/particles.wgsl ← AW_materiaalmuur.toe) rises through
 * the top band, in from below and out through the top edge, speeding up as it goes, like a remote
 * sending it to the wall the phone points at. After a pause the next one comes.
 * Not the whole wall on a small screen: one form at a time, as a visual link to the wall.
 *
 * What a fragment keeps from the wall:
 * - one makeForm() form: a gaussian cloud that swirls (inner points faster), breathes, slowly
 *   turns, with dust streaming off its edge and the shared organic warp + shimmer
 * - its colours from real product photos (8 × 8 grids by scripts/extract-palettes.py); halfway
 *   it moves on to a second photo, growing in as organic noise regions (formPid morph)
 * - glsl_sim: every particle follows on a soft damped spring, so a moving fragment trails a
 *   little dust behind it
 * - glsl_grade: the wall's vibrance / contrast / warmth / exposure
 *
 * Filters (the phone zones on the wall): fragments only show photos of the active selection,
 * and picking a filter sends a fragment at once as a filter event: its particles spiral in from
 * a wider cloud into a dense lobed formation of two or three of the selection's photos
 * (formationPoint + spiral approach), livelier springs while the energy lasts.
 *
 * Rendering: the wall's lit-sphere sprite with normal blending into one ImageData per frame,
 * noise baked into small grids per fragment. The loop only runs while a fragment
 * is in flight and the band is on screen; between fragments a timer waits. A single still
 * fragment with prefers-reduced-motion.
 */

export type FieldFilter = { key: string; ids: string[] } | null;

const PARTICLES = 4200; // per fragment
const MAX_FRAGMENTS = 2; // a filter event may overlap the fragment still in flight
const DURATION = [6, 8]; // s, bottom to top
const GAP = [2.5, 6]; // s, pause between ambient fragments
const SIZE = [0.42, 0.58]; // form radius as a share of the band height
const SIGMA = 0.34; // gaussian spread of a form, in units of its radius (wall 0.42; tighter = more concentrated)
const EDGE_DUST = 0.8;
const WARP = 0.16; // share of the radius
const SHIMMER = 0.012; // share of the radius
const RESPONSE = 2; // spring speed (wall 1.0)
const GAIN = 0.95; // particle opacity
const POINT = 1.15; // sprite radius, CSS px
const PHOTO_SPAN = 0.9;
const COLOR_TIME = 0.7;

const between = ([a, b]: number[]) => a + Math.random() * (b - a);

// ---------------------------------------------------------------------------
// fragments
// ---------------------------------------------------------------------------

type Fragment = {
  start: number; // field time (s)
  dur: number;
  seed: number;
  event: boolean; // spawned by a filter pick
  p0: [number, number]; // route in px: start, control, end
  c: [number, number];
  p2: [number, number];
  r: number; // form radius (px)
  sx: number; // ellipse stretch
  sy: number;
  rot0: number;
  rotSpeed: number;
  pid: number; // first photo, second photo (crossfade halfway)
  pidB: number;
  // per particle
  gx: Float32Array; // gaussian position in the form (units of the radius)
  gy: Float32Array;
  fx: Float32Array; // formation position (filter event), units of the radius
  fy: Float32Array;
  fpid: Int32Array;
  px: Float32Array;
  py: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  cr: Float32Array;
  cg: Float32Array;
  cb: Float32Array;
  ca: Float32Array;
  size: Float32Array;
  warpX: NoiseGrid;
  warpY: NoiseGrid;
  wipe: NoiseGrid;
  init: boolean;
};

// local form space is about −3…3 radii; the grids cover it with a margin
const WARP_STEP = 0.15;
const WIPE_STEP = 0.2;
const WARP_CELLS = Math.ceil(5.4 / WARP_STEP) + 3;
const WIPE_CELLS = Math.ceil(9.6 / WIPE_STEP) + 3;

/** A new fragment rising through the band: in below its bottom edge, out above the top. */
function spawn(lib: Library, photos: number[], event: boolean, now: number, W: number, H: number, lastX: number) {
  const pool = photos.length ? photos : lib.all;
  const seed = Math.floor(Math.random() * 1e6);
  const r = H * between(SIZE) * (event ? 1.1 : 1);
  // enter away from where the last one rose, lean a little sideways on the way up
  let x0 = mix(0.12, 0.88, Math.random()) * W;
  if (Math.abs(x0 - lastX) < W * 0.25) x0 = (x0 + W * 0.5) % W;
  const out = r * 1.2; // fully below / above the band
  const p0: [number, number] = [x0, H + out];
  const p2: [number, number] = [x0 + (Math.random() - 0.5) * W * 0.5, -out];
  const c: [number, number] = [mix(p0[0], p2[0], 0.5) + (Math.random() - 0.5) * W * 0.2, H * 0.5];

  const n = PARTICLES;
  const picks = [...pool].sort(() => Math.random() - 0.5);
  const f: Fragment = {
    start: now,
    dur: between(DURATION),
    seed,
    event,
    p0,
    c,
    p2,
    r,
    sx: mix(1, 1.6, Math.random()),
    sy: mix(0.65, 1, Math.random()),
    rot0: Math.random() * TAU,
    rotSpeed: (Math.random() - 0.5) * 0.16,
    pid: picks[0],
    pidB: picks[1 % picks.length],
    gx: new Float32Array(n),
    gy: new Float32Array(n),
    fx: new Float32Array(n),
    fy: new Float32Array(n),
    fpid: new Int32Array(n),
    px: new Float32Array(n),
    py: new Float32Array(n),
    vx: new Float32Array(n),
    vy: new Float32Array(n),
    cr: new Float32Array(n),
    cg: new Float32Array(n),
    cb: new Float32Array(n),
    ca: new Float32Array(n),
    size: new Float32Array(n),
    warpX: new NoiseGrid(WARP_CELLS, WARP_CELLS),
    warpY: new NoiseGrid(WARP_CELLS, WARP_CELLS),
    wipe: new NoiseGrid(WIPE_CELLS, WIPE_CELLS),
    init: true,
  };

  // gaussian cloud (makeForm particles), Box–Muller
  for (let i = 0; i < n; i++) {
    const rg = Math.sqrt(-2 * Math.log(Math.max(rnd(i, 3, seed), 1e-6)));
    const ag = rnd(i, 4, seed) * TAU;
    f.gx[i] = rg * Math.cos(ag) * SIGMA;
    f.gy[i] = rg * Math.sin(ag) * SIGMA;
    // wall: size = uPoint * mix(0.75, 1.15, core)
    f.size[i] = POINT * mix(0.75, 1.15, 1 - smoothstep(0.5, 2, rg)) * mix(0.85, 1.2, rnd(i, 15, seed));
  }

  if (event) {
    // formationPoint(): two or three photos of the selection share the shape (a little tighter than the cloud)
    buildFormation(seed, picks, f.fx, f.fy, f.fpid, 0.62);
  }
  return { fragment: f, x: x0 };
}

const tmp = new Float32Array(3);

/** Advance one fragment. Returns false once it has finished. */
function stepFragment(f: Fragment, lib: Library, now: number, dtIn: number): boolean {
  const age = now - f.start;
  if (age >= f.dur) return false;
  const dt = Math.min(Math.max(dtIn, 0), 1 / 30);
  const seed = f.seed;
  const t = age + (seed % 1000);
  const R = f.r;

  // route: speeding up towards the top, out of the screen (sent to the wall)
  const lin = age / f.dur;
  const u = mix(lin, lin * lin, 0.45);
  const a0 = (1 - u) * (1 - u);
  const a1 = 2 * (1 - u) * u;
  const a2 = u * u;
  const cx = a0 * f.p0[0] + a1 * f.c[0] + a2 * f.p2[0];
  const cy = a0 * f.p0[1] + a1 * f.c[1] + a2 * f.p2[1];

  const envelope = smoothstep(0, 0.8, age) * (1 - smoothstep(f.dur - 0.8, f.dur, age));
  const energy = f.event ? smoothstep(0, 0.6, age) * (1 - smoothstep(2.5, 7, age)) : 0;
  const form = f.event ? smoothstep(0.2, 2.6, age) : 0;
  const blendB = smoothstep(0.42, 0.72, lin); // second photo grows in halfway
  const rot = f.rot0 + age * f.rotSpeed;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const breathe = 1 + 0.08 * Math.sin(t * 0.21);
  const zeta = 1 - 0.45 * energy;
  const kc0 = dt / COLOR_TIME;
  const ws = (seed % 1000) * 0.37 + t * 0.035;
  f.warpX.fill(-2.7 + (cx / R) * 0.3, -2.7, WARP_STEP, ws);
  f.warpY.fill(-2.7 + 17.3, -2.7 + (cy / R) * 0.3, WARP_STEP, ws);
  if (blendB > 0) f.wipe.fill(-4.8, -4.8, WIPE_STEP, t * 0.05 + 3.7);

  for (let i = 0; i < f.gx.length; i++) {
    // --- the cloud: gaussian point, swirling (inner points faster), with edge dust ---
    let gx = f.gx[i];
    let gy = f.gy[i];
    const g = Math.hypot(gx, gy) / SIGMA;
    const sw = (t * (0.05 + 0.04 * rnd(i, 9, seed)) * 2.5) / (0.6 + 0.4 * g);
    const cs = Math.cos(sw);
    const sn = Math.sin(sw);
    const rx = cs * gx - sn * gy;
    gy = sn * gx + cs * gy;
    gx = rx;
    const photoU = gx / (2 * PHOTO_SPAN);
    const photoV = gy / (2 * PHOTO_SPAN);
    const ex = gx * f.sx * breathe;
    const ey = gy * f.sy * breathe;
    let lx = cr * ex - sr * ey;
    let ly = sr * ex + cr * ey;
    let alpha = mix(0.22, 1, 1 - smoothstep(0.7, 2.3, g));
    const edge = Math.max(g - 1.2, 0) * EDGE_DUST;
    if (edge > 0) {
      const dl = Math.hypot(lx, ly) + 1e-5;
      const flowOut = (rnd(i, 8, seed) + t * 0.03 * (0.5 + rnd(i, 10, seed))) % 1;
      lx += (lx / dl) * flowOut * edge * 0.35;
      ly += (ly / dl) * flowOut * edge * 0.35;
      alpha *= 1 - 0.6 * flowOut;
    }

    // colour: first photo, the second one growing in as organic regions halfway
    let pid = f.pid;
    if (blendB > 0) {
      const wipe = 0.5 + 0.5 * f.wipe.at(lx * 1.6, ly * 1.6);
      if (mix(wipe, rnd(i, 30, seed), 0.12) < blendB) pid = f.pidB;
    }
    photoColor(lib, pid, mirror(0.5 + photoU), mirror(0.5 - photoV), tmp);
    let r = tmp[0];
    let gC = tmp[1];
    let b = tmp[2];

    // --- filter event: spiral in from the wider cloud into the selection's formation ---
    if (f.event) {
      const delay = rnd(i, 301, seed) * 0.55;
      const e = smoothstep(delay, delay + 0.35, form);
      if (e > 0) {
        const nqx = f.fx[i] * 2.2;
        const nqy = f.fy[i] * 2.2;
        const ns = (seed % 977) * 0.13 + t * 0.11;
        const ox = f.fx[i] + 0.2 * snoise(nqx, nqy, ns);
        const oy = f.fy[i] + 0.2 * snoise(nqx + 7.7, nqy + 7.7, ns);
        const swz = (1 - e) * 2.4;
        const spread = 1 + 0.9 * (1 - e);
        const tx = (Math.cos(swz) * ox - Math.sin(swz) * oy) * spread;
        const ty = (Math.sin(swz) * ox + Math.cos(swz) * oy) * spread;
        lx = mix(lx * 1.5, tx, e);
        ly = mix(ly * 1.5, ty, e);
        photoColor(lib, f.fpid[i], mirror(0.5 + ox / 1.9), mirror(0.5 - oy / 1.9), tmp);
        r = mix(r, tmp[0] * 1.18, e);
        gC = mix(gC, tmp[1] * 1.18, e);
        b = mix(b, tmp[2] * 1.18, e);
        alpha = mix(alpha, 1, e);
      } else {
        lx *= 1.5;
        ly *= 1.5;
      }
    }

    // organic warp (shared field) + shimmer
    const wx = f.warpX.at(lx * 0.9 + (cx / R) * 0.3, ly * 0.9);
    const wy = f.warpY.at(lx * 0.9 + 17.3, ly * 0.9 + (cy / R) * 0.3);
    const sp = 0.8 + 1.6 * rnd(i, 11, seed);
    const ph = rnd(i, 12, seed) * TAU;
    const tx = cx + (lx + wx * WARP + SHIMMER * Math.sin(t * sp + ph)) * R;
    const ty = cy - (ly + wy * WARP + SHIMMER * Math.cos(t * sp * 1.3 + ph)) * R;
    alpha *= envelope;

    // --- glsl_sim: damped spring toward the target (the cloud trails a little dust) ---
    if (f.init) {
      f.px[i] = tx;
      f.py[i] = ty;
      f.cr[i] = r;
      f.cg[i] = gC;
      f.cb[i] = b;
      f.ca[i] = alpha;
      continue;
    }
    const w = mix(0.8, 2, rnd(i, 101, seed)) * RESPONSE * (1 + 0.7 * energy);
    let ax = (tx - f.px[i]) * w * w - f.vx[i] * 2 * zeta * w;
    let ay = (ty - f.py[i]) * w * w - f.vy[i] * 2 * zeta * w;
    if (energy > 0) {
      // swirling turbulence during an event
      ax += 2 * energy * R * snoise(f.px[i] / R * 1.8, f.py[i] / R * 1.8, 0);
      ay += 2 * energy * R * snoise(f.px[i] / R * 1.8, f.py[i] / R * 1.8, 5);
    }
    f.vx[i] += ax * dt;
    f.vy[i] += ay * dt;
    f.px[i] += f.vx[i] * dt;
    f.py[i] += f.vy[i] * dt;
    // colours ease: small changes follow at once, big jumps (a new photo) dissolve slowly
    const diff = Math.abs(r - f.cr[i]) + Math.abs(gC - f.cg[i]) + Math.abs(b - f.cb[i]);
    const kc = diff < 0.1 ? Math.min(1, dt / 0.06) : Math.min(1, kc0 * mix(0.7, 1.3, rnd(i, 103, seed)) * 1.4);
    f.cr[i] += (r - f.cr[i]) * kc;
    f.cg[i] += (gC - f.cg[i]) * kc;
    f.cb[i] += (b - f.cb[i]) * kc;
    f.ca[i] += (alpha - f.ca[i]) * Math.min(1, dt / 0.15);
  }
  f.init = false;
  return true;
}

/** Every fragment as lit sprites over the app background. */
function draw(fragments: Fragment[], img: ImageData, dpr: number) {
  clearFrame(img);
  for (const f of fragments) {
    for (let i = 0; i < f.px.length; i++) {
      dot(img, f.px[i] * dpr, f.py[i] * dpr, f.size[i] * dpr, f.cr[i], f.cg[i], f.cb[i], f.ca[i] * GAIN);
    }
  }
}

// ---------------------------------------------------------------------------
// component
// ---------------------------------------------------------------------------

export const WallField = memo(function WallField({ filter }: { filter: FieldFilter }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const filterRef = useRef<FieldFilter>(filter);
  const onFilterRef = useRef<((f: FieldFilter) => void) | null>(null);

  useEffect(() => {
    filterRef.current = filter;
    onFilterRef.current?.(filter);
  }, [filter]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lib: Library | null = null;
    let img: ImageData | null = null;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onScreen = true;
    let cancelled = false;
    let dpr = 1;
    let W = 0;
    let H = 0;
    let clock = 0; // field time (s): only advances while frames run
    let last = 0;
    let lastX = -1;
    let fragments: Fragment[] = [];
    let photos: number[] = [];
    let blank = false;

    const selectionPhotos = (f: FieldFilter) =>
      lib && f ? f.ids.map((id) => lib!.index.get(id)).filter((p): p is number => p !== undefined) : [];

    const launch = (event: boolean) => {
      if (!lib || W === 0 || H === 0) return;
      const { fragment, x } = spawn(lib, photos, event, clock, W, H, lastX);
      lastX = x;
      fragments = [...fragments, fragment].slice(-MAX_FRAGMENTS);
      blank = false;
      clearTimeout(timer);
      timer = undefined;
      run();
    };

    const render = () => {
      if (!img) return;
      draw(fragments, img, dpr);
      ctx.putImageData(img, 0, 0);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!lib || !img) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      clock += dt;
      fragments = fragments.filter((f) => stepFragment(f, lib!, clock, dt));
      if (fragments.length) {
        render();
        // chain straight on: run() restarts the clock, which would leave this frame's own work out of dt
        if (onScreen && !document.hidden) raf = requestAnimationFrame(frame);
      } else {
        if (!blank) {
          render();
          blank = true;
        }
        // pause, then the next ambient fragment
        timer = setTimeout(() => launch(false), between(GAP) * 1000);
      }
    };

    const run = () => {
      if (!raf && onScreen && !document.hidden && fragments.length) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      img = ctx.createImageData(canvas.width, canvas.height);
      if (reduced && lib) still();
      else render();
    };

    // reduced motion: one fragment, frozen halfway along its route
    const still = () => {
      if (!lib || !img) return;
      const { fragment } = spawn(lib, photos, false, 0, W, H, lastX);
      const mid = fragment.dur / 2;
      stepFragment(fragment, lib, mid, 0);
      fragments = [fragment];
      render();
    };

    onFilterRef.current = (f) => {
      photos = selectionPhotos(f);
      // picking a filter sends a fragment of that selection right away (a filter event)
      if (f && !reduced) launch(true);
      else if (reduced) still();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });
    io.observe(canvas);
    const onVisibility = () => run();
    document.addEventListener('visibilitychange', onVisibility);

    loadLibrary().then((l) => {
      if (cancelled) return;
      lib = l;
      photos = selectionPhotos(filterRef.current);
      canvas.style.opacity = '1';
      if (reduced) still();
      else launch(Boolean(filterRef.current));
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      onFilterRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700"
      // soft lower edge: the band ends just above the filter chips, so no hard cut line
      style={{
        maskImage: 'linear-gradient(to bottom, #000 72%, transparent)',
        WebkitMaskImage: 'linear-gradient(to bottom, #000 72%, transparent)',
      }}
    />
  );
});
