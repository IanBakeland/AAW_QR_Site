import { memo, useEffect, useRef } from 'react';

import vertikoUrl from '@/assets/vertiko-livingwall-plus.webp';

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
  TAU,
} from './wall-particles';
import { tilt } from './tilt';

/**
 * Home cloud: the A@W material wall (ThreeToTouchDesigner, particles.wgsl) on the Figma "home"
 * frame (Frame 58, 440 × 956): a dense cloud in the lower half of the screen, under and over the
 * tag network, the top stays dark for the logo and the intro.
 *
 * - makeForm(): four gaussian forms placed like the cloud in the frame, each drifting on its own
 *   slow path, swirling (inner points faster), breathing, with edge dust
 * - the forms rise: in below the bottom edge, slowly up, faster near the top and out, like a remote
 *   sending the cloud to the wall in front of the visitor; a tapped formation is launched up too
 * - every form shows a real product photo (the more colourful half of the library) and moves on (Image Cycle 20 s,
 *   step 3), new photos growing in as organic noise regions (formPid morph)
 * - filter event (a phone zone on the wall): `pulse` at a tag recolours the field from that tag
 *   outward with the subcategory's photos and pulls nearby particles into a dense formation of
 *   two or three of them (formationPoint + spiral approach), with an energy ring and livelier springs
 * - tilt (tilt.ts): the forms lean with the phone; the springs make the particles follow fluidly
 * - glsl_sim spring per particle, glsl_grade colours, TouchWall's soft web sprite (glow) with normal
 *   blending (wall-particles.ts); noise is baked into coarse grids per frame like glsl_folds
 *
 * - welcome (`intro`, home-welcome.tsx): 'form' gathers most particles into a real product, the wall's
 *   cut-out of VERTIKO LIVINGWALL PLUS (TouchWall photos/cutout/047, 192 px), spiralling in from the bottom
 *   up like a Material Reveal; 'top' sends the product's particles streaming up and out through the top
 *   edge (top rows first), they come back in unseen as the cloud, which is squeezed into the top band
 *   behind the wordmark so the welcome text has the middle; null lets the cloud fill the screen again
 * - particles are TouchWall's web sprite (glow.wgsl): soft luminous points, not lit balls
 *
 * Pauses on hidden tabs; one still frame with prefers-reduced-motion.
 */

export type HomePulse = { key: number; x: number; y: number; ids: string[] } | null;
/** Welcome sequence: 'cloud' (and preload the product), 'form' (the product), 'top' (cloud at the top). */
export type HomeIntro = 'cloud' | 'form' | 'top' | null;

const DESIGN_W = 440;

const PARTICLES = 24000;
const HOME_SATURATION = 1.45; // Home's colour lift over the graded photo colours (1 = as on the wall)
const HOME_NEUTRAL_ALPHA = 0.3; // how visible a white / grey / brown particle stays on Home (1 = as coloured ones)
const MIN_PARTICLES = 9000;
const FRAME_BUDGET = 12; // ms of simulation + drawing per frame before the count steps down
/** Forms in Figma frame px: lane (x), size and shape; they rise through the frame (makeForms). */
const LAYOUT = [
  { x: 95, r: 175, sx: 1.35, sy: 0.75, share: 0.3 },
  { x: 405, r: 160, sx: 1.1, sy: 0.9, share: 0.27 },
  { x: 75, r: 185, sx: 1.3, sy: 0.8, share: 0.27 },
  { x: 255, r: 130, sx: 1.2, sy: 0.85, share: 0.16 },
];
const FORMS = LAYOUT.length;
const SIGMA = 0.34; // gaussian spread in units of the form radius (concentrated core)
const EDGE_DUST = 0.6;
const WARP = 0.22; // organic warp, wall metres (S)
const POINT = 1.45; // glow sprite radius, CSS px (wall Point Size, scaled to a phone; the bright core is about half)
const RISE = 22; // s for one form to cross the screen from below the bottom to above the top
const RISE_EASE = 2.2; // > 1: slow in the lower half, speeding up towards the top (sent to the wall)
const LAUNCH = 2.2; // a tapped formation shoots up: screen heights per s² once it has gathered
const LAUNCH_AT = 0.4; // s after the tap
const RESPONSE = 1.6;
const GAIN = 0.95;
const PHOTO_SPAN = 0.9;
const COLOR_TIME = 0.7;
const ZONE_FADE = 0.8; // s, a pulse fades in fast and lets go after HOLD
const HOLD = 3.5; // s
const GRID_STEP = 0.12; // noise-space units per grid cell
// Tilt: forms lean further than the tags (TAG_LEAN in home.tsx), so the cloud reads as the nearer
// layer; small next to the rise, so the cloud still always travels up and out of the top.
const LEAN_X = 0.1; // of the screen width at full tilt
const LEAN_Y = 0.045; // of the screen height
// Welcome product (intro 'form')
const SHAPE_RES = 128; // cut-out samples per side (one per ~2.5 CSS px on a phone)
const SHAPE_SHARE = 0.9; // particles that join the product; the rest keep drifting around it
const SHAPE_GATHER = 1.8; // s for the whole product to gather (each particle takes 0.5 of it, staggered)
const SHAPE_POINT = 1.15; // sprite size inside the product: denser, so the photo reads
const SHAPE_LIFT = 1.2; // the sprite's shading darkens a little: lift the photo back to its own brightness
const SHAPE_SPRING = 7; // rad/s: product particles follow their path closely (the cloud's springs take seconds)
const FLOW_ACC = 0.3; // intro 'top': the product streams up and out, screen heights per s²
const FLOW_STAGGER = 1.4; // s between the product's top row leaving and its bottom row
const FLOW_END = 6; // s: whatever has not left the screen by then goes unseen
const TOP_BAND = 0.28; // intro 'top': the forms' centres squeezed into this share of the screen height

type Form = {
  cx: number;
  cy: number;
  r: number;
  cos: number;
  sin: number;
  sx: number;
  sy: number;
  pid: number;
  pidB: number;
  blendB: number;
  step: number;
  wrapped: boolean; // left through the top and came back in below this frame
};

const newForm = (): Form => ({ cx: 0, cy: 0, r: 1, cos: 1, sin: 0, sx: 1, sy: 1, pid: 0, pidB: 0, blendB: 0, step: -1, wrapped: false });

/**
 * makeForm() for the home frame, rising: every form enters below the bottom edge, drifts up and
 * leaves through the top, like a remote sending the cloud to the wall the phone points at.
 * Forms are staggered so one enters every RISE / FORMS seconds, each with its next photo.
 * Px coordinates, y down.
 */
function makeForms(t: number, W: number, H: number, photos: number[], out: Form[]) {
  const n = photos.length;
  const kx = W / DESIGN_W;
  for (let k = 0; k < FORMS; k++) {
    const L = LAYOUT[k];
    const fx = mix(0.07, 0.15, rnd(k, 20));
    const fy = mix(0.07, 0.15, rnd(k, 21));
    const phx = rnd(k, 22) * TAU;
    const phy = rnd(k, 23) * TAU;
    const a = rnd(k, 14) * 0.6 - 0.3 + t * (rnd(k, 24) - 0.5) * 0.06;
    const breathe = 1 + 0.07 * Math.sin(t * 0.21 + phx * 1.7);
    const cyc = t / RISE + k / FORMS + rnd(k, 25) * 0.1;
    const step = Math.floor(cyc);
    const p = cyc - step;
    const base = k * 7 + 11;
    const f = out[k];
    f.r = L.r * kx;
    const reach = f.r * L.sy; // vertical extent of the form
    const depth = mix(0.6, 1.2, rnd(k, 26)); // each form its own depth: the cloud shears a little as it leans
    f.cx = L.x * kx + W * 0.05 * Math.sin(t * fx + phx) + tilt.x * W * LEAN_X * depth;
    f.cy = mix(H + reach * 1.15, -reach * 1.5, Math.pow(p, RISE_EASE)) + H * 0.015 * Math.sin(t * fy + phy) + tilt.y * H * LEAN_Y * depth;
    f.cos = Math.cos(a);
    f.sin = Math.sin(a);
    f.sx = L.sx * breathe;
    f.sy = L.sy * breathe;
    // a new photo for every crossing; halfway up the next one grows in (formPid morph)
    f.pid = n ? photos[(base + step * 3) % n] : 0;
    f.pidB = n ? photos[(base + (step + 1) * 3) % n] : 0;
    f.blendB = smoothstep(0.45, 0.8, p);
    f.wrapped = f.step !== -1 && f.step !== step;
    f.step = step;
  }
}

type Zone = {
  photos: number[];
  s: number;
  start: number;
  x: number;
  y: number;
  r: number;
  seed: number;
  fx: Float32Array;
  fy: Float32Array;
  fpid: Int32Array;
};

type Grids = { warpX: NoiseGrid; warpY: NoiseGrid; wipe: NoiseGrid; kickX: NoiseGrid; kickY: NoiseGrid; x0: number; y0: number };

type State = {
  // fixed per particle
  own: Uint8Array;
  gx: Float32Array;
  gy: Float32Array;
  rg: Float32Array;
  size: Float32Array;
  // simulated
  px: Float32Array;
  py: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  cr: Float32Array;
  cg: Float32Array;
  cb: Float32Array;
  ca: Float32Array;
  n: number; // particles in use (≤ PARTICLES)
  init: boolean;
  t: number;
  zone: Zone;
  grids: Grids | null;
  // welcome: the product's spot (units of its size, centred) and colour per particle, and the weights
  intro: HomeIntro;
  shapeReady: boolean;
  shx: Float32Array;
  shy: Float32Array;
  shc: Float32Array; // rgb
  se: Float32Array; // how far each particle is in the product (sprite size)
  formW: number;
  topW: number;
  flowAt: number; // sim time the product started streaming out, -1 = not
  gone: Uint8Array; // left through the top during this stream
};

function createState(): State {
  const n = PARTICLES;
  const st: State = {
    own: new Uint8Array(n),
    gx: new Float32Array(n),
    gy: new Float32Array(n),
    rg: new Float32Array(n),
    size: new Float32Array(n),
    px: new Float32Array(n),
    py: new Float32Array(n),
    vx: new Float32Array(n),
    vy: new Float32Array(n),
    cr: new Float32Array(n),
    cg: new Float32Array(n),
    cb: new Float32Array(n),
    ca: new Float32Array(n),
    n,
    init: true,
    t: Math.random() * 500,
    zone: { photos: [], s: 0, start: -999, x: 0, y: 0, r: 1, seed: 0, fx: new Float32Array(n), fy: new Float32Array(n), fpid: new Int32Array(n) },
    grids: null,
    intro: null,
    shapeReady: false,
    shx: new Float32Array(n),
    shy: new Float32Array(n),
    shc: new Float32Array(n * 3),
    se: new Float32Array(n),
    formW: 0,
    topW: 0,
    flowAt: -1,
    gone: new Uint8Array(n),
  };
  for (let i = 0; i < n; i++) {
    // form by share, then a Box–Muller gaussian point (makeForm particles)
    let u = rnd(i, 2);
    let k = 0;
    while (k < FORMS - 1 && u > LAYOUT[k].share) u -= LAYOUT[k++].share;
    st.own[i] = k;
    const rg = Math.sqrt(-2 * Math.log(Math.max(rnd(i, 3), 1e-6)));
    const ag = rnd(i, 4) * TAU;
    st.gx[i] = rg * Math.cos(ag) * SIGMA;
    st.gy[i] = rg * Math.sin(ag) * SIGMA;
    st.rg[i] = rg;
    // wall: size = uPoint * mix(0.75, 1.15, core)
    const core = 1 - smoothstep(0.5, 2, rg);
    st.size[i] = POINT * mix(0.75, 1.15, core) * mix(0.85, 1.2, rnd(i, 15));
  }
  return st;
}

/** Noise grids over the stage plus a margin, in the shader's noise space (S = a 4 m slice of wall). */
function createGrids(W: number, H: number): Grids {
  const S = W / 4;
  const sized = (scale: number, step: number) =>
    new NoiseGrid(Math.ceil((1.8 * W * scale) / S / step) + 2, Math.ceil((1.6 * H * scale) / S / step) + 2);
  const g: Grids = {
    warpX: sized(0.55, GRID_STEP),
    warpY: sized(0.55, GRID_STEP),
    wipe: sized(0.9, GRID_STEP),
    kickX: sized(1.8, GRID_STEP),
    kickY: sized(1.8, GRID_STEP),
    x0: (-0.4 * W) / S,
    y0: (-0.3 * H) / S,
  };
  // the event turbulence field is static (z = 0 and 5 in the shader): bake it once
  g.kickX.fill(g.x0 * 1.8, g.y0 * 1.8, GRID_STEP, 0);
  g.kickY.fill(g.x0 * 1.8, g.y0 * 1.8, GRID_STEP, 5);
  return g;
}

/** The cut-out at SHAPE_RES², straight alpha (getImageData un-premultiplies). Loaded once, on the welcome only. */
let shapePromise: Promise<ImageData> | null = null;
const loadShape = () =>
  (shapePromise ??= (async () => {
    const img = new Image();
    img.src = vertikoUrl;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = SHAPE_RES;
    const cx = c.getContext('2d', { willReadFrequently: true })!;
    cx.drawImage(img, 0, 0, SHAPE_RES, SHAPE_RES);
    return cx.getImageData(0, 0, SHAPE_RES, SHAPE_RES);
  })());

/** Every particle a random pixel inside the silhouette (like reveal.wgsl), in the photo's own colour so it reads. */
function fillShape(st: State, data: Uint8ClampedArray) {
  const inside: number[] = [];
  for (let p = 0; p < SHAPE_RES * SHAPE_RES; p++) if (data[p * 4 + 3] >= 160) inside.push(p);
  if (!inside.length) return;
  for (let i = 0; i < PARTICLES; i++) {
    const p = inside[Math.floor(rnd(i, 400) * inside.length)];
    st.shx[i] = ((p % SHAPE_RES) + rnd(i, 401)) / SHAPE_RES - 0.5;
    st.shy[i] = (Math.floor(p / SHAPE_RES) + rnd(i, 402)) / SHAPE_RES - 0.5;
    for (let c = 0; c < 3; c++) st.shc[i * 3 + c] = Math.min(1, (data[p * 4 + c] / 255) * SHAPE_LIFT);
  }
  st.shapeReady = true;
}

const forms = Array.from({ length: FORMS }, newForm);
const formsZone = Array.from({ length: FORMS }, newForm);
const tmp = new Float32Array(3);

function step(st: State, lib: Library, dtIn: number, W: number, H: number) {
  const dt = Math.min(Math.max(dtIn, 0), 1 / 30);
  st.t += dt;
  const t = st.t;
  const z = st.zone;
  const age = t - z.start;
  const target = age < HOLD ? 1 : 0;
  z.s += (target - z.s) * (1 - Math.exp(-dt / (ZONE_FADE / 3)));
  if (z.s < 1e-3 && target === 0) z.s = 0;
  const zoneOn = z.s > 0.001 && z.photos.length > 0;
  const energy = zoneOn ? smoothstep(0, 0.25, age) * (1 - smoothstep(1.5, 4, age)) * z.s : 0;
  const zoneForm = smoothstep(0.05, 1.1, age);
  const reach = zoneOn ? age * W * 0.9 : 0;
  // once gathered, the tapped formation is sent up and out of the top edge
  const zy = z.y - H * LAUNCH * Math.max(age - LAUNCH_AT, 0) ** 2;

  // the home cloud shows the more colourful half of the photos (still real photo colours)
  makeForms(t, W, H, lib.vivid, forms);
  if (zoneOn) makeForms(t, W, H, z.photos, formsZone);

  const S = W / 4;
  const g = (st.grids ??= createGrids(W, H));
  const ws = (4 % 1000) * 0.37 + t * 0.035;
  g.warpX.fill(g.x0 * 0.55, g.y0 * 0.55, GRID_STEP, ws);
  g.warpY.fill(g.x0 * 0.55 + 17.3, g.y0 * 0.55 + 17.3, GRID_STEP, ws);
  const needWipe = zoneOn || forms.some((f) => f.blendB > 0);
  if (needWipe) g.wipe.fill(g.x0 * 0.9, g.y0 * 0.9, GRID_STEP, t * 0.02 + 3.7);

  const zeta = 1 - 0.45 * energy;
  const kc0 = dt / COLOR_TIME;

  // welcome weights: the product gathers / lets go at an even pace, the top band eases (a still frame jumps)
  const topT = st.intro === 'top' ? 1 : 0;
  if (topT && st.flowAt < 0 && st.formW > 0) {
    st.flowAt = t; // the product streams out
    st.gone.fill(0);
  } else if (!topT && st.flowAt >= 0) {
    st.flowAt = -1; // the welcome restarted (B) or closed: let the product go back to the cloud
    st.formW = 0;
    st.gone.fill(0);
  }
  const flowing = st.flowAt >= 0 && st.formW > 0;
  if (flowing && (t - st.flowAt > FLOW_END || !dt)) st.formW = 0; // stream over (a still frame skips it)
  const formT = st.intro === 'form' || (flowing && st.formW > 0) ? 1 : 0;
  st.formW = dt ? Math.min(1, Math.max(0, st.formW + (Math.sign(formT - st.formW) * dt) / SHAPE_GATHER)) : formT;
  st.topW = dt ? st.topW + (topT - st.topW) * (1 - Math.exp(-dt / 0.6)) : topT;
  if (st.topW < 1e-3 && !topT) st.topW = 0;
  const shapeOn = st.shapeReady && st.formW > 0;
  const shapeSize = Math.min(W * 0.82, H * 0.5);
  const shapeY = H * 0.47;

  for (let i = 0; i < st.n; i++) {
    const own = st.own[i];
    const f = forms[own];
    const rg = st.rg[i];
    let gx = st.gx[i];
    let gy = st.gy[i];
    const sw = (t * (0.05 + 0.04 * rnd(i, 9))) / (0.6 + 0.4 * rg);
    const cs = Math.cos(sw);
    const sn = Math.sin(sw);
    const rx = cs * gx - sn * gy;
    gy = sn * gx + cs * gy;
    gx = rx;
    const ex = gx * f.sx * f.r;
    const ey = gy * f.sy * f.r;
    let x = f.cx + f.cos * ex - f.sin * ey;
    let y = f.cy - (f.sin * ex + f.cos * ey);
    let alpha = mix(0.4, 1, 1 - smoothstep(0.7, 2.3, rg));
    const edge = Math.max(rg - 1.2, 0) * EDGE_DUST;
    if (edge > 0) {
      const dx = x - f.cx;
      const dy = y - f.cy;
      const dl = Math.hypot(dx, dy) + 1e-5;
      const flowOut = (rnd(i, 8) + t * 0.03 * (0.5 + rnd(i, 10))) % 1;
      x += (dx / dl) * flowOut * edge * f.r * 0.35;
      y += (dy / dl) * flowOut * edge * f.r * 0.35;
      alpha *= 1 - 0.6 * flowOut;
    }

    const wipe = needWipe ? 0.5 + 0.5 * g.wipe.at((x / S) * 0.9, (y / S) * 0.9) : 0.5;
    let useZone = false;
    if (zoneOn) {
      const d = Math.hypot(x - z.x, y - z.y) + (wipe - 0.5) * W * 0.3;
      useZone = rnd(i, 107) < z.s * (1 - smoothstep(reach * 0.6, reach, d));
    }
    const F = useZone ? formsZone[own] : f;
    const next = mix(wipe, rnd(i, 30), 0.12) < F.blendB;
    photoColor(lib, next ? F.pidB : F.pid, mirror(0.5 + gx / (2 * PHOTO_SPAN)), mirror(0.5 - gy / (2 * PHOTO_SPAN)), tmp);
    // Home only: the photo colours pushed away from grey, so the site feels colourful (browns turn warm
    // orange, greys stay grey); the wall itself keeps the plain grade
    const lum = 0.2126 * tmp[0] + 0.7152 * tmp[1] + 0.0722 * tmp[2];
    let r = Math.min(1, Math.max(0, mix(lum, tmp[0], HOME_SATURATION)));
    let gC = Math.min(1, Math.max(0, mix(lum, tmp[1], HOME_SATURATION)));
    let b = Math.min(1, Math.max(0, mix(lum, tmp[2], HOME_SATURATION)));
    // ...and the neutral particles (white, grey, dark brown) fade back, so the coloured ones carry the cloud
    // while every form keeps its shape
    {
      const mx = Math.max(r, gC, b);
      const d = mx - Math.min(r, gC, b);
      let vivid = mx > 0 ? smoothstep(0.12, 0.4, d / mx) * smoothstep(0.15, 0.4, mx) : 0;
      // orange-brown hue (r ≥ g ≥ b, g about half of r) that is not light: brown, not orange
      if (r >= gC && gC >= b && d > 0 && (gC - b) / d > 0.25 && (gC - b) / d < 0.85 && mx < 0.62) vivid *= 0.35;
      alpha *= mix(HOME_NEUTRAL_ALPHA, 1, vivid);
    }

    // organic warp + shimmer + a per-particle wobble (in place of the fine turbulence layer)
    x += g.warpX.at((x / S) * 0.55, (y / S) * 0.55) * WARP * S;
    y += g.warpY.at((x / S) * 0.55 + 17.3, (y / S) * 0.55 + 17.3) * WARP * S;
    const sp = 0.8 + 1.6 * rnd(i, 11);
    const ph = rnd(i, 12) * TAU;
    x += 0.0018 * S * Math.sin(t * sp + ph);
    y += 0.0018 * S * Math.cos(t * sp * 1.3 + ph);
    const ti = mix(0.35, 1.65, rnd(i, 13)) * 0.8;
    const tp = rnd(i, 14) * TAU;
    x += Math.sin(t * 0.18 + tp) * ti * 0.04 * S;
    y += Math.sin(t * 0.15 + tp * 1.7) * ti * 0.04 * S;

    // --- welcome: the forms' centres moved up into the top band (each form keeps most of its shape); a form
    // still coming in from below stays hidden ---
    if (st.topW > 0) {
      alpha *= 1 - st.topW * smoothstep(0.75 * H, H, f.cy);
      y = mix(y, f.cy * TOP_BAND - H * 0.03 + (y - f.cy) * 0.75, st.topW);
    }

    // --- welcome: the product, spiralling in from the bottom up, breathing a little ---
    let e = 0;
    if (shapeOn && rnd(i, 403) < SHAPE_SHARE && !st.gone[i]) {
      const d = 0.5 * mix(rnd(i, 404), 0.5 - st.shy[i], 0.4);
      e = smoothstep(d, d + 0.5, st.formW);
      if (e > 0) {
        const sw = (1 - e) * 1.6;
        const spread = (1 + 0.6 * (1 - e) + 0.012 * Math.sin(t * 0.9)) * shapeSize;
        const ox = st.shx[i] * spread;
        const oy = st.shy[i] * spread;
        let tx = W / 2 + Math.cos(sw) * ox - Math.sin(sw) * oy;
        let ty = shapeY + Math.sin(sw) * ox + Math.cos(sw) * oy;
        // streaming out: accelerating up, fanning out and swaying, top rows first
        const lt = flowing ? t - st.flowAt - FLOW_STAGGER * (0.5 + st.shy[i]) - 0.25 * rnd(i, 405) : 0;
        if (lt > 0) {
          ty -= H * FLOW_ACC * lt * lt;
          tx += ox * 0.6 * lt + Math.sin(lt * 1.8 + rnd(i, 406) * TAU) * S * 0.25 * Math.min(lt, 1);
          if (st.py[i] < -4) {
            st.gone[i] = 1; // out through the top: back to the cloud, unseen
            e = 0; // (the mixes below then leave the cloud's values)
          }
        }
        x = mix(x, tx, e);
        y = mix(y, ty, e);
        r = mix(r, st.shc[i * 3], e);
        gC = mix(gC, st.shc[i * 3 + 1], e);
        b = mix(b, st.shc[i * 3 + 2], e);
        alpha = mix(alpha, 1, e);
      }
    }
    const left = st.se[i] > 0.5 && e === 0 && st.gone[i] === 1;
    st.se[i] = e;

    // --- filter event at a tag: energy ring + recruitment into the formation ---
    if (zoneOn) {
      const dx = x - z.x;
      const dy = y - z.y;
      const dl = Math.hypot(dx, dy) + 1e-5;
      const ringX = (dl - age * W * 0.6) / (0.3 * S);
      const ring = Math.exp(-ringX * ringX) * energy;
      x += (dx / dl) * ring * 0.22 * S;
      y += (dy / dl) * ring * 0.22 * S;
      const recruit = 0.02 + 0.6 * Math.exp(-(dl * dl) / (2.2 * z.r * 2.2 * z.r));
      if (rnd(i, 300, z.seed) < recruit * z.s) {
        const delay = rnd(i, 301, z.seed) * 0.3;
        const e = smoothstep(delay, delay + 0.35, zoneForm) * z.s;
        if (e > 0) {
          const ox = z.fx[i];
          const oy = z.fy[i];
          const swz = (1 - e) * 2.4;
          const spread = (1 + 0.9 * (1 - e)) * z.r;
          const tx = z.x + (Math.cos(swz) * ox - Math.sin(swz) * oy) * spread;
          const ty = zy - (Math.sin(swz) * ox + Math.cos(swz) * oy) * spread;
          x = mix(x, tx, e);
          y = mix(y, ty, e);
          photoColor(lib, z.fpid[i], mirror(0.5 + ox / 3), mirror(0.5 - oy / 3), tmp);
          r = mix(r, tmp[0] * 1.18, e);
          gC = mix(gC, tmp[1] * 1.18, e);
          b = mix(b, tmp[2] * 1.18, e);
          alpha = mix(alpha, 1, e);
        }
      }
    }

    // --- glsl_sim: damped spring toward the target ---
    // a form that left through the top comes back in below the bottom: jump there unseen
    // (a particle that streamed out of the top comes back as the cloud from black: a slow fade in)
    if (st.init || left || (e === 0 && (f.wrapped || (!st.topW && y - st.py[i] > H * 0.6)))) {
      st.px[i] = x;
      st.py[i] = y;
      st.vx[i] = 0;
      st.vy[i] = 0;
      st.cr[i] = left ? 0 : r;
      st.cg[i] = left ? 0 : gC;
      st.cb[i] = left ? 0 : b;
      st.ca[i] = left ? 0 : alpha;
      continue;
    }
    const w = mix(mix(0.8, 2, rnd(i, 101)) * RESPONSE * (1 + 1.2 * energy + 1.5 * st.topW), SHAPE_SPRING * mix(0.8, 1.2, rnd(i, 101)), e);
    let ax = (x - st.px[i]) * w * w - st.vx[i] * 2 * zeta * w;
    let ay = (y - st.py[i]) * w * w - st.vy[i] * 2 * zeta * w;
    if (energy > 0) {
      ax += 2 * energy * S * g.kickX.at((st.px[i] / S) * 1.8, (st.py[i] / S) * 1.8);
      ay += 2 * energy * S * g.kickY.at((st.px[i] / S) * 1.8, (st.py[i] / S) * 1.8);
    }
    st.vx[i] += ax * dt;
    st.vy[i] += ay * dt;
    st.px[i] += st.vx[i] * dt;
    st.py[i] += st.vy[i] * dt;
    const diff = Math.abs(r - st.cr[i]) + Math.abs(gC - st.cg[i]) + Math.abs(b - st.cb[i]);
    const kc = diff < 0.1 ? Math.min(1, dt / 0.06) : Math.min(1, kc0 * mix(0.7, 1.3, rnd(i, 103)) * (zoneOn || e > 0 ? 3 : 1.4));
    st.cr[i] += (r - st.cr[i]) * kc;
    st.cg[i] += (gC - st.cg[i]) * kc;
    st.cb[i] += (b - st.cb[i]) * kc;
    st.ca[i] += (alpha - st.ca[i]) * kc;
  }
  st.init = false;
}

function draw(st: State, img: ImageData, dpr: number) {
  clearFrame(img);
  for (let i = 0; i < st.n; i++) {
    const size = st.size[i] * (1 + (SHAPE_POINT - 1) * st.se[i]);
    dot(img, st.px[i] * dpr, st.py[i] * dpr, size * dpr, st.cr[i], st.cg[i], st.cb[i], st.ca[i] * GAIN, 'glow');
  }
}

/**
 * Full-screen canvas. Placed over the tags with `mix-blend-mode: lighten` (as the cloud in the
 * Figma frame): white tags stay white, the black label text takes the particle colours.
 */
export const HomeField = memo(function HomeField({ pulse, intro = null }: { pulse: HomePulse; intro?: HomeIntro }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onPulseRef = useRef<((p: NonNullable<HomePulse>) => void) | null>(null);
  const introRef = useRef<HomeIntro>(intro);
  const onIntroRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (pulse) onPulseRef.current?.(pulse);
  }, [pulse]);

  useEffect(() => {
    introRef.current = intro;
    onIntroRef.current?.();
  }, [intro]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const st = createState();
    let lib: Library | null = null;
    let img: ImageData | null = null;
    let raf = 0;
    let last = 0;
    let dpr = 1;
    let W = 0;
    let H = 0;
    let cancelled = false;
    let cost = 0; // ms per frame, smoothed
    let slow = 0;

    const render = () => {
      if (!lib || !img) return;
      draw(st, img, dpr);
      ctx.putImageData(img, 0, 0);
    };
    const frame = (now: number) => {
      raf = 0;
      if (!lib || !img) return;
      const t0 = performance.now();
      step(st, lib, (now - last) / 1000, W, H);
      last = now;
      render();
      // slower phones: drop particles (evenly, indices are random over the forms) until a frame fits
      cost = mix(cost, performance.now() - t0, 0.1);
      if (cost > FRAME_BUDGET && st.n > MIN_PARTICLES && ++slow > 30) {
        st.n = Math.max(MIN_PARTICLES, Math.floor(st.n * 0.8));
        slow = 0;
        cost = FRAME_BUDGET * 0.8;
      }
      // chain straight on (not run(): that restarts the clock, so dt would leave out this frame's own work
      // and the cloud would run slower the heavier a frame is, out of step with the welcome's timers)
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    const run = () => {
      if (!raf && !reduced && !document.hidden && lib) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const still = () => {
      if (!lib || !img) return;
      st.init = true;
      step(st, lib, 0, W, H);
      render();
    };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      img = ctx.createImageData(canvas.width, canvas.height);
      st.grids = null;
      st.init = true;
      if (reduced) still();
    };

    onPulseRef.current = (p) => {
      if (!lib || reduced) return;
      const z = st.zone;
      z.photos = p.ids.map((id) => lib!.index.get(id)).filter((v): v is number => v !== undefined);
      z.x = p.x;
      z.y = p.y - canvas.offsetTop; // pulse is in page px; the canvas may bleed above the page (html.edge)
      z.r = (W / DESIGN_W) * 75;
      z.start = st.t;
      z.seed = Math.floor(Math.random() * 1e6);
      buildFormation(z.seed, [...z.photos].sort(() => Math.random() - 0.5), z.fx, z.fy, z.fpid);
    };

    onIntroRef.current = () => {
      st.intro = introRef.current;
      if (st.intro && !st.shapeReady) {
        loadShape().then(
          (d) => {
            if (cancelled) return;
            fillShape(st, d.data);
            if (reduced) still();
          },
          () => {}, // no product: the welcome still plays, as cloud and text
        );
      }
      if (reduced) still();
    };
    onIntroRef.current();

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const onVisibility = () => run();
    document.addEventListener('visibilitychange', onVisibility);

    loadLibrary().then((l) => {
      if (cancelled) return;
      lib = l;
      canvas.style.opacity = '1';
      if (reduced) still();
      else run();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      onPulseRef.current = null;
      onIntroRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="edge-bleed pointer-events-none absolute inset-0 h-full w-full opacity-0 mix-blend-lighten transition-opacity duration-1000"
    />
  );
});
