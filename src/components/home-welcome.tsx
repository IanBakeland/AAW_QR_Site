import { motion, useReducedMotion } from 'motion/react';

import { ForwardChevrons } from '@/components/ui';
import { WallDemo } from '@/components/wall-status';
import { UI_COPY } from '@/data';
import { colors, type } from '@/theme';

const COPY = UI_COPY.en; // Home is English only, like the Figma frame

/**
 * When the welcome shows: once per tab (sessionStorage, like the wall link's ids), and again after
 * WELCOME_AGAIN_MS without it. A scan from the camera opens a new tab, so every new visitor sees it;
 * a returning visitor in the same tab is not interrupted; a phone handed on later explains itself
 * again. The header's wall indicator opens the same explanation any time (WallInfo), and it opens
 * by itself on the visitor's first material (firstPick): the moment the link means something.
 */
const WELCOME_KEY = 'aw_welcomed';
const FIRST_PICK_KEY = 'aw_first_pick';
const WELCOME_AGAIN_MS = 20 * 60_000; // longer than a visit at the wall, shorter than a shared phone's idle time

export function shouldWelcome() {
  try {
    return Date.now() - Number(sessionStorage.getItem(WELCOME_KEY) ?? 0) > WELCOME_AGAIN_MS;
  } catch {
    return true;
  }
}

function markWelcomed() {
  try {
    sessionStorage.setItem(WELCOME_KEY, String(Date.now()));
    sessionStorage.removeItem(FIRST_PICK_KEY); // a new visitor: explain their first material too
  } catch {
    // private mode without storage: it shows again on the next load, nothing breaks
  }
}

/** True once per visitor (same reset as the welcome); without storage it never interrupts. */
export function firstPick() {
  try {
    if (sessionStorage.getItem(FIRST_PICK_KEY)) return false;
    sessionStorage.setItem(FIRST_PICK_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

/**
 * The first step after scanning the wall's QR code, one screen: the phone → wall demonstration
 * (WallDemo: a pick on the phone flies to the wall as particles, in a few seconds, once), what the
 * site is linked to (label), a title and one line, over the live particle cloud, and one white
 * button that is there from the start (skip = start). That tap is also the one Safari needs before it may ask for
 * the motion sensor (tilt.ts), so iPhone visitors get the tilt without a dialog later on a tag.
 * Sizes follow Home's frame scale `k`; `top` is in px. No autofocus: on a phone that only draws a
 * focus ring; the button is the first focusable element anyway (the web underneath is inert).
 */
export function HomeWelcome({ k, top, onStart }: { k: number; top: number; onStart: () => void }) {
  const reduced = useReducedMotion();
  const fs = (px: number) => `${(px * k).toFixed(2)}px`;
  // legible over bright particles (the same soft shadow as BrandHeader)
  const shadow = '0 1px 10px rgba(10,10,12,0.85)';

  return (
    <motion.section
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      aria-describedby="welcome-body"
      initial={{ opacity: 0, y: reduced ? 0 : 14 }}
      animate={{ opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.6, delay: reduced ? 0 : 0.25, ease: [0.32, 0.72, 0, 1] } }}
      exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.3 } }}
      className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center text-center"
      style={{ top, width: 330 * k }}
    >
      <div style={{ width: 300 * k, marginBottom: 26 * k }}>
        <WallDemo lang="en" scale={Math.max(k, 0.85)} />
      </div>
      <p className="m-0" style={{ ...type.label, color: colors.muted, fontSize: fs(12), lineHeight: fs(15) }}>
        {COPY.welcomeLabel}
      </p>
      <h2
        id="welcome-title"
        className="m-0"
        style={{ ...type.display, color: colors.text, textShadow: shadow, textWrap: 'balance', marginTop: 10 * k, fontSize: fs(34), lineHeight: fs(37) }}
      >
        {COPY.welcomeTitle}
      </h2>
      <p
        id="welcome-body"
        className="m-0"
        style={{ ...type.homeIntro, fontWeight: 400, color: colors.textSoft, textShadow: shadow, marginTop: 12 * k, fontSize: fs(16), lineHeight: fs(22) }}
      >
        {COPY.welcomeBody}
      </p>
      <button
        type="button"
        onClick={() => {
          markWelcomed();
          onStart();
        }}
        className="flex items-center justify-center border-0 bg-paper transition-colors duration-75 select-none active:bg-accent [&:active>span]:text-paper"
        style={{ marginTop: 28 * k, height: Math.max(52 * k, 44), gap: 18 * k, paddingInline: 22 * k }}
      >
        <span className="text-ink" style={{ ...type.cardHeading, fontSize: fs(16), lineHeight: fs(18) }}>
          {COPY.welcomeStart}
        </span>
        <span className="text-ink">
          <ForwardChevrons color="currentColor" width={28 * k} />
        </span>
      </button>
    </motion.section>
  );
}
