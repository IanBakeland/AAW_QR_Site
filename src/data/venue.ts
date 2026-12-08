/**
 * Illustrative venue floor plan modeled after the two-hall A@W layout:
 * - Left (Hall 4): perimeter ring, four inner islands, central vertical island, bar & green feature zones
 * - Middle: T-shaped transit bridge & main entrance ("IN")
 * - The A@W touch wall stands at the Hall 5 end of the bridge, the portal at the Hall 4 end
 *   (the two marks on the organiser's floor plan)
 * - Right (Hall 5): north/south perimeter rows, four plaza clusters around a round BAR, and SEMINAR ROOM
 *
 * Stand numbers from the Frankfurt export (1–176) are deterministically mapped onto booth blocks
 * (1–105 in Hall 4, 106+ in Hall 5) because the Excel export contains no booth coordinates.
 * Plan units: 1 unit ≈ 3.2 m, x → right (0..44), y → down (0..18.5).
 *
 * When a real floor plan with exact booth coordinates becomes available, only this module needs
 * to be replaced; the SVG renderer in src/components/iso-map.tsx stays unchanged.
 */
import { here } from '@/state/qr-link';

export type Box = { x: number; y: number; w: number; d: number };

export type AisleKind = 'north' | 'south' | 'central' | 'west' | 'east';

export type Booth = Box & {
  hall: 4 | 5;
  zone: string;
  aisle: AisleKind;
};

export type Point2D = [number, number];

export const HALL_4: Box = { x: 0.4, y: 0.8, w: 18.6, d: 15.4 };
export const BRIDGE: Box = { x: 19.0, y: 7.2, w: 7.0, d: 2.6 };
export const ENTRANCE: Box = { x: 21.0, y: 9.8, w: 3.0, d: 7.6 };
export const HALL_5: Box = { x: 26.0, y: 0.4, w: 17.6, d: 16.2 };

export const GREEN_ZONES: Box[] = [
  { x: 12.2, y: 5.4, w: 0.65, d: 2.2 },
  { x: 12.2, y: 9.4, w: 0.65, d: 2.2 },
  { x: 39.4, y: 2.0, w: 2.8, d: 3.6 },
  { x: 39.4, y: 11.4, w: 2.8, d: 3.6 },
];

export const BAR_LEFT = { x: 1.9, y: 8.5, r: 0.9 };
export const BAR_RIGHT = { x: 32.8, y: 8.5, r: 1.25 };
export const SEMINAR = { x: 41.0, y: 8.5, r: 1.85 };

export const STAND_H = 0.95;
/** A standing wall on the floor plan: a plane from `a` to `b`, `h` units high. */
export type Wall = { a: Point2D; b: Point2D; h: number };

/** The A@W touch wall: across the end of the bridge, at the entrance of Hall 5, facing the bridge. */
export const TOUCH_WALL: Wall = { a: [27.6, 7.6], b: [27.6, 9.4], h: 2.2 };
/**
 * The LED portal, simplified from aaw-virtual-demo (a 3 × 2.5 × 3 m tunnel: LED walls inside, a matte black
 * front at each end, a white light line round each opening). It stands in the aisle just in front of the green
 * zones (on their bridge side) at the Hall 4 end, walked through east–west; routes turn north/south just east of it (x 13.9).
 * x0..x1 its depth, y its centre line, r half the opening, side/top how far the fronts reach beyond it.
 * Heights are exaggerated like the touch wall's, so it reads at map scale.
 */
export const PORTAL = { x0: 13.0, x1: 13.6, y: 8.5, r: 0.47, h: 1.5, side: 0.3, top: 0.35 };
/**
 * Where the visitor stands: in front of the installation whose QR code they scanned (qr-link.ts). At
 * the touch wall on the bridge side of it; at the portal on its bridge side, just east of the corner
 * where routes into Hall 4 turn (x 13.9). Without a QR code: the touch wall, as before.
 */
export const YOU: Point2D = here === 'portal' ? [14.6, 8.5] : [26.6, 8.5];

/** Precomputed carpet stripe tick segments along the central transit bridge and entrance stem. */
export const CARPET_TICKS: [Point2D, Point2D][] = (() => {
  const ticks: [Point2D, Point2D][] = [];
  for (let x = 14.2; x <= 25.8; x += 1.0) {
    ticks.push([
      [x, 8.05],
      [x, 8.95],
    ]);
  }
  for (let y = 10.2; y <= 16.8; y += 1.0) {
    ticks.push([
      [22.05, y],
      [22.95, y],
    ]);
  }
  return ticks;
})();

export const BOOTHS: Booth[] = (() => {
  const list: Booth[] = [];
  const add = (hall: 4 | 5, zone: string, aisle: AisleKind, x: number, y: number, w: number, d: number) => {
    list.push({ hall, zone, aisle, x, y, w, d });
  };

  // Hall 4 (Left) — 33 booth blocks
  for (const x of [1.6, 3.6, 5.6, 7.6, 9.6, 11.4, 13.2, 15.0, 16.7]) {
    add(4, 'north perimeter', 'north', x, 1.8, 1.5, 1.8);
  }
  add(4, 'west lounge wing', 'north', 1.4, 4.9, 1.4, 1.8);
  for (const x of [4.3, 6.1, 7.9]) {
    add(4, 'north-west island', 'north', x, 5.4, 1.5, 1.9);
  }
  add(4, 'central island', 'north', 10.4, 5.4, 1.5, 1.8);
  add(4, 'central island', 'central', 10.4, 7.6, 1.5, 1.8);
  add(4, 'central island', 'south', 10.4, 9.8, 1.5, 1.8);
  for (const x of [14.2, 15.9]) {
    add(4, 'north-east island', 'central', x, 5.4, 1.4, 1.9);
    add(4, 'south-east island', 'central', x, 9.7, 1.4, 1.9);
  }
  for (const x of [4.3, 6.1, 7.9]) {
    add(4, 'south-west island', 'south', x, 9.7, 1.5, 1.9);
  }
  add(4, 'west lounge wing', 'south', 1.4, 10.3, 1.4, 1.8);
  for (const x of [1.6, 3.6, 5.6, 7.6, 9.6, 11.4, 13.2, 15.0, 16.7]) {
    add(4, 'south perimeter', 'south', x, 13.4, 1.5, 1.8);
  }

  // Hall 5 (Right) — 22 booth blocks
  for (const x of [28.0, 30.0, 32.0, 34.0, 36.0]) {
    add(5, 'north perimeter', 'north', x, 1.2, 1.6, 1.8);
  }
  for (const x of [28.0, 29.9, 34.1, 36.0]) {
    add(5, 'upper bar plaza', 'north', x, 4.6, 1.6, 1.7);
  }
  add(5, 'west bar plaza', 'west', 28.0, 6.6, 1.5, 1.4);
  add(5, 'west bar plaza', 'west', 28.0, 9.0, 1.5, 1.4);
  add(5, 'east seminar plaza', 'east', 36.1, 6.6, 1.5, 1.4);
  add(5, 'east seminar plaza', 'east', 36.1, 9.0, 1.5, 1.4);
  for (const x of [28.0, 29.9, 34.1, 36.0]) {
    add(5, 'lower bar plaza', 'south', x, 10.7, 1.6, 1.7);
  }
  for (const x of [28.0, 30.0, 32.0, 34.0, 36.0]) {
    add(5, 'south perimeter', 'south', x, 14.0, 1.6, 1.8);
  }

  return list;
})();

const HALL_4_BOOTHS = BOOTHS.filter((b) => b.hall === 4);
const HALL_5_BOOTHS = BOOTHS.filter((b) => b.hall === 5);

/**
 * Booths pre-sorted back-to-front (painter's algorithm) so IsoMap can draw them in one pass.
 * In our isometric projection, larger `x + y` values sit closer to the viewer on screen,
 * so drawing smaller sums first ensures front booths naturally overlap back booths.
 */
export const SORTED_BOOTHS: { booth: Booth; index: number }[] = BOOTHS.map((booth, index) => ({ booth, index })).sort(
  (a, b) =>
    a.booth.x + a.booth.w / 2 + a.booth.y + a.booth.d / 2 - (b.booth.x + b.booth.w / 2 + b.booth.y + b.booth.d / 2),
);

/**
 * Deterministically assigns any stand number to a booth block (1–105 in Hall 4, 106+ in Hall 5).
 * Modulo wrapping guarantees unexpected or out-of-range stand numbers still resolve to a valid booth.
 */
export function boothIndexFor(stand: number): number {
  const safe = Number.isFinite(stand) && stand > 0 ? Math.floor(stand) : 1;
  if (safe <= 105) {
    const slot = Math.floor(((safe - 1) / 105) * HALL_4_BOOTHS.length) % HALL_4_BOOTHS.length;
    return BOOTHS.indexOf(HALL_4_BOOTHS[slot]);
  }
  const span = Math.max(1, safe - 106);
  const slot = Math.floor((span / 72) * HALL_5_BOOTHS.length) % HALL_5_BOOTHS.length;
  return BOOTHS.indexOf(HALL_5_BOOTHS[slot]);
}

export type StandRouteInfo = {
  targetIndex: number;
  hall: 4 | 5;
  /**
   * The first turn, seen from where the visitor stands. At the touch wall (facing east): Hall 4 is behind
   * you, Hall 5's north side on your left. At the portal (facing it, west): Hall 5 and the bridge are
   * behind you, Hall 4's north side on your right.
   */
  direction: 'left' | 'right' | 'back';
  aisleLabel: string;
  zone: string;
  meters: number;
  minutes: number;
  path: Point2D[];
};

/** The first turn of a route (StandRouteInfo.direction); path[2] is where it turns north or south. */
function routeDirection(hall: 4 | 5, path: Point2D[]): 'left' | 'right' | 'back' {
  const north = path[2][1] < 8.5;
  if (here === 'portal') return hall === 5 ? 'back' : north ? 'right' : 'left';
  // every Hall 5 route turns at the west promenade (path[2]); north of the wall is left
  return hall === 4 ? 'back' : north ? 'left' : 'right';
}

// Cache computed routes by stand number so StandFinderPage and IsoMap reuse the same geometry.
const routeCache = new Map<number, StandRouteInfo>();

/**
 * Builds an illustrative orthogonal walking route from the touch wall ("YOU") to a stand,
 * following walkable hall aisles rather than cutting straight through booth islands.
 */
export function standRouteInfo(stand: number): StandRouteInfo {
  const cached = routeCache.get(stand);
  if (cached) return cached;

  const targetIndex = boothIndexFor(stand);
  const b = BOOTHS[targetIndex];
  const cx = b.x + b.w / 2;
  const cy = b.y + b.d / 2;
  let path: Point2D[];
  let aisleLabel = 'central aisle';

  if (b.hall === 4) {
    const entry: Point2D = [13.9, 8.5];
    if (b.aisle === 'central' && b.x > 13.5) {
      const front = cy < 8.5 ? b.y + b.d + 0.25 : b.y - 0.25;
      aisleLabel = 'central bridge aisle';
      path = here === 'portal' ? [YOU, [cx, 8.5], [cx, front]] : [YOU, [19.0, 8.5], [cx, 8.5], [cx, front]];
    } else if (b.aisle === 'central') {
      aisleLabel = 'north aisle';
      path = [YOU, entry, [13.9, 4.5], [9.7, 4.5], [9.7, cy], [b.x - 0.25, cy]];
    } else {
      const ay = b.aisle === 'north' ? 4.5 : 12.5;
      aisleLabel = b.aisle === 'north' ? 'north aisle' : 'south aisle';
      if (b.zone === 'west lounge wing') {
        path = [YOU, entry, [13.9, ay], [3.5, ay], [3.5, cy], [b.x + b.w + 0.25, cy]];
      } else {
        const front = cy < ay ? b.y + b.d + 0.25 : b.y - 0.25;
        path = [YOU, entry, [13.9, ay], [cx, ay], [cx, front]];
      }
    }
  } else {
    const entry: Point2D = [27.1, 8.5];
    if (b.aisle === 'west') {
      aisleLabel = 'west promenade';
      path = [YOU, entry, [27.1, cy], [b.x - 0.25, cy]];
    } else if (b.aisle === 'east') {
      const ay = cy < 8.5 ? 3.8 : 13.2;
      aisleLabel = cy < 8.5 ? 'north aisle' : 'south aisle';
      path = [YOU, entry, [27.1, ay], [38.3, ay], [38.3, cy], [b.x + b.w + 0.25, cy]];
    } else {
      const ay = b.aisle === 'north' ? 3.8 : 13.2;
      aisleLabel = b.aisle === 'north' ? 'north aisle' : 'south aisle';
      const front = cy < ay ? b.y + b.d + 0.25 : b.y - 0.25;
      path = [YOU, entry, [27.1, ay], [cx, ay], [cx, front]];
    }
  }

  // Sum Euclidean length across all route segments, then convert plan units (1 unit ≈ 3.2 m)
  // into a rounded 5 m estimate and ~65 m/min exhibition walking pace, with sensible minimums.
  let units = 0;
  for (let i = 1; i < path.length; i++) {
    units += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  }
  const meters = Math.max(25, Math.round((units * 3.2) / 5) * 5);
  const minutes = Math.max(1, Math.round(meters / 65));

  const info: StandRouteInfo = {
    targetIndex,
    hall: b.hall,
    direction: routeDirection(b.hall, path),
    aisleLabel,
    zone: b.zone,
    meters,
    minutes,
    path,
  };
  routeCache.set(stand, info);
  return info;
}
