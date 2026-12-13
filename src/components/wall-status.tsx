import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

import { type Lang, UI_COPY } from '@/data';
import { here } from '@/state/qr-link';
import { WALL_PLACES, type WallStatus } from '@/state/wall-link';
import { colors, type } from '@/theme';

/**
 * What tells a visitor their pick reached the touch wall, in one visual language:
 * - WallGlyph      the wall as a small 8 : 5 card (brandbook 06 · Cards); the visitor's pick sits in
 *                  it where it really is on the wall
 * - WallNotice     after a pick: sending → what the server answered (the material's title is already on
 *                  the page, so the notice only says where)
 * No zone numbers anywhere: visitors see *where* on the wall (left … far right). Only rendered when the
 * site was opened from the wall's QR code.
 */

/** How big the portal's far opening looks next to its near one (its depth in perspective). */
const PORTAL_BACK = 0.45;

/**
 * A point on the LED portal's walls, drawn as a tunnel seen straight into its opening. (u, v) is a point
 * of the wall image, which the portal splits like TouchWall's src/portal/model.js: the left half on the
 * left wall from the front (where the visitor stands) to the back, the right half on the right wall from
 * the back to the front. The opening has its centre at (cx, cy) and half size (hw, hh).
 */
function portalPoint(u: number, v: number, cx: number, cy: number, hw: number, hh: number): [number, number] {
  const left = u < 0.5;
  const depth = left ? u * 2 : (1 - u) * 2; // 0 at the front, 1 at the back
  const scale = 1 / (1 + depth * (1 / PORTAL_BACK - 1)); // perspective: how big that depth looks
  return [cx + (left ? -hw : hw) * scale, cy + (1 - 2 * v) * hh * scale];
}

const placeName = (status: WallStatus, lang: Lang) => UI_COPY[lang].wallPlaces[status.place ?? 2];
const live = (status: WallStatus) => status.phase === 'placed' && (status.walls ?? 0) > 0;

/** One sentence: "on the wall" only when the server says a wall is listening, "sent" when it cannot say. */
export function statusSentence(status: WallStatus, lang: Lang) {
  const t = UI_COPY[lang];
  switch (status.phase) {
    case 'sending':
      return t.wallSending;
    case 'placed':
      if (status.walls === 0) return t.wallNoWall;
      return status.walls === undefined ? t.wallSent(placeName(status, lang)) : t.wallLive(placeName(status, lang));
    case 'waiting':
      return t.wallWaiting;
    case 'offline':
      return t.wallOffline;
    default:
      return t.wallIdle;
  }
}

/**
 * The wall as an 8 : 5 card, `width` px wide; the pick is a small card at its real place: accent
 * once a wall has it, white when only sent. Sending: it glides in from below (the phone).
 * At the LED portal (qr-link.ts `here`) the card is the portal without its roof: its two LED walls in
 * perspective and the floor between them; the pick sits on its wall, as in the demonstration (portalPoint()).
 * Colours follow `currentColor`.
 */
export function WallGlyph({ status, width = 20 }: { status: WallStatus; width?: number }) {
  const reduced = useReducedMotion();
  const dim = status.phase === 'offline' || status.walls === 0;
  const [u, v] = WALL_PLACES[status.place ?? 2];
  const portal = here === 'portal';
  // the pick's centre on the card (or on the portal's walls); the pick is 3.2 × 2.6, smaller in the portal
  const [cx, cy] = portal ? portalPoint(u, v, 8, 5, 7.5, 4.5) : [0.5 + u * 15, 0.5 + (1 - v) * 9];
  const [pw, ph] = portal ? [2.2, 2] : [3.2, 2.6];
  const x = cx - pw / 2;
  const y = cy - ph / 2;
  const shown = status.phase === 'placed' && status.walls !== 0;
  return (
    <svg width={width} height={(width * 5) / 8} viewBox="0 0 16 10" aria-hidden="true" className="shrink-0 overflow-visible">
      {portal ? (
        <>
          {/* the portal without its roof: its two LED walls (portalPoint's PORTAL_BACK: 0.45), then the floor */}
          <path
            d="M0.5 0.5L4.625 3L4.625 7L0.5 9.5Z M15.5 0.5L11.375 3L11.375 7L15.5 9.5Z"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinejoin="round"
            strokeDasharray={status.phase === 'waiting' ? '1.5 1.2' : undefined}
            opacity={dim ? 0.45 : 1}
          />
          <path d="M0.5 9.5H15.5 M4.625 7H11.375" stroke="currentColor" strokeWidth={0.8} opacity={dim ? 0.3 : 0.6} />
        </>
      ) : (
        <rect
          x={0.5}
          y={0.5}
          width={15}
          height={9}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
          strokeDasharray={status.phase === 'waiting' ? '1.5 1.2' : undefined}
          opacity={dim ? 0.45 : 1}
        />
      )}
      {status.phase === 'sending' ? (
        <motion.rect
          x={x}
          width={pw}
          height={ph}
          fill="currentColor"
          initial={{ y: 11, opacity: 0 }}
          animate={reduced ? { y, opacity: 0.6 } : { y: [11, y], opacity: [0, 0.8] }}
          transition={reduced ? { duration: 0 } : { duration: 0.7, repeat: Infinity, ease: 'easeOut' }}
        />
      ) : shown ? (
        <motion.rect
          key={status.place}
          x={x}
          y={y}
          width={pw}
          height={ph}
          fill={live(status) ? colors.accent : 'currentColor'}
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: 1, transition: { duration: 0.35 } }}
        />
      ) : null}
    </svg>
  );
}

/** The brand's three chevrons (brandbook 10 · Code), pointing from the phone to the wall. */
function SendChevrons({ status }: { status: WallStatus }) {
  const reduced = useReducedMotion();
  const color = live(status) ? colors.accent : status.phase === 'placed' ? colors.paper : colors.faint;
  return (
    <svg width={30} height={14} viewBox="0 0 30 14" aria-hidden="true" className="shrink-0">
      {[0, 10, 20].map((dx, i) => (
        <motion.path
          key={dx}
          d={`M${dx + 2} 1l6 6-6 6`}
          stroke={color}
          strokeWidth={2.2}
          fill="none"
          animate={
            status.phase === 'sending' && !reduced
              ? { opacity: [0.25, 1, 0.25], transition: { duration: 0.9, repeat: Infinity, delay: i * 0.15 } }
              : { opacity: 1 }
          }
        />
      ))}
    </svg>
  );
}

/**
 * The confirmation after a pick, at the bottom where the thumb is. A black card with a hairline
 * (brandbook 10 · Code frame) that says where the pick is; the frame turns accent only when a wall has it.
 */
export function WallNotice({ notice, lang }: { notice: { id: number; status: WallStatus } | null; lang: Lang }) {
  const reduced = useReducedMotion();
  const status = notice?.status;
  return (
    <AnimatePresence>
      {notice && status ? (
        <motion.div
          key="wall-notice"
          initial={{ opacity: 0, y: reduced ? 0 : 12 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
          exit={{ opacity: 0, y: reduced ? 0 : 8, transition: { duration: 0.24, ease: 'easeIn' } }}
          className="flex w-full max-w-[390px] items-center gap-3 border border-solid bg-bg px-4 py-3 select-none"
          style={{ borderColor: live(status) ? colors.accent : colors.line, transition: 'border-color 300ms', color: colors.text }}
        >
          <WallGlyph status={status} width={30} />
          <div className="flex min-w-0 flex-1 flex-col">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={status.phase + (status.walls ?? '')}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.18 } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                style={{ ...type.bodyStrong, fontSize: '14px', lineHeight: '18px', color: colors.text }}
              >
                {statusSentence(status, lang)}
              </motion.span>
            </AnimatePresence>
          </div>
          <SendChevrons status={status} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
