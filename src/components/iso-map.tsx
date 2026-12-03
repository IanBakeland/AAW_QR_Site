import { memo } from 'react';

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
  /** Number of route legs to highlight (0–3). */
  progress: number;
  /** Precomputed route info from standRouteInfo(stand) to avoid redundant calculation. */
  routeInfo?: StandRouteInfo;
};

/** Isometric (3D) and top-down (2D) SVG renderer for the illustrative A@W two-hall venue plan. */
export const IsoMap = memo(function IsoMap({ stand, mode, width, height, progress, routeInfo }: Props) {
  const iso = mode === '3d';
  // Isometric 30° projection: maps floor (x, y) onto diamond axes and lifts height `z` straight up.
  const p = (x: number, y: number, z = 0): Point2D =>
    iso ? [(x - y) * COS * S, (x + y) * 0.5 * S - z * S] : [x * S, y * S];
  const pts = (list: Point2D[]) => list.map((q) => q.join(',')).join(' ');
  const floor = (b: Box) => pts([p(b.x, b.y), p(b.x + b.w, b.y), p(b.x + b.w, b.y + b.d), p(b.x, b.y + b.d)]);

  const info = routeInfo ?? standRouteInfo(stand);
  const { targetIndex, legs } = info;
  const route = legs.flat();
  const done = legs.slice(0, progress).flat();
  const tgt = BOOTHS[targetIndex];
  const [tx, ty] = p(tgt.x + tgt.w / 2, tgt.y + tgt.d / 2, iso ? STAND_H : 0);
  const [yx, yy] = p(...YOU);

  // Frame the active route (You are here → Stand) with breathing room for labels and right-side controls
  const focus: Point2D[] = [...route.map((q) => p(...q)), [tx, ty - 34], [yx, yy - 30], [yx, yy + 24]];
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
  const floorCircle = (c: { x: number; y: number; r: number }, stroke: string, fill: string, text?: string) => {
    const [ex, ey] = p(c.x, c.y);
    const rx = iso ? c.r * Math.SQRT2 * COS * S : c.r * S;
    const ry = iso ? c.r * Math.SQRT2 * 0.5 * S : c.r * S;
    return (
      <g key={`${c.x}-${c.y}`}>
        <ellipse cx={ex} cy={ey} rx={rx} ry={ry} fill={fill} stroke={stroke} strokeWidth={1.1} />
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
          fill={accent ? colors.paper : colors.ink}
          stroke={accent ? 'none' : colors.line}
          strokeWidth={0.8}
        />
        <text
          x={x}
          y={y - 12.5}
          fontSize={9.5}
          fontWeight={700}
          fontFamily={fontFamily}
          fill={accent ? colors.ink : colors.text}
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
      aria-label={`Venue floor plan highlighting route to Stand ${stand}`}
      role="img"
      className="block select-none"
    >
      {/* Halls & T-shaped transit gallery */}
      <polygon points={floor(HALL_1)} fill={mapColors.hall} stroke={mapColors.hallEdge} strokeWidth={1.2} />
      <polygon points={floor(HALL_2)} fill={mapColors.hall} stroke={mapColors.hallEdge} strokeWidth={1.2} />
      <polygon points={floor(BRIDGE)} fill={mapColors.transit} stroke={mapColors.hallEdge} strokeWidth={1} />
      <polygon points={floor(ENTRANCE)} fill={mapColors.transit} stroke={mapColors.hallEdge} strokeWidth={1} />

      {/* Green feature zones from the floor plan */}
      {GREEN_ZONES.map((g, i) => (
        <polygon key={`g-${i}`} points={floor(g)} fill={mapColors.green} stroke={mapColors.greenEdge} strokeWidth={0.9} />
      ))}

      {/* Circular bars & seminar room */}
      {floorCircle(BAR_LEFT, mapColors.boothTop, mapColors.transit, 'BAR')}
      {floorCircle(BAR_RIGHT, mapColors.boothTop, mapColors.transit, 'BAR')}
      {floorCircle(SEMINAR, mapColors.greenEdge, mapColors.seminar, 'SEMINAR')}

      {/* Striped transit walkway */}
      {CARPET_TICKS.map(([a, b], i) => {
        const [x1, y1] = p(...a);
        const [x2, y2] = p(...b);
        return <line key={`t-${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={mapColors.carpet} strokeWidth={1} />;
      })}

      {hallLabel(15.2, 17.2, 'HALL [1]')}
      {hallLabel(22.5, 18.4, 'IN · TRANSIT')}
      {hallLabel(30.5, 17.6, 'HALL [2]')}

      {/* Route dashed line & active progress */}
      <polyline
        points={pts(route.map((q) => p(...q)))}
        fill="none"
        stroke={colors.faint}
        strokeWidth={2}
        strokeDasharray="5 4"
      />
      {progress > 0 ? (
        <polyline
          points={pts(done.map((q) => p(...q)))}
          fill="none"
          stroke={colors.text}
          strokeWidth={2.8}
          strokeDasharray="6 4"
        />
      ) : null}

      {/* Extruded 3D / 2D booth blocks in pre-sorted painter's order */}
      {SORTED_BOOTHS.map(({ booth: b, index }) => {
        const isTarget = index === targetIndex;
        const [top, left, right] = isTarget
          ? [colors.accent, mapColors.targetLeft, mapColors.targetRight]
          : [mapColors.boothTop, mapColors.boothLeft, mapColors.boothRight];
        if (!iso) {
          return <polygon key={index} points={floor(b)} fill={top} stroke={mapColors.hall} strokeWidth={0.6} />;
        }
        // Only the 3 front-facing polygons (left, right, top) are drawn; back faces are always occluded.
        return (
          <g key={index}>
            <polygon
              points={pts([
                p(b.x, b.y + b.d),
                p(b.x + b.w, b.y + b.d),
                p(b.x + b.w, b.y + b.d, STAND_H),
                p(b.x, b.y + b.d, STAND_H),
              ])}
              fill={left}
            />
            <polygon
              points={pts([
                p(b.x + b.w, b.y),
                p(b.x + b.w, b.y + b.d),
                p(b.x + b.w, b.y + b.d, STAND_H),
                p(b.x + b.w, b.y, STAND_H),
              ])}
              fill={right}
            />
            <polygon
              points={pts([
                p(b.x, b.y, STAND_H),
                p(b.x + b.w, b.y, STAND_H),
                p(b.x + b.w, b.y + b.d, STAND_H),
                p(b.x, b.y + b.d, STAND_H),
              ])}
              fill={top}
            />
          </g>
        );
      })}

      {/* You are here marker + callouts */}
      <circle cx={yx} cy={yy} r={9} fill={colors.text} opacity={0.18} />
      <circle cx={yx} cy={yy} r={4.5} fill={colors.text} />
      {label(yx, yy, 'You are here · transit hall')}
      {label(tx, ty - 4, `Stand ${stand}`, true)}
    </svg>
  );
});
