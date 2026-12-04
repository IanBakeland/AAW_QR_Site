import { animate, motion, useReducedMotion } from 'motion/react';
import { memo, useEffect, useState } from 'react';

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
  HALL_1,
  HALL_2,
  type Point2D,
  SEMINAR,
  SORTED_BOOTHS,
  STAND_H,
  type StandRouteInfo,
  standRouteInfo,
  TOUCH_WALL,
  YOU,
} from '@/data/venue';
import { colors, fontFamily, mapColors } from '@/theme';

const S = 13; // px per plan unit
const COS = Math.cos(Math.PI / 6);

type Props = {
  stand: number;
  mode: '3d' | '2d';
  width: number;
  height: number;
  lang: Lang;
  /** Precomputed route info from standRouteInfo(stand) to avoid redundant calculation. */
  routeInfo?: StandRouteInfo;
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
 * Isometric (3D) and top-down (2D) SVG renderer for the illustrative A@W two-hall venue plan:
 * flat black & white, no outlines, white 3D stand blocks and the target stand in accent blue.
 */
export const IsoMap = memo(function IsoMap({ stand, mode, width, height, lang, routeInfo }: Props) {
  const t = UI_COPY[lang];
  const reduced = useReducedMotion();
  const dotColors = useWallDotColors();
  // extrusion height of the target stand: starts like the others, rises when it turns blue
  const [lift, setLift] = useState(reduced ? TARGET_H : STAND_H);
  useEffect(() => {
    if (reduced) return;
    const controls = animate(STAND_H, TARGET_H, {
      type: 'spring',
      stiffness: 170,
      damping: 16,
      delay: TARGET_AT,
      onUpdate: setLift,
    });
    return () => controls.stop();
  }, [stand, reduced]);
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

  // Frame the active route (You are here → Stand) with breathing room for labels and right-side controls
  const focus: Point2D[] = [...path.map((q) => p(...q)), [tx, ty - 34], [yx, yy - 40], [yx, yy + 40]];
  const xs = focus.map((c) => c[0]);
  const ys = focus.map((c) => c[1]);
  const minX = Math.min(...xs) - 70;
  const maxX = Math.max(...xs) + 95;
  const minY = Math.min(...ys) - 48;
  const maxY = Math.max(...ys) + 56;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const vw = Math.max(maxX - minX, ((maxY - minY) * width) / Math.max(1, height), 280);
  const vh = (vw * height) / Math.max(1, width);
  // 3x overscan canvas so GPU transform zoom-out (down to 0.55x) and pan reveal the full two-hall plan without clipping
  const vb = [cx - vw * 1.5, cy - vh * 1.5, vw * 3, vh * 3];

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

  const hallLabel = (x: number, y: number, text: string) => {
    const [lx, ly] = p(x, y);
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
      <polygon points={floor(HALL_1)} fill={mapColors.hall} />
      <polygon points={floor(HALL_2)} fill={mapColors.hall} />
      <polygon points={floor(BRIDGE)} fill={mapColors.transit} />
      <polygon points={floor(ENTRANCE)} fill={mapColors.transit} />

      {/* Feature zones from the floor plan (flat, no colour) */}
      {GREEN_ZONES.map((g, i) => (
        <polygon key={`g-${i}`} points={floor(g)} fill={mapColors.feature} />
      ))}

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

      {hallLabel(15.2, 17.2, t.hallMapLabel(1))}
      {hallLabel(22.5, 18.4, 'IN · TRANSIT')}
      {hallLabel(30.5, 17.6, t.hallMapLabel(2))}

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
        const H = isTarget ? lift : STAND_H;
        const grow = { duration: 0.55, ease: EASE, delay: Math.min(order * GROW_STAGGER, GROW_SPREAD) };
        const recolor = { duration: 0.5, ease: EASE, delay: TARGET_AT };
        const face = (points: string, white: string, blue: string) =>
          isTarget ? (
            <motion.polygon points={points} initial={reduced ? false : { fill: white }} animate={{ fill: blue }} transition={recolor} />
          ) : (
            <polygon points={points} fill={white} />
          );
        return (
          <motion.g
            key={index}
            initial={reduced ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={grow}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
          >
            {iso ? (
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
            )}
          </motion.g>
        );
      })}

      {/* The touch wall: a flat plane with a few drifting photo-coloured particles (CSS animated) */}
      <g aria-hidden="true">
        <polygon
          points={pts([
            p(TOUCH_WALL.x, TOUCH_WALL.y),
            p(TOUCH_WALL.x + TOUCH_WALL.w, TOUCH_WALL.y),
            p(TOUCH_WALL.x + TOUCH_WALL.w, TOUCH_WALL.y, iso ? TOUCH_WALL.h : 0.3),
            p(TOUCH_WALL.x, TOUCH_WALL.y, iso ? TOUCH_WALL.h : 0.3),
          ])}
          fill={mapColors.feature}
        />
        {dotColors?.map((fill, i) => {
          const [dx, dy] = iso
            ? p(TOUCH_WALL.x + 0.1 + rnd(i, 83) * (TOUCH_WALL.w - 0.2), TOUCH_WALL.y, 0.15 + rnd(i, 84) * (TOUCH_WALL.h - 0.6))
            : p(TOUCH_WALL.x + 0.1 + rnd(i, 83) * (TOUCH_WALL.w - 0.2), TOUCH_WALL.y - 0.25 + rnd(i, 84) * 0.25);
          return (
            <circle
              key={i}
              className="wall-dot"
              cx={dx}
              cy={dy}
              r={0.7 + rnd(i, 85) * 0.8}
              fill={fill}
              style={{ animationDuration: `${4 + rnd(i, 86) * 4}s`, animationDelay: `-${rnd(i, 87) * 8}s` }}
            />
          );
        })}
      </g>

      {/* You are here marker + callouts */}
      <circle cx={yx} cy={yy} r={9} fill={colors.text} opacity={0.18} />
      <circle cx={yx} cy={yy} r={4.5} fill={colors.text} />
      {/* below the dot, so the touch wall behind it stays visible */}
      {label(yx, yy + 42, t.youAreHere)}
      {label(tx, ty - 4, t.standTag(stand), true)}
    </svg>
  );
});
