import { innovations } from '@/data';
import { colors } from '@/theme';

/**
 * Shared building blocks of the phone ports of the A@W material wall
 * (ThreeToTouchDesigner, src/wall/shaders/particles.wgsl): the shader's hash and simplex noise,
 * the product-photo colour library (8 × 8 grids from scripts/extract-palettes.py, graded like
 * glsl_grade), formationPoint(), a baked noise grid and the wall's sprite renderer (lit sphere, soft glow).
 * Used by WallField (overview header fragments) and HomeField (home cloud).
 */

export const TAU = Math.PI * 2;
export const GRADE = { vibrance: 0.6, contrast: 0.25, warmth: 0.04, exposure: 0.1 };

// ---------------------------------------------------------------------------
// hash + noise (same hash as the shader, compact 3D simplex noise)
// ---------------------------------------------------------------------------

export function hashU(xIn: number): number {
  let x = xIn >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}

export const SEED = 4; // wall default
export const rnd = (i: number, salt: number, seed = SEED) =>
  hashU(Math.imul(i, 0x9e3779b9) ^ hashU(salt + Math.imul(seed, 0x85ebca6b))) / 4294967295;

const PERM = (() => {
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = hashU(i * 7919 + 13) % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  const out = new Uint8Array(512);
  for (let i = 0; i < 512; i++) out[i] = p[i & 255];
  return out;
})();

const GRAD3 = new Int8Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1,
]);

function corner(dx: number, dy: number, dz: number, gi: number): number {
  let t = 0.6 - dx * dx - dy * dy - dz * dz;
  if (t < 0) return 0;
  t *= t;
  const g = (gi % 12) * 3;
  return t * t * (GRAD3[g] * dx + GRAD3[g + 1] * dy + GRAD3[g + 2] * dz);
}

export function snoise(x: number, y: number, z: number): number {
  const G3 = 1 / 6;
  const s = (x + y + z) / 3;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const k = Math.floor(z + s);
  const t = (i + j + k) * G3;
  const x0 = x - (i - t);
  const y0 = y - (j - t);
  const z0 = z - (k - t);
  let i1 = 0;
  let j1 = 0;
  let k1 = 0;
  let i2 = 0;
  let j2 = 0;
  let k2 = 0;
  if (x0 >= y0) {
    i2 = 1;
    if (y0 >= z0) {
      i1 = 1;
      j2 = 1;
    } else if (x0 >= z0) {
      i1 = 1;
      k2 = 1;
    } else {
      k1 = 1;
      k2 = 1;
    }
  } else {
    if (y0 < z0) {
      k1 = 1;
      j2 = 1;
      k2 = 1;
    } else if (x0 < z0) {
      j1 = 1;
      j2 = 1;
      k2 = 1;
    } else {
      j1 = 1;
      i2 = 1;
      j2 = 1;
    }
  }
  const ii = i & 255;
  const jj = j & 255;
  const kk = k & 255;
  return (
    32 *
    (corner(x0, y0, z0, PERM[ii + PERM[jj + PERM[kk]]]) +
      corner(x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, PERM[ii + i1 + PERM[jj + j1 + PERM[kk + k1]]]) +
      corner(x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, PERM[ii + i2 + PERM[jj + j2 + PERM[kk + k2]]]) +
      corner(x0 - 0.5, y0 - 0.5, z0 - 0.5, PERM[ii + 1 + PERM[jj + 1 + PERM[kk + 1]]]))
  );
}

export const smoothstep = (e0: number, e1: number, x: number) => {
  const s = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return s * s * (3 - 2 * s);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mirror = (u: number) => 1 - Math.abs(1 - (((u % 2) + 2) % 2));

// ---------------------------------------------------------------------------
// photo library: graded 8 × 8 colour grids, one Float32Array slice per photo
// ---------------------------------------------------------------------------

/**
 * all = every photo in innovation order; vivid = the photos with real bright colour (VIVID), same order.
 * The library is mostly neutral materials (white, grey, wood): mean chroma ranked browns and beiges high,
 * so the colourful photos are picked by their share of bright, saturated, non-brown cells instead.
 */
export type Library = { grid: Float32Array; index: Map<string, number>; all: number[]; vivid: number[] };

export function gradeInto(out: Float32Array, o: number, r0: number, g0: number, b0: number) {
  let r = r0 * (1 + GRADE.exposure);
  let g = g0 * (1 + GRADE.exposure);
  let b = b0 * (1 + GRADE.exposure);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  const k = 1 + GRADE.vibrance * (1 - smoothstep(0, 0.6, sat)) + 0.25 * GRADE.vibrance;
  r = mix(lum, r, k) * (1 + GRADE.warmth);
  g = mix(lum, g, k);
  b = mix(lum, b, k) * (1 - GRADE.warmth);
  const curve = (c: number) => {
    const x = Math.min(Math.max(c, 0), 1);
    return mix(x, x * x * (3 - 2 * x), GRADE.contrast);
  };
  out[o] = curve(r);
  out[o + 1] = curve(g);
  out[o + 2] = curve(b);
}

/**
 * What counts as a bright colour in a photo's 8 × 8 grid (graded values): saturated (HSV s), not dark, and
 * not brown (orange hues that are not light). minShare: a photo needs this share of such cells (5 % = 3 of
 * 64, in 23 of the 214 photos of the current export); minPhotos: fewer bright photos than this → fallback.
 */
const VIVID = { sat: 0.45, value: 0.35, brownHue: [15, 50], brownValue: 0.75, minShare: 0.05, minPhotos: 12 };

function vividShare(grid: Float32Array, p: number) {
  let n = 0;
  for (let c = 0; c < 64; c++) {
    const o = p * 192 + c * 3;
    const r = grid[o];
    const g = grid[o + 1];
    const b = grid[o + 2];
    const mx = Math.max(r, g, b);
    const d = mx - Math.min(r, g, b);
    if (!d || d / mx < VIVID.sat || mx < VIVID.value) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h >= VIVID.brownHue[0] && h <= VIVID.brownHue[1] && mx < VIVID.brownValue) continue;
    n++;
  }
  return n / 64;
}

let libraryPromise: Promise<Library> | null = null;
export const loadLibrary = () =>
  (libraryPromise ??= import('@/data/particle-palettes.json').then((m) => {
    const palettes = m.default as Record<string, string>;
    // library order = innovation order, so photos of a group sit next to each other like on the wall
    const ids = innovations.map((i) => i.id).filter((id) => palettes[id]);
    const grid = new Float32Array(ids.length * 192);
    ids.forEach((id, p) => {
      const hex = palettes[id];
      for (let c = 0; c < 64; c++) {
        const v = (k: number) => parseInt(hex.substr(c * 6 + k * 2, 2), 16) / 255;
        gradeInto(grid, p * 192 + c * 3, v(0), v(1), v(2));
      }
    });
    const chroma = ids.map((_, p) => {
      let sum = 0;
      for (let c = 0; c < 64; c++) {
        const o = p * 192 + c * 3;
        sum += Math.max(grid[o], grid[o + 1], grid[o + 2]) - Math.min(grid[o], grid[o + 1], grid[o + 2]);
      }
      return sum / 64;
    });
    const median = [...chroma].sort((a, b) => a - b)[Math.floor(chroma.length / 2)];
    const all = ids.map((_, p) => p);
    const bright = all.filter((p) => vividShare(grid, p) >= VIVID.minShare);
    // a library without enough bright photos keeps the old rule (the more colourful half), never an empty pool
    const vivid = bright.length >= VIVID.minPhotos ? bright : all.filter((p) => chroma[p] >= median);
    return { grid, index: new Map(ids.map((id, p) => [id, p])), all, vivid };
  }));

/** Bilinear colour of photo p at (u, v), v = 0 at the top. Writes into out[0..2]. */
export function photoColor(lib: Library, p: number, u: number, v: number, out: Float32Array) {
  const fx = Math.min(Math.max(u * 8 - 0.5, 0), 7);
  const fy = Math.min(Math.max(v * 8 - 0.5, 0), 7);
  const x0 = fx | 0;
  const y0 = fy | 0;
  const x1 = x0 < 7 ? x0 + 1 : 7;
  const y1 = y0 < 7 ? y0 + 1 : 7;
  const tx = fx - x0;
  const ty = fy - y0;
  const g = lib.grid;
  const b = p * 192;
  const a00 = b + (y0 * 8 + x0) * 3;
  const a10 = b + (y0 * 8 + x1) * 3;
  const a01 = b + (y1 * 8 + x0) * 3;
  const a11 = b + (y1 * 8 + x1) * 3;
  for (let c = 0; c < 3; c++) {
    out[c] = mix(mix(g[a00 + c], g[a10 + c], tx), mix(g[a01 + c], g[a11 + c], tx), ty);
  }
}


/**
 * formationPoint(): 2–4 merged lobes around a slightly offset centre. Writes every particle's
 * position (units of the formation radius, y up) and which of up to three photos colours it.
 */
export function buildFormation(seed: number, photos: number[], fx: Float32Array, fy: Float32Array, fpid: Int32Array, scale = 1) {
  const picks = photos.slice(0, 3);
  const key = hashU(seed + 7);
  const nL = 2 + (hashU(key + seed) % 3);
  const oa = rnd(key, 60, seed) * TAU;
  const ox = 0.3 * Math.cos(oa);
  const oy = 0.3 * Math.sin(oa);
  const lobes = Array.from({ length: nL }, (_, j) => {
    const lk = key * 8 + j;
    const la = rnd(lk, 62, seed) * TAU;
    const ld = j === 0 ? 0 : mix(0.45, 0.85, rnd(lk, 64, seed));
    return {
      cx: ox + ld * Math.cos(la),
      cy: oy + ld * Math.sin(la),
      r: mix(0.55, 0.9, rnd(lk, 65, seed)) * (j === 0 ? 1.15 : 1),
      st: mix(0.8, 1.35, rnd(lk, 67, seed)),
      rot: rnd(lk, 68, seed) * TAU,
    };
  });
  for (let i = 0; i < fx.length; i++) {
    const L = lobes[Math.min(Math.floor(rnd(i, 70, seed) * nL), nL - 1)];
    const a = rnd(i, 72, seed) * TAU;
    let rr = Math.sqrt(rnd(i, 74, seed));
    if (rnd(i, 76, seed) < 0.06) rr = 1 + rnd(i, 77, seed) * 0.5;
    const qx = Math.cos(a) * rr * L.st * L.r;
    const qy = Math.sin(a) * rr * L.r;
    const co = Math.cos(L.rot);
    const so = Math.sin(L.rot);
    fx[i] = (L.cx + co * qx - so * qy) * scale;
    fy[i] = (L.cy + so * qx + co * qy) * scale;
    fpid[i] = picks.length ? picks[Math.floor(rnd(i, 302, seed) * picks.length) % picks.length] : 0;
  }
}

// the app background (colors.bg) as one RGBA word (little-endian: 0xAABBGGRR), so the canvas blends into the page
const BG_WORD = (() => {
  const n = parseInt(colors.bg.slice(1), 16);
  return ((0xff << 24) | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff)) >>> 0;
})();

/** Opaque app-background frame to draw the particles onto. */
export function clearFrame(img: ImageData) {
  new Uint32Array(img.data.buffer).fill(BG_WORD);
}

// ---------------------------------------------------------------------------
// sprites, drawn with normal "over" blending like the wall (THREE.NormalBlending):
// - 'sphere': the material particles' crisp lit sphere (sprite.wgsl ← glsl_sphere + pointsprite_points)
// - 'glow': the web particles' soft luminous point (glow.wgsl): a bright core, a faint halo and no hard
//   edge, so dense particles blend into one fluid surface instead of reading as little balls
// ---------------------------------------------------------------------------

export type SpriteKind = 'sphere' | 'glow';
type Sprite = { off: Int32Array; dx: Int8Array; dy: Int8Array; a: Float32Array; shade: Float32Array };
const SPRITE_STEP = 0.25; // device px between prepared radii
const SPRITES: Record<SpriteKind, Sprite[]> = { sphere: [], glow: [] };
const LIGHT = (() => {
  const l = Math.hypot(-0.45, 0.55, 0.7);
  return [-0.45 / l, 0.55 / l, 0.7 / l];
})();

function makeSprite(radius: number, kind: SpriteKind): Sprite {
  const R = Math.ceil(radius + 0.5);
  const dx: number[] = [];
  const dy: number[] = [];
  const a: number[] = [];
  const shade: number[] = [];
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y);
      const px = x / radius;
      const py = -y / radius; // v up
      const r2 = Math.min(px * px + py * py, 1);
      const nz = Math.sqrt(1 - r2);
      const diff = Math.max(px * LIGHT[0] + py * LIGHT[1] + nz * LIGHT[2], 0);
      let cover: number;
      let c: number;
      if (kind === 'glow') {
        cover = Math.min(Math.exp(-r2 * 4.5) + Math.exp(-r2 * 1.4) * 0.3, 1) * (1 - smoothstep(0.8, 1, d / radius));
        c = 0.85 + 0.3 * diff;
      } else {
        cover = Math.min(Math.max(radius + 0.5 - d, 0), 1); // anti-aliased round edge
        // reflect(-L, n).z = 2 (n·L) n.z - L.z
        c = 0.5 + 0.75 * diff + Math.pow(Math.max(2 * diff * nz - LIGHT[2], 0), 24) * 0.25;
      }
      if (cover <= 0.01) continue;
      dx.push(x);
      dy.push(y);
      a.push(cover);
      shade.push(c * 255);
    }
  }
  return { off: new Int32Array(dx.length), dx: Int8Array.from(dx), dy: Int8Array.from(dy), a: Float32Array.from(a), shade: Float32Array.from(shade) };
}

const spriteWidth: Record<SpriteKind, number> = { sphere: -1, glow: -1 };
function spriteFor(radius: number, width: number, kind: SpriteKind): Sprite {
  const list = SPRITES[kind];
  if (width !== spriteWidth[kind]) {
    // offsets depend on the row length: rebuild them when the canvas width changes
    spriteWidth[kind] = width;
    for (const s of list) for (let k = 0; k < s.off.length; k++) s.off[k] = (s.dy[k] * width + s.dx[k]) * 4;
  }
  const k = Math.max(0, Math.round(radius / SPRITE_STEP) - 2);
  while (list.length <= k) {
    const s = makeSprite((list.length + 2) * SPRITE_STEP, kind);
    for (let j = 0; j < s.off.length; j++) s.off[j] = (s.dy[j] * width + s.dx[j]) * 4;
    list.push(s);
  }
  return list[k];
}

/**
 * One particle: a sprite (a small lit sphere by default) times its colour (r/g/b 0..1), blended over what is already
 * drawn with the given alpha. x, y and radius in device pixels.
 */
export function dot(img: ImageData, x: number, y: number, radius: number, r: number, g: number, b: number, alpha: number, kind: SpriteKind = 'sphere') {
  const w = img.width;
  const R = Math.ceil(radius + 0.5);
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < R || iy < R || ix >= w - R || iy >= img.height - R || alpha <= 0.004) return;
  const s = spriteFor(radius, w, kind);
  const data = img.data;
  const o = (iy * w + ix) * 4;
  for (let k = 0; k < s.off.length; k++) {
    const q = o + s.off[k];
    const a = s.a[k] * alpha;
    const sh = s.shade[k];
    data[q] += (r * sh - data[q]) * a;
    data[q + 1] += (g * sh - data[q + 1]) * a;
    data[q + 2] += (b * sh - data[q + 2]) * a;
  }
}

// ---------------------------------------------------------------------------
// noise grid: the shader's per-particle noise sampled from a coarse grid (like glsl_folds,
// which the wall also bakes into a texture), so a phone can move ten thousand particles
// ---------------------------------------------------------------------------

export class NoiseGrid {
  readonly v: Float32Array;
  private x0 = 0;
  private y0 = 0;
  private inv = 1;
  constructor(
    readonly cols: number,
    readonly rows: number,
  ) {
    this.v = new Float32Array(cols * rows);
  }

  /** Bake snoise(x, y, z) for x = x0 + i·step, y = y0 + j·step (noise-space coordinates). */
  fill(x0: number, y0: number, step: number, z: number) {
    this.x0 = x0;
    this.y0 = y0;
    this.inv = 1 / step;
    const { cols, rows, v } = this;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) v[j * cols + i] = snoise(x0 + i * step, y0 + j * step, z);
  }

  /** Bilinear snoise at noise-space (x, y), clamped to the baked area. */
  at(x: number, y: number) {
    const { cols, rows, v } = this;
    const fx = Math.min(Math.max((x - this.x0) * this.inv, 0), cols - 1.001);
    const fy = Math.min(Math.max((y - this.y0) * this.inv, 0), rows - 1.001);
    const i = fx | 0;
    const j = fy | 0;
    const tx = fx - i;
    const ty = fy - j;
    const o = j * cols + i;
    const top = v[o] + (v[o + 1] - v[o]) * tx;
    const bot = v[o + cols] + (v[o + cols + 1] - v[o + cols]) * tx;
    return top + (bot - top) * ty;
  }
}
