import type { CSSProperties } from 'react';

/**
 * Design tokens (1:1 aligned with CSS custom properties in src/index.css and DESIGN.md).
 * Sources:
 * - A@W Brand Identity Guidelines 2024 (black/white base, Helvetica, one country accent per edition)
 * - Figma "02 · Styleboards" (dark hall base #0A0A0C, material colours per product group)
 */
export const colors = {
  bg: '#0A0A0C', // styleboard "black" – the dark A@W hall
  raised: '#2A2B2F', // styleboard "dark"
  line: 'rgba(232,236,239,0.14)',
  text: '#FFFFFF',
  textSoft: '#E8ECEF', // styleboard "light"
  muted: 'rgba(232,236,239,0.62)',
  faint: 'rgba(232,236,239,0.38)',
  paper: '#FFFFFF',
  ink: '#0A0A0C',
  dotIdle: '#9A9A9A', // inactive carousel diamond over photography (Figma final design)
  /** Edition accent: Belgium (#0072B6, Pantone 300). */
  accent: '#0072B6',
} as const;

/** National flag colours for the country of origin on the detail page (flag imagery, not UI colour). */
export const flagColors = {
  white: '#FFFFFF',
  beBlack: '#000000',
  beYellow: '#FDDA24',
  beRed: '#EF3340',
  nlRed: '#AE1C28',
  nlBlue: '#21468B',
  luRed: '#ED2939',
  luBlue: '#00A1DE',
  frBlue: '#0055A4',
  frRed: '#EF4135',
} as const;

/** Product-group colours (styleboard, Le Corbusier mapping). Only for small markers: dots, bars, particles. */
export const materialColors = {
  sand: '#CBB89D', // interior finishing (surfaces)
  amber: '#D9A35B', // building systems (energy)
  redOchre: '#B4664A', // building envelope (facade)
  cerulean: '#8FD3E0', // software & digital (openings / sky)
} as const;

/** Venue map palette (iso-map). Dark greys sit between bg and raised so the hall reads as a floor, not as UI. */
/** Stand finder: flat black & white plan, no outlines; white 3D stands, the target stand in accent blue. */
export const mapColors = {
  hall: '#161616', // hall floors
  transit: '#1F1F1F', // gallery, entrance, bars
  feature: '#262626', // feature zones + seminar room
  boothTop: '#FFFFFF', // white stand blocks, lit from the top-left
  boothLeft: '#D6D6D6',
  boothRight: '#AFAFAF',
  targetLeft: '#005A90', // accent, shaded for the extruded sides
  targetRight: '#00466F',
  carpet: 'rgba(255,255,255,0.10)',
  // the green zones of the floor plan: low planters in a muted green, the plan's only colour besides the target
  greenTop: '#4F8A5B',
  greenLeft: '#3C6B46',
  greenRight: '#2E5236',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;

/** Brand typeface is Helvetica. */
export const fontFamily = '"Helvetica Neue", Helvetica, Arial, -apple-system, BlinkMacSystemFont, sans-serif';

const t = (
  size: number,
  lineHeight: number,
  weight: CSSProperties['fontWeight'],
  extra?: CSSProperties,
): CSSProperties => ({
  fontFamily,
  fontSize: `${size}px`,
  lineHeight: `${lineHeight}px`,
  fontWeight: weight,
  ...extra,
});

export const type = {
  display: t(30, 33, 700, { letterSpacing: '-0.4px' }),
  title: t(24, 28, 700, { textTransform: 'uppercase' }),
  heading: t(19, 23, 700),
  cardTitle: t(15, 18, 700, { textTransform: 'uppercase' }),
  body: t(15, 22, 300),
  bodyStrong: t(15, 20, 500),
  small: t(13, 18, 300),
  label: t(11, 14, 700, { textTransform: 'uppercase', letterSpacing: '0.7px' }),
  chip: t(12, 15, 500),
  // Figma "final designs" (product overview, filter, product detail)
  wordmark: t(40, 46, 700), // centred "A@W" header mark
  homeIntro: t(16, 18, 700), // centred intro under the home wordmark
  hero: t(40, 46, 700), // overview heading ("Innovations")
  exhibitor: t(16, 18, 300, { textTransform: 'uppercase', letterSpacing: '0.64px' }),
  cardHeading: t(16, 18, 700, { textTransform: 'uppercase' }),
  bodyLg: t(16, 23, 300), // detail description (line-height 1.45)
  tag: t(12, 14, 700), // detail tags
  tagLg: t(14, 16, 700), // card tags + filter chips
} as const;

export type TypeVariant = keyof typeof type;


/**
 * Motion: one set of timings for the whole site (DESIGN.md, Motion). Seconds, for motion/react; the CSS side
 * uses Tailwind's duration-100 / 150 / 200 / 300 and `ease-ios` (index.css) with the same values.
 * - tap: press feedback (opacity / scale on :active), short enough never to feel like lag
 * - ui: small state changes (a switch, a crossfade, a colour)
 * - panel: screens and sheets
 */
export const motionTokens = {
  ease: [0.32, 0.72, 0, 1] as [number, number, number, number], // iOS sheet / navigation curve
  tap: 0.1,
  ui: 0.2,
  panel: 0.26,
  /** a selection indicator that follows the finger: fast, no overshoot */
  snappy: { type: 'spring', stiffness: 520, damping: 40 } as const,
  /** something large settling into place (the map under the sheet) */
  settle: { type: 'spring', stiffness: 320, damping: 34 } as const,
} as const;
