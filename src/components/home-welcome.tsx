import { motion, useReducedMotion } from 'motion/react';

import { ForwardChevrons } from '@/components/ui';
import { UI_COPY } from '@/data';
import { colors, type } from '@/theme';

const COPY = UI_COPY.en; // Home is English only, like the Figma frame

/**
 * The first step after scanning the wall's QR code: two lines on what the site does, over the live
 * particle cloud, and one white button. That tap is also the one Safari needs before it may ask for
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
      <p className="m-0" style={{ ...type.label, color: colors.muted, fontSize: fs(12), lineHeight: fs(15) }}>
        {COPY.welcomeLabel}
      </p>
      <h2
        id="welcome-title"
        className="m-0"
        style={{ ...type.display, color: colors.text, textShadow: shadow, marginTop: 14 * k, fontSize: fs(34), lineHeight: fs(37) }}
      >
        {COPY.welcomeTitle}
      </h2>
      <p
        id="welcome-body"
        className="m-0"
        style={{ ...type.homeIntro, fontWeight: 400, color: colors.textSoft, textShadow: shadow, marginTop: 18 * k, fontSize: fs(16), lineHeight: fs(22) }}
      >
        {COPY.welcomeBody}
      </p>
      <button
        type="button"
        onClick={onStart}
        className="flex items-center justify-center border-0 bg-paper transition-colors duration-75 select-none active:bg-accent [&:active>span]:text-paper"
        style={{ marginTop: 40 * k, height: Math.max(52 * k, 44), gap: 18 * k, paddingInline: 22 * k }}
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
