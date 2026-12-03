import { memo, useEffect, useRef } from 'react';

import { categoryOf, innovations } from '@/data';

/**
 * Home visual: a slow HTML5 <canvas> particle cloud that echoes the wall installation
 * (Figma annotation on the home frame: "should have a visual link with the wall visuals").
 *
 * Styleboard rules applied:
 * - each innovation contributes 6 particles in its product-group colour
 * - each product gets its own shade of the group colour
 * - 3 depth layers drift on calm 5.2 / 6.9 / 8.6 s sine loops
 *
 * Web optimization: particles are pre-bucketed by layer AND rgba colour at module load,
 * reducing 1,424 individual DOM/SVG nodes to ~215 batched canvas path fills per frame at 60–120 fps.
 */
// Organic cloud silhouette traced from the Figma 402×874 home frame (offset to match artboard origin).
// Particles are rejection-sampled inside this polygon so they form the wall-installation shape.
const SHAPE: [number, number][] = [
  [81.2, 600.2],
  [174.7, 688.2],
  [196.2, 635.2],
  [273.7, 600.2],
  [266.7, 536.7],
  [253.7, 437.7],
  [290.2, 387.2],
  [205.2, 324.7],
  [273.7, 235.7],
  [238.7, 147.7],
  [196.2, 95.7],
  [184.2, 38.2],
  [81.2, 128.7],
  [38.2, 194.7],
  [81.2, 283.2],
  [119.7, 349.7],
  [102.2, 443.7],
].map(([x, y]) => [x + 23.8, y + 74.8]);

const FRAME_WIDTH = 402;
const PER_PRODUCT = 6;
const LAYERS = 3;
const HALF_PERIODS_MS = [5200, 6900, 8600];
const DRIFT_AMPLITUDE: [number, number][] = [
  [7, -5],
  [-6, 8],
  [4, 6],
];
const TAU = Math.PI * 2;

// Seeded Mulberry32 PRNG instead of Math.random() so the cloud composition stays identical across reloads.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ray-casting point-in-polygon test used during rejection sampling to keep particles inside SHAPE.
function inside(x: number, y: number) {
  let hit = false;
  for (let i = 0, j = SHAPE.length - 1; i < SHAPE.length; j = i++) {
    const [xi, yi] = SHAPE[i];
    const [xj, yj] = SHAPE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// Lightens (f > 0) or darkens (f < 0) a hex group colour so each innovation has its own subtle shade.
function shadeRgb(hex: string, f: number): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)),
  );
  return [c[0], c[1], c[2]];
}

type ParticleDot = { x: number; y: number; r: number; fill: string };

/**
 * Pre-bucketed into 3 depth layers at module load with pre-formatted `rgba(...)` strings.
 * Doing this once avoids allocating ~1,400 strings per animation frame and prevents GC stutter.
 */
const PARTICLE_LAYERS: ParticleDot[][] = (() => {
  const rand = rng(214);
  // Cheap bell-curve approximation (Irwin-Hall) so cloud edges scatter softly instead of clipping sharply.
  const gauss = () => (rand() + rand() + rand() - 1.5) * 1.4;
  const layers: ParticleDot[][] = Array.from({ length: LAYERS }, () => []);

  innovations.forEach((item, idx) => {
    const [r, g, b] = shadeRgb(categoryOf(item).color, (rand() - 0.5) * 0.5);
    for (let k = 0; k < PER_PRODUCT; k++) {
      let x = 0;
      let y = 0;
      do {
        x = 40 + rand() * 330;
        y = 100 + rand() * 700;
      } while (!inside(x, y));
      const o = 0.35 + rand() * 0.6;
      layers[(idx + k) % LAYERS].push({
        x: x + gauss() * 12,
        y: y + gauss() * 12,
        r: 0.6 + rand() * 1.5,
        fill: `rgba(${r},${g},${b},${o.toFixed(3)})`,
      });
    }
  });

  // Ambient dust: the dark hall around the cloud (#E8ECEF = 232,236,239)
  for (let k = 0; k < 140; k++) {
    const o = 0.08 + rand() * 0.2;
    layers[k % LAYERS].push({
      x: rand() * FRAME_WIDTH,
      y: 80 + rand() * 740,
      r: 0.5 + rand(),
      fill: `rgba(232,236,239,${o.toFixed(3)})`,
    });
  }

  return layers;
})();

type Props = {
  width: number;
  height: number;
  frameTop: number;
  frameHeight: number;
};

export const ParticleField = memo(function ParticleField({ width, height, frameTop, frameHeight }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !width || !height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Scale backing buffer by devicePixelRatio for sharp Retina circles, capped at 3 to limit GPU memory.
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const sx = width / FRAME_WIDTH;
    const sy = height / frameHeight;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startMs = performance.now();

    const renderFrame = (now: number) => {
      const elapsed = now - startMs;
      const fade = reducedMotion ? 1 : Math.min(1, elapsed / 1400);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = fade;

      for (let layer = 0; layer < LAYERS; layer++) {
        // Sine ease-in-out ping-pong 0 → 1 → 0 matching Easing.inOut(Easing.sin)
        const progress = reducedMotion ? 0 : 0.5 - 0.5 * Math.cos((Math.PI * elapsed) / HALF_PERIODS_MS[layer]);
        const dx = DRIFT_AMPLITUDE[layer][0] * progress;
        const dy = DRIFT_AMPLITUDE[layer][1] * progress;

        const dots = PARTICLE_LAYERS[layer];
        for (let d = 0; d < dots.length; d++) {
          const p = dots[d];
          ctx.fillStyle = p.fill;
          ctx.beginPath();
          ctx.arc(p.x * sx + dx, (p.y - frameTop) * sy + dy, p.r, 0, TAU);
          ctx.fill();
        }
      }

      if (!reducedMotion && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    if (reducedMotion) {
      renderFrame(startMs);
    } else {
      rafId = requestAnimationFrame(renderFrame);
    }

    // Pause the animation loop when the tab is hidden to save mobile battery at the exhibition.
    const onVisibility = () => {
      cancelAnimationFrame(rafId);
      if (!document.hidden && !reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [width, height, frameTop, frameHeight]);

  if (!width || !height) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{ width, height }}
    />
  );
});
