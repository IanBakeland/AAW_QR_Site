import { animate, motion, useReducedMotion } from 'motion/react';
import { memo, type ReactNode, useEffect, useState } from 'react';

import { loadLibrary, photoColor, rnd } from '@/components/wall-particles';

import { type Lang, UI_COPY } from '@/data';
import {
  BAR_LEFT,
  BAR_RIGHT,
  BOOTHS,
  type Box,
  BRIDGE,
  CARPET_TICKS,
  ENTRANCE,
  GREEN_ZONES,
  HALL_4,
  HALL_5,
  type Point2D,
  SEMINAR,
  SORTED_BOOTHS,
  STAND_H,
  type StandRouteInfo,
  standRouteInfo,
  PORTAL,
  TOUCH_WALL,
  type Wall,
  YOU,
} from '@/data/venue';
import { here } from '@/state/qr-link';
import { colors, fontFamily, mapColors } from '@/theme';

const S = 13; // px per plan unit
const GREEN_H = 0.4; // planter height of the green zones (plan units), well under a stand's
const COS = Math.cos(Math.PI / 6);

type Props = {
  stand: number;
  mode: '3d' | '2d';
  width: number;
  height: number;
  lang: Lang;
  /** Precomputed route info from standRouteInfo(stand) to avoid redundant calculation. */
  routeInfo?: StandRouteInfo;
  /** Screen px along each edge of the stage that other UI covers: the route is framed in what is left. */
  inset?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
};

// stands grow in back to front, then the target turns blue and rises a little
const GROW_STAGGER = 0.004; // s per stand
const GROW_SPREAD = 0.6; // s, last stand starts by then
const TARGET_AT = 0.85; // s
const EASE = [0.22, 1, 0.36, 1] as const;
const TARGET_H = STAND_H * 1.9; // the target stand rises above the others: a cue that does not rely on colour
const WALL_DOTS = 90; // subtle particles on the touch wall, coloured by real product photos

/** Colours for the wall dots, sampled from the photo library (lazy chunk shared with the particle fields). */
function useWallDotColors() {
  const [dotColors, setDotColors] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadLibrary().then((lib) => {
      if (!alive || !lib.vivid.length) return;
      const c = new Float32Array(3);
      const out = Array.from({ length: WALL_DOTS }, (_, i) => {
        photoColor(lib, lib.vivid[Math.floor(rnd(i, 80) * lib.vivid.length)], rnd(i, 81), rnd(i, 82), c);
        const v = (k: number) => Math.round(Math.min(1, c[k]) * 255);
        return `rgb(${v(0)},${v(1)},${v(2)})`;
      });
      setDotColors(out);
    });
    return () => {
      alive = false;
    };
  }, []);
  return dotColors;
}

/**
 * The target stand's rise: its own small component, so the spring re-renders three polygons per frame
 * instead of the whole map (hundreds of stands, walls and dots).
 */
function Rising({ stand, reduced, draw }: { stand: number; reduced: boolean | null; draw: (h: number) => ReactNode }) {
  const [h, setH] = useState(reduced ? TARGET_H : STAND_H);
  useEffect(() => {
    if (reduced) return;
    const controls = animate(STAND_H, TARGET_H, {
      type: 'spring',
      stiffness: 170,
      damping: 16,
      delay: TARGET_AT,
      onUpdate: setH,
    });
    return () => controls.stop();
  }, [stand, reduced]);
  return draw(h);
}

/**
 * Isometric (3D) and top-down (2D) SVG renderer for the illustrative A@W two-hall venue plan:
 * flat black & white, no outlines, white 3D stand blocks and the target stand in accent blue.
 */
export const IsoMap = memo(function IsoMap({ stand, mode, width, height, lang, routeInfo, inset }: Props) {
  const t = UI_COPY[lang];
  const reduced = useReducedMotion();
  const dotColors = useWallDotColors();
  const iso = mode === '3d';
  // Isometric 30° projection: maps floor (x, y) onto diamond axes and lifts height `z` straight up.
  const p = (x: number, y: number, z = 0): Point2D =>
    iso ? [(x - y) * COS * S, (x + y) * 0.5 * S - z * S] : [x * S, y * S];
  const pts = (list: Point2D[]) => list.map((q) => q.join(',')).join(' ');
  const floor = (b: Box) => pts([p(b.x, b.y), p(b.x + b.w, b.y), p(b.x + b.w, b.y + b.d), p(b.x, b.y + b.d)]);

  const info = routeInfo ?? standRouteInfo(stand);
  const { targetIndex, path } = info;
  const tgt = BOOTHS[targetIndex];
  const [tx, ty] = p(tgt.x + tgt.w / 2, tgt.y + tgt.d / 2, iso ? TARGET_H : 0);
  const [yx, yy] = p(...YOU);
  // the You are here tag: left of the dot at the touch wall (over the bridge), right of it at the portal
  // (the portal itself is on its left, the bridge on its right)
  const youSide = here === 'portal' ? 1 : -1;

  // Frame the active route (You are here → Stand) and both tags: the stand's above it, You are here left of the dot
  const standTagW = t.standTag(stand).length * 5.5 + 14;
  const youTagW = t.youAreHere.length * 5.5 + 14;
  const focus: Point2D[] = [
    ...path.map((q) => p(...q)),
    [tx - standTagW / 2, ty - 28],
    [tx + standTagW / 2, ty - 28],
    [yx + youSide * (14 + youTagW), yy],
    [yx, yy - 40],
    [yx, yy + 40],
  ];
  const xs = focus.map((c) => c[0]);
  const ys = focus.map((c) => c[1]);
  const minX = Math.min(...xs) - 16;
  const maxX = Math.max(...xs) + 16;
  const minY = Math.min(...ys) - 16;
  const maxY = Math.max(...ys) + 24;
  // Fit that box into the part of the stage the page leaves free (inset, screen px), centred there; at most
  // `width / 280` px per unit so a short route does not zoom in too far
  const free = { top: 0, right: 0, bottom: 0, left: 0, ...inset };
  const fw = Math.max(width / 3, width - free.left - free.right);
  const fh = Math.max(height / 3, height - free.top - free.bottom);
  const k = Math.min(fw / (maxX - minX), fh / (maxY - minY), width / 280);
  const vw = width / k;
  const vh = height / k;
  const x0 = (minX + maxX) / 2 - (free.left + fw / 2) / k;
  const y0 = (minY + maxY) / 2 - (free.top + fh / 2) / k;
  // 3x overscan canvas so GPU transform zoom-out (down to 0.55x) and pan reveal the full two-hall plan without clipping
  const vb = [x0 - vw, y0 - vh, vw * 3, vh * 3];

  // A circle on the floor projects into an isometric ellipse whose semi-axes stretch by √2.
  const floorCircle = (c: { x: number; y: number; r: number }, fill: string, text?: string) => {
    const [ex, ey] = p(c.x, c.y);
    const rx = iso ? c.r * Math.SQRT2 * COS * S : c.r * S;
    const ry = iso ? c.r * Math.SQRT2 * 0.5 * S : c.r * S;
    return (
      <g key={`${c.x}-${c.y}`}>
        <ellipse cx={ex} cy={ey} rx={rx} ry={ry} fill={fill} />
        {text ? (
          <text
            x={ex}
            y={ey + 2.5}
            fontSize={7.5}
            fontWeight={700}
            letterSpacing={0.5}
            fontFamily={fontFamily}
            fill={colors.muted}
            textAnchor="middle"
          >
            {text}
          </text>
        ) : null}
      </g>
    );
  };

  const label = (x: number, y: number, text: string, accent?: boolean) => {
    const w = text.length * 5.5 + 14;
    return (
      <g>
        <rect
          x={x - w / 2}
          y={y - 24}
          width={w}
          height={17}
          fill={accent ? colors.accent : colors.paper}
        />
        <text
          x={x}
          y={y - 12.5}
          fontSize={9.5}
          fontWeight={700}
          fontFamily={fontFamily}
          fill={accent ? colors.text : colors.ink}
          textAnchor="middle"
        >
          {text}
        </text>
      </g>
    );
  };

  // `z` lifts it (3D only), e.g. over a wall's top edge
  const hallLabel = (x: number, y: number, text: string, z = 0) => {
    const [lx, ly] = p(x, y, z);
    return (
      <text
        x={lx}
        y={ly}
        fontSize={8.5}
        fontWeight={700}
        letterSpacing={0.9}
        fontFamily={fontFamily}
        fill={colors.muted}
        textAnchor="middle"
      >
        {text}
      </text>
    );
  };

  // 2D: a wall becomes a thin strip on its bridge side (the normal left of a → b points at the bridge)
  const wallNormal = (w: Wall): Point2D => {
    const dx = w.b[0] - w.a[0];
    const dy = w.b[1] - w.a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  };
  // a spot on the wall: `u` along it (0..1), `v` up it in 3D or across the strip in 2D (0..1)
  const wallSpot = (w: Wall, u: number, v: number): Point2D => {
    const x = w.a[0] + (w.b[0] - w.a[0]) * u;
    const y = w.a[1] + (w.b[1] - w.a[1]) * u;
    if (iso) return p(x, y, 0.15 + v * (w.h - 0.6));
    const [nx, ny] = wallNormal(w);
    return p(x + nx * 0.3 * v, y + ny * 0.3 * v);
  };
  const wallPoints = (w: Wall) => {
    if (iso) return pts([p(...w.a), p(...w.b), p(...w.b, w.h), p(...w.a, w.h)]);
    const [nx, ny] = wallNormal(w);
    return pts([p(...w.a), p(...w.b), p(w.b[0] + nx * 0.3, w.b[1] + ny * 0.3), p(w.a[0] + nx * 0.3, w.a[1] + ny * 0.3)]);
  };

  // drifting photo-coloured particles on a wall (CSS `wall-dot`); `salt` keeps each wall's pattern its own
  const wallDots = (w: Wall, count: number, salt: number) =>
    dotColors?.slice(0, count).map((fill, i) => {
      const [dx, dy] = wallSpot(w, 0.05 + rnd(i, salt) * 0.9, rnd(i, salt + 1));
      return (
        <circle
          key={i}
          className="wall-dot"
          cx={dx}
          cy={dy}
          r={0.7 + rnd(i, salt + 2) * 0.8}
          fill={fill}
          style={{ animationDuration: `${4 + rnd(i, salt + 3) * 4}s`, animationDelay: `-${rnd(i, salt + 4) * 8}s` }}
        />
      );
    });

  // the portal's LED walls, north (-1) and south (1) of its opening
  const portalWall = (side: -1 | 1): Wall => {
    const y = PORTAL.y + side * PORTAL.r;
    return { a: [PORTAL.x0, y], b: [PORTAL.x1, y], h: PORTAL.h };
  };
  // one of the portal's ends: the dark front round the opening and the white light line framing it
  // (3D: up the sides, over the top, across the floor; 2D: across the floor only)
  const portalFront = (x: number) => {
    const { y, r, h, side, top } = PORTAL;
    const R = r + side;
    if (!iso) {
      const t0 = x === PORTAL.x0 ? x : x - 0.12;
      return (
        <g>
          <polygon points={floor({ x: t0, y: y - R, w: 0.12, d: 2 * R })} fill={mapColors.feature} />
          <line x1={p(x, y - r)[0]} y1={p(x, y - r)[1]} x2={p(x, y + r)[0]} y2={p(x, y + r)[1]} stroke={colors.text} strokeWidth={1} />
        </g>
      );
    }
    const ring = (q: Point2D[]) => `M${q.map((c) => c.join(',')).join('L')}Z`;
    const opening = [p(x, y - r), p(x, y - r, h), p(x, y + r, h), p(x, y + r)];
    return (
      <g>
        <path
          d={ring([p(x, y - R), p(x, y - R, h + top), p(x, y + R, h + top), p(x, y + R)]) + ring(opening)}
          fillRule="evenodd"
          fill={mapColors.feature}
        />
        <polygon points={pts(opening)} fill="none" stroke={colors.text} strokeWidth={1} />
      </g>
    );
  };

  return (
    <svg
      width={width * 3}
      height={height * 3}
      viewBox={vb.join(' ')}
      aria-label={t.mapAria(stand)}
      role="img"
      className="block select-none"
    >
      {/* Halls & T-shaped transit gallery */}
      <polygon points={floor(HALL_4)} fill={mapColors.hall} />
      <polygon points={floor(HALL_5)} fill={mapColors.hall} />
      <polygon points={floor(BRIDGE)} fill={mapColors.transit} />
      <polygon points={floor(ENTRANCE)} fill={mapColors.transit} />

      {/* Feature zones from the floor plan (flat, no colour) */}
      {GREEN_ZONES.map((g, i) =>
        // 3D: a low planter (front faces shaded like the stands); 2D: a green tile
        iso ? (
          <g key={`g-${i}`}>
            <polygon
              points={pts([p(g.x, g.y + g.d), p(g.x + g.w, g.y + g.d), p(g.x + g.w, g.y + g.d, GREEN_H), p(g.x, g.y + g.d, GREEN_H)])}
              fill={mapColors.greenLeft}
            />
            <polygon
              points={pts([p(g.x + g.w, g.y), p(g.x + g.w, g.y + g.d), p(g.x + g.w, g.y + g.d, GREEN_H), p(g.x + g.w, g.y, GREEN_H)])}
              fill={mapColors.greenRight}
            />
            <polygon
              points={pts([p(g.x, g.y, GREEN_H), p(g.x + g.w, g.y, GREEN_H), p(g.x + g.w, g.y + g.d, GREEN_H), p(g.x, g.y + g.d, GREEN_H)])}
              fill={mapColors.greenTop}
            />
          </g>
        ) : (
          <polygon key={`g-${i}`} points={floor(g)} fill={mapColors.greenTop} />
        ),
      )}

      {/* Circular bars & seminar room */}
      {floorCircle(BAR_LEFT, mapColors.transit, 'BAR')}
      {floorCircle(BAR_RIGHT, mapColors.transit, 'BAR')}
      {floorCircle(SEMINAR, mapColors.feature, 'SEMINAR')}

      {/* Striped transit walkway */}
      {CARPET_TICKS.map(([a, b], i) => {
        const [x1, y1] = p(...a);
        const [x2, y2] = p(...b);
        return <line key={`t-${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={mapColors.carpet} strokeWidth={1} />;
      })}

      {hallLabel(15.2, 17.2, t.hallMapLabel(4))}
      {hallLabel(22.5, 18.4, 'IN · TRANSIT')}
      {hallLabel(30.5, 17.6, t.hallMapLabel(5))}

      {/* Walking route dashed line */}
      <polyline
        points={pts(path.map((q) => p(...q)))}
        fill="none"
        stroke={colors.text}
        strokeWidth={2.5}
        strokeDasharray="6 4"
      />

      {/* White 3D / 2D stand blocks in pre-sorted painter's order; they grow in, the target turns blue */}
      {SORTED_BOOTHS.map(({ booth: b, index }, order) => {
        const isTarget = index === targetIndex;
        const grow = { duration: 0.55, ease: EASE, delay: Math.min(order * GROW_STAGGER, GROW_SPREAD) };
        const recolor = { duration: 0.5, ease: EASE, delay: TARGET_AT };
        const face = (points: string, white: string, blue: string) =>
          isTarget ? (
            <motion.polygon points={points} initial={reduced ? false : { fill: white }} animate={{ fill: blue }} transition={recolor} />
          ) : (
            <polygon points={points} fill={white} />
          );
        const body = (H: number) =>
          iso ? (
              <>
                {/* Only the 3 front-facing polygons (left, right, top) are drawn; back faces are always occluded. */}
                {face(
                  pts([p(b.x, b.y + b.d), p(b.x + b.w, b.y + b.d), p(b.x + b.w, b.y + b.d, H), p(b.x, b.y + b.d, H)]),
                  mapColors.boothLeft,
                  mapColors.targetLeft,
                )}
                {face(
                  pts([p(b.x + b.w, b.y), p(b.x + b.w, b.y + b.d), p(b.x + b.w, b.y + b.d, H), p(b.x + b.w, b.y, H)]),
                  mapColors.boothRight,
                  mapColors.targetRight,
                )}
                {face(
                  pts([p(b.x, b.y, H), p(b.x + b.w, b.y, H), p(b.x + b.w, b.y + b.d, H), p(b.x, b.y + b.d, H)]),
                  mapColors.boothTop,
                  colors.accent,
                )}
              </>
            ) : (
              // 2D: white tiles; the hall-coloured hairline is the gap between neighbours, not an outline
              <g stroke={mapColors.hall} strokeWidth={0.6}>
                {face(floor(b), mapColors.boothTop, colors.accent)}
              </g>
            );
        return (
          <motion.g
            key={index}
            initial={reduced ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={grow}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
          >
            {isTarget ? <Rising stand={stand} reduced={reduced} draw={body} /> : body(STAND_H)}
          </motion.g>
        );
      })}

      {/* The portal, back to front: far front, LED walls, roof (3D), near front. In 3D you see the north
          LED wall's dots through the near opening, the south wall from outside; in 2D both walls carry dots. */}
      <g aria-hidden="true">
        {portalFront(PORTAL.x0)}
        <polygon points={wallPoints(portalWall(-1))} fill={mapColors.feature} />
        {wallDots(portalWall(-1), 30, 90)}
        <polygon points={wallPoints(portalWall(1))} fill={iso ? mapColors.transit : mapColors.feature} />
        {iso ? null : wallDots(portalWall(1), 30, 95)}
        {iso ? (
          <polygon
            points={pts([
              p(PORTAL.x0, PORTAL.y - PORTAL.r, PORTAL.h),
              p(PORTAL.x1, PORTAL.y - PORTAL.r, PORTAL.h),
              p(PORTAL.x1, PORTAL.y + PORTAL.r, PORTAL.h),
              p(PORTAL.x0, PORTAL.y + PORTAL.r, PORTAL.h),
            ])}
            fill={mapColors.transit}
          />
        ) : null}
        {portalFront(PORTAL.x1)}
      </g>

      {/* The touch wall: a standing plane across the bridge end (3D); in 2D a strip on the bridge side */}
      <g aria-hidden="true">
        <polygon points={wallPoints(TOUCH_WALL)} fill={mapColors.feature} />
        {wallDots(TOUCH_WALL, Infinity, 83)}
      </g>

      {/* You are here marker + callouts */}
      <circle cx={yx} cy={yy} r={9} fill={colors.text} opacity={0.18} />
      <circle cx={yx} cy={yy} r={4.5} fill={colors.text} />
      {/* the wall's name in the hall-label style: over its top edge (3D); in 2D over the empty floor just
          north of the bridge's end, since Hall 5's stands sit right above the wall itself */}
      {iso
        ? hallLabel(TOUCH_WALL.a[0], TOUCH_WALL.a[1], t.touchWallMap, TOUCH_WALL.h + 0.4)
        : hallLabel(TOUCH_WALL.a[0] - 2.5, BRIDGE.y - 0.35, t.touchWallMap)}
      {/* beside the dot over the empty bridge (youSide): at the wall Hall 5's stands (and their labels) sit
          to its right; a little low, so the route leaving along the bridge stays visible above it */}
      {label(yx + youSide * (14 + youTagW / 2), yy + (iso ? 24 : 34), t.youAreHere)}
      {label(tx, ty - 4, t.standTag(stand), true)}
    </svg>
  );
});
