import { motion, useReducedMotion } from 'motion/react';
import { type Dispatch, type SetStateAction, useEffect } from 'react';

import { ForwardChevrons } from '@/components/ui';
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

/** Welcome steps: 0 the cloud, 1 the product forms, 2 it lets go upwards, 3 the text, then the button. */
export type WelcomeStep = 0 | 1 | 2 | 3;
const STEP_AT = [1200, 6200, 7600];
const BUTTON_AFTER = 1.2; // s after the text: the button comes last // ms after the welcome opens, for steps 1, 2 and 3

/**
 * The first step after scanning the wall's QR code, one screen that plays like the wall: the live cloud
 * (HomeField), then most of it gathers into a real product (the wall's cut-out of VERTIKO LIVINGWALL PLUS,
 * `intro` 'form'), lets go into a cloud behind the wordmark, the text comes in the middle and only then
 * the white button at the bottom where the thumb is. A tap anywhere before that skips to the end (with
 * reduced motion it starts there). The button's tap is also the one Safari needs before it may ask for
 * the motion sensor (tilt.ts), so iPhone visitors get the tilt without a dialog later on a tag.
 * Sizes follow Home's frame scale `k`; `top` is in px. No autofocus: on a phone that only draws a
 * focus ring; the button is the first focusable element anyway (the web underneath is inert).
 */
export function HomeWelcome({
  k,
  top,
  step,
  onStep,
  onStart,
}: {
  k: number;
  top: number;
  step: WelcomeStep;
  onStep: Dispatch<SetStateAction<WelcomeStep>>;
  onStart: () => void;
}) {
  const reduced = useReducedMotion();
  const fs = (px: number) => `${(px * k).toFixed(2)}px`;
  // legible over bright particles (the same soft shadow as BrandHeader)
  const shadow = '0 1px 10px rgba(10,10,12,0.85)';

  useEffect(() => {
    if (reduced) {
      onStep(3);
      return;
    }
    const ids = STEP_AT.map((ms, i) => setTimeout(() => onStep((s) => Math.max(s, i + 1) as WelcomeStep), ms));
    return () => ids.forEach(clearTimeout);
  }, [reduced, onStep]);

  const ease = [0.32, 0.72, 0, 1] as const;
  const appear = (on: boolean, delay = 0) => ({
    initial: false as const,
    animate: on ? { opacity: 1, y: 0 } : { opacity: 0, y: reduced ? 0 : 12 },
    transition: { duration: reduced ? 0 : 0.8, delay: on && !reduced ? delay : 0, ease },
  });

  return (
    <motion.section
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      aria-describedby="welcome-body"
      exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.3 } }}
      onClick={() => step < 3 && onStep(3)}
      // the text in the middle of the screen, the button at the bottom above the home indicator
      className="absolute inset-x-0 flex flex-col items-center text-center"
      style={{ top, bottom: `calc(var(--safe-bottom) + ${Math.round(24 * k)}px)` }}
    >
      {/* a soft dark halo instead of a box: the particles stay visible around the text, not through it */}
      <div className="relative my-auto flex flex-col items-center" style={{ width: 330 * k, paddingBlock: 22 * k, paddingInline: 8 * k }}>
        {/* comes with the text: before that it would be a dark hole in the product */}
        <motion.div
          {...appear(step >= 3)}
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'radial-gradient(closest-side, rgba(10,10,12,0.78), rgba(10,10,12,0.5) 60%, transparent)' }}
        />
        <motion.p
          {...appear(step >= 3)}
          className="relative m-0"
          style={{ ...type.label, color: colors.muted, fontSize: fs(12), lineHeight: fs(15) }}
        >
          {COPY.welcomeTitle}
        </motion.p>
        <motion.h2
          {...appear(step >= 3, 0.15)}
          id="welcome-title"
          className="relative m-0"
          style={{ ...type.display, color: colors.text, textShadow: shadow, textWrap: 'balance', marginTop: 14 * k, fontSize: fs(36), lineHeight: fs(38) }}
        >
          {COPY.welcomeJourney}
        </motion.h2>
        <motion.p
          {...appear(step >= 3, 0.3)}
          id="welcome-body"
          className="relative m-0"
          style={{ ...type.homeIntro, fontWeight: 400, color: colors.textSoft, textShadow: shadow, textWrap: 'balance', marginTop: 14 * k, fontSize: fs(16), lineHeight: fs(23), maxWidth: 260 * k }}
        >
          {COPY.welcomeExplore}
        </motion.p>
      </div>

      {/* hidden until the end but still reachable by keyboard; a tap on it before then only skips */}
      <motion.button
        {...appear(step >= 3, BUTTON_AFTER)}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          markWelcomed();
          onStart();
        }}
        className={`flex w-full shrink-0 items-center justify-between border-0 bg-paper transition-[background-color,scale] duration-100 select-none active:scale-[0.98] active:bg-accent [&:active>span]:text-paper ${step < 3 ? 'pointer-events-none' : ''}`}
        style={{ width: 330 * k, height: Math.max(56 * k, 48), paddingInline: 22 * k }}
      >
        <span className="text-ink" style={{ ...type.cardHeading, fontSize: fs(16), lineHeight: fs(18) }}>
          {COPY.welcomeStart}
        </span>
        <span className="text-ink">
          <ForwardChevrons color="currentColor" width={28 * k} />
        </span>
      </motion.button>
    </motion.section>
  );
}
