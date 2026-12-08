import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createContext, type CSSProperties, useContext, useEffect, useRef, useState } from 'react';

import { type Lang, UI_COPY } from '@/data';
import { here } from '@/state/qr-link';
import { WALL_PLACES, type WallStatus } from '@/state/wall-link';
import { colors, type } from '@/theme';

import { portalPoint, WallIntro } from './wall-intro';

/**
 * Everything that tells a visitor their phone is linked to the touch wall, in one visual language:
 * - WallDemo       phone → particles → the wall (wall-intro.tsx) with three step words; welcome + WallInfo
 * - WallGlyph      the wall as a small 8 : 5 card (brandbook 06 · Cards); the visitor's pick sits in
 *                  it where it really is on the wall
 * - WallIndicator  persistent, in the header row: glyph + one word (where, or the state); tap = WallInfo
 * - WallNotice     after a pick: what was picked, sending → what the server answered
 * - WallInfo       the demonstration again, with the visitor's own pick and place, and the status
 * No zone numbers anywhere: visitors see *where* on the wall (left … far right) and *what* (the name
 * the wall shows). Only rendered when the site was opened from the wall's QR code (status !== null).
 * No imports from ui.tsx: BrandHeader there renders WallIndicator.
 */

type WallContext = { status: WallStatus | null; lang: Lang; openInfo: () => void };
export const WallCtx = createContext<WallContext>({ status: null, lang: 'en', openInfo: () => {} });

const placeName = (status: WallStatus, lang: Lang) => UI_COPY[lang].wallPlaces[status.place ?? 2];
const live = (status: WallStatus) => status.phase === 'placed' && (status.walls ?? 0) > 0;

/** One word for the header: only what the last answer said. */
function statusLabel(status: WallStatus, lang: Lang) {
  const t = UI_COPY[lang];
  if (status.walls === 0 && (status.phase === 'ready' || status.phase === 'placed')) return t.wallOffLabel;
  switch (status.phase) {
    case 'sending':
      return t.wallSendingLabel;
    case 'placed':
      return placeName(status, lang);
    case 'waiting':
      return t.wallWaitingLabel;
    case 'offline':
      return t.wallOfflineLabel;
    default:
      return t.wallLabel;
  }
}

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

/**
 * Header status, right of A@W, built as the mirror of the «« on the left: the same 64 × 44 area at the
 * same distance from the edge, the wall glyph on top and a small label under it, so the header
 * balances around the wordmark. Inherits the header's colour (white, or ink over light photos).
 */
export function WallIndicator({ className = '', style }: { className?: string; style?: CSSProperties }) {
  const { status, lang, openInfo } = useContext(WallCtx);
  if (!status) return null;
  const label = statusLabel(status, lang);
  const quiet = status.phase === 'offline' || status.walls === 0;
  return (
    <button
      type="button"
      onClick={openInfo}
      aria-label={UI_COPY[lang].wallStatusAria(statusSentence(status, lang))}
      className={`pointer-events-auto inline-flex h-[44px] min-w-[64px] flex-col items-center justify-center gap-[5px] border-0 bg-transparent p-0 text-inherit transition-opacity duration-150 select-none hover:opacity-85 active:opacity-60 ${className}`}
      style={{ opacity: quiet ? 0.7 : 1, ...style }}
    >
      <WallGlyph status={status} width={26} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={label}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.2 } }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          // as wide as the «« column at most: a long place ("Uiterst rechts") wraps to two lines
          className="max-w-[64px] text-center"
          style={{ ...type.label, fontSize: '9px', lineHeight: '10px', letterSpacing: '0.9px', color: 'inherit' }}
        >
          {label}
        </motion.span>
      </AnimatePresence>
    </button>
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
 * (brandbook 10 · Code frame): what was picked (as the wall writes it), then where it is; the frame
 * turns accent only when a wall has the pick.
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
          <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <span className="truncate" style={{ ...type.label, color: colors.muted }}>
              {status.pick?.label || UI_COPY[lang].wallLabel}
            </span>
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

/**
 * The demonstration with its three step words (brandbook index style: number + word), which light
 * up with the animation. The animation carries the meaning; the words only name the steps.
 */
export function WallDemo({ lang, ids, place, scale = 1 }: { lang: Lang; ids?: string[]; place?: number; scale?: number }) {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const t = UI_COPY[lang];
  return (
    <div className="w-full">
      <WallIntro ids={ids} place={place} onStage={setStage} replayLabel={t.introReplay} />
      <ol aria-hidden="true" className="m-0 mt-[10px] flex list-none justify-between p-0" style={{ gap: 8 * scale }}>
        {t.introSteps.map((word, i) => (
          <li
            key={word}
            className="flex items-baseline gap-[5px] whitespace-nowrap transition-colors duration-300"
            style={{ ...type.label, fontSize: `${11 * scale}px`, color: reduced || i <= stage ? colors.text : colors.faint, textShadow: '0 1px 8px rgba(10,10,12,0.9)' }}
          >
            <span style={{ fontWeight: 300 }}>{String(i + 1).padStart(2, '0')}</span>
            {word}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The explanation on demand (the header indicator): the demonstration with the visitor's own pick. */
export function WallInfo({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { status, lang } = useContext(WallCtx);
  const reduced = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const t = UI_COPY[lang];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && status ? (
        <motion.div key="wall-info" className="absolute inset-0 z-[60]" initial={{ opacity: 1 }} exit={{ opacity: 1 }}>
          <motion.button
            type="button"
            aria-label={t.infoClose}
            tabIndex={-1}
            onClick={onClose}
            className="absolute inset-0 border-0 p-0"
            style={{ backgroundColor: colors.scrim }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
          />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="wall-info-title"
            className="absolute inset-x-0 bottom-0 flex flex-col border-t border-solid bg-bg px-7 pt-6"
            style={{ borderColor: colors.line, paddingBottom: 'calc(var(--safe-bottom) + 20px)' }}
            initial={{ y: reduced ? 0 : '100%', opacity: reduced ? 0 : 1 }}
            animate={{ y: 0, opacity: 1, transition: { duration: reduced ? 0.15 : 0.3, ease: [0.32, 0.72, 0, 1] } }}
            exit={{ y: reduced ? 0 : '100%', opacity: reduced ? 0 : 1, transition: { duration: 0.22, ease: 'easeIn' } }}
          >
            <span style={{ ...type.label, color: colors.muted }}>{t.welcomeLabel}</span>
            <div className="mx-auto mt-3 w-full max-w-[320px]">
              <WallDemo lang={lang} ids={status.pick?.ids} place={status.phase === 'placed' ? status.place : undefined} />
            </div>
            <h2 id="wall-info-title" className="m-0 mt-5" style={{ ...type.display, fontSize: '26px', lineHeight: '30px', color: colors.text }}>
              {t.welcomeTitle}
            </h2>
            <p className="m-0 mt-2" style={{ ...type.body, color: colors.textSoft }}>
              {t.welcomeBody}
            </p>
            <div className="mt-4 flex items-center gap-3 border-t border-solid pt-4" style={{ borderColor: colors.line, color: colors.text }}>
              <WallGlyph status={status} width={24} />
              <span className="min-w-0" style={{ ...type.bodyStrong, fontSize: '14px', lineHeight: '18px' }}>
                {status.pick?.label && status.phase !== 'ready' ? <span className="block truncate" style={{ ...type.label, color: colors.muted }}>{status.pick.label}</span> : null}
                {statusSentence(status, lang)}
              </span>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="mt-5 flex h-[52px] items-center justify-between border-0 bg-paper px-5 transition-colors duration-100 select-none active:bg-accent [&:active>span]:text-paper"
            >
              <span className="text-ink" style={type.cardHeading}>
                {t.infoContinue}
              </span>
              <svg width={28} height={14} viewBox="0 0 30 14" aria-hidden="true" className="shrink-0">
                <path d="M2 1l6 6-6 6M12 1l6 6-6 6M22 1l6 6-6 6" stroke={colors.ink} strokeWidth={2} fill="none" />
              </svg>
            </button>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
