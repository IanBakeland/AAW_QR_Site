import type { CSSProperties } from 'react';

/**
 * Design tokens (1:1 aligned with CSS custom properties in src/index.css and DESIGN.md).
 * Sources:
 * - A@W Brand Identity Guidelines 2024 (black/white base, Helvetica, one country accent per edition)
 * - Figma "02 · Styleboards" (dark hall base #0A0A0C, material colours per product group)
 */
export const colors = {
  bg: '#0A0A0C', // styleboard "black" – the dark A@W hall
  surface: '#141518',
  raised: '#2A2B2F', // styleboard "dark"
  line: 'rgba(232,236,239,0.14)',
  text: '#FFFFFF',
  textSoft: '#E8ECEF', // styleboard "light"
  muted: 'rgba(232,236,239,0.62)',
  faint: 'rgba(232,236,239,0.38)',
  paper: '#FFFFFF',
  ink: '#0A0A0C',
  inkMuted: 'rgba(10,10,12,0.5)', // secondary text on paper (selected chip count)
  scrim: 'rgba(10,10,12,0.55)',
  dotIdle: 'rgba(255,255,255,0.4)', // inactive carousel dot over photography
  /** Edition accent: Germany (#E97903, brandbook p.9) because the export is the Frankfurt 2026 edition. */
  accent: '#E97903',
} as const;

/** Product-group colours (styleboard, Le Corbusier mapping). Only for small markers: dots, bars, particles. */
export const materialColors = {
  sand: '#CBB89D', // interior finishing (surfaces)
  amber: '#D9A35B', // building systems (energy)
  redOchre: '#B4664A', // building envelope (facade)
  cerulean: '#8FD3E0', // software & digital (openings / sky)
} as const;

/** Venue map palette (iso-map). Dark greys sit between bg and raised so the hall reads as a floor, not as UI. */
export const mapColors = {
  hall: '#141518',
  hallEdge: '#2A2B2F',
  transit: '#1C1D21',
  boothTop: '#3A3B40',
  boothLeft: '#26272B',
  boothRight: '#1E1F22',
  targetLeft: '#B85F02', // accent, shaded for the extruded sides
  targetRight: '#8F4A02',
  green: '#1A3322',
  greenEdge: '#2D593B',
  seminar: '#18221D',
  carpet: 'rgba(232,236,239,0.12)',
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
  logo: t(19, 18, 700, { letterSpacing: '-0.2px' }),
  display: t(30, 33, 700, { letterSpacing: '-0.4px' }),
  title: t(25, 28, 700, { textTransform: 'uppercase', letterSpacing: '-0.2px' }),
  heading: t(19, 23, 700),
  cardTitle: t(15, 18, 700, { textTransform: 'uppercase' }),
  body: t(15, 22, 300),
  bodyStrong: t(15, 20, 500),
  small: t(13, 18, 300),
  label: t(11, 14, 700, { textTransform: 'uppercase', letterSpacing: '0.7px' }),
  chip: t(12, 15, 500),
} as const;

export type TypeVariant = keyof typeof type;

/** Hit target minimum (Apple HIG / mobile touch guidelines). */
export const touch = 44;
