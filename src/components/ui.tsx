import type { ButtonHTMLAttributes, CSSProperties, ElementType, HTMLAttributes, ReactNode } from 'react';

import { LANGS, type Lang, UI_COPY } from '@/data';
import { colors, touch, type, type TypeVariant } from '@/theme';

type AppTextProps = HTMLAttributes<HTMLElement> & {
  as?: ElementType;
  variant?: TypeVariant;
  color?: string;
  lines?: 1 | 2 | 3 | 9;
};

const lineClampClass: Record<NonNullable<AppTextProps['lines']>, string> = {
  1: 'line-clamp-1',
  2: 'line-clamp-2',
  3: 'line-clamp-3',
  9: 'line-clamp-[9]',
};

export function AppText({
  as: TagEl = 'span',
  variant = 'body',
  color = colors.text,
  lines,
  className = '',
  style,
  children,
  ...rest
}: AppTextProps) {
  const clamp = lines ? lineClampClass[lines] : '';
  return (
    <TagEl
      {...rest}
      className={`m-0 ${clamp} ${className}`.trim()}
      style={{ ...type[variant], color, ...style }}
    >
      {children}
    </TagEl>
  );
}

/** Stroke icons copied from the Figma wireframe icon set (icon/back, icon/arrow, icon/pin, …). */
const icons = {
  back: { d: 'M19 12H5M11 18L5 12L11 6', box: '0 0 24 24' },
  forward: { d: 'M5 12H19M13 18L19 12L13 6', box: '0 0 24 24' },
  pin: { d: 'M6 3H18V21L12 17L6 21V3Z', box: '0 0 24 24' },
  search: { d: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4', box: '0 0 24 24' },
  close: { d: 'M6 6l12 12M18 6L6 18', box: '0 0 24 24' },
  check: { d: 'M5 12.5l4.5 4.5L19 7.5', box: '0 0 24 24' },
  // Figma "Vector 12": the long home / list arrow
  down: { d: 'M11.05 1.5V30.5M2 21L11.05 30.05L20.1 21', box: '0 0 22.1 32' },
} as const;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 24,
  color = colors.text,
  filled,
  strokeWidth = 2,
  rotate,
}: {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
  strokeWidth?: number;
  rotate?: number;
}) {
  const { d, box } = icons[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox={box}
      aria-hidden="true"
      className="shrink-0"
      style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined}
    >
      <path
        d={d}
        stroke={color}
        strokeWidth={name === 'down' ? 3 : strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={filled ? color : 'none'}
      />
    </svg>
  );
}

/** Two-line typographic main logo (brandbook 04.1): Helvetica Bold, always left-aligned. */
export function Logo({ color = colors.text }: { color?: string }) {
  return (
    <h1 aria-label="Architect at Work" className="m-0 flex flex-col select-none">
      <AppText variant="logo" color={color}>
        ARCHITECT
      </AppText>
      <AppText variant="logo" color={color}>
        @WORK
      </AppText>
    </h1>
  );
}

/** Square icon button with a 44pt hit area. `onDark` adds a scrim for use over photography. */
export function IconButton({
  onDark,
  children,
  className = '',
  style,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  onDark?: boolean;
  children: ReactNode;
   'aria-label': string;
}) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex shrink-0 items-center justify-center border-0 p-0 transition-opacity duration-100 hover:opacity-85 active:opacity-60 ${className}`.trim()}
      style={{
        width: touch,
        height: touch,
        backgroundColor: onDark ? colors.scrim : 'transparent',
        ...style,
      }}
    >
      {children}
    </button>
  );
}

/**
 * Filter chip (interactive). Selected = white card, the A@W "card" motif.
 * Uses an invisible `after:-inset-y-1.5` hit-area expansion so the visual height stays 34 px
 * while the touch target stays close to the 44 px mobile accessibility minimum.
 */
export function Chip({
  label,
  count,
  selected,
  dot,
  onClick,
  buttonRef,
}: {
  label: string;
  count?: number;
  selected?: boolean;
  dot?: string;
  onClick: () => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-pressed={Boolean(selected)}
      onClick={onClick}
      className="relative inline-flex h-[34px] shrink-0 items-center gap-1.5 border-0 px-3 transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']"
      style={{ backgroundColor: selected ? colors.paper : colors.raised }}
    >
      {dot ? <span className="h-[7px] w-[7px] shrink-0" style={{ backgroundColor: dot }} aria-hidden="true" /> : null}
      <AppText variant="chip" color={selected ? colors.ink : colors.textSoft}>
        {label}
      </AppText>
      {count != null ? (
        <AppText variant="chip" color={selected ? colors.inkMuted : colors.faint}>
          {count}
        </AppText>
      ) : null}
    </button>
  );
}

/** Static information tag (stand, subcategory). */
export function Tag({ label, strong, maxWidth }: { label: string; strong?: boolean; maxWidth?: number }) {
  const style: CSSProperties = {
    backgroundColor: strong ? colors.paper : colors.raised,
    ...(maxWidth ? { maxWidth } : {}),
  };
  return (
    <span className="inline-flex items-center px-2 py-1" style={style}>
      <AppText variant="chip" lines={1} color={strong ? colors.ink : colors.textSoft}>
        {label}
      </AppText>
    </span>
  );
}

export function Button({
  label,
  icon,
  onClick,
  variant = 'primary',
  iconFilled,
}: {
  label: string;
  icon?: IconName;
  onClick: () => void;
  variant?: 'primary' | 'accent';
  iconFilled?: boolean;
}) {
  const bg = variant === 'accent' ? colors.accent : colors.paper;
  const fg = variant === 'accent' ? colors.text : colors.ink;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-[52px] w-full items-center justify-center gap-2.5 border-0 px-5 transition-opacity duration-100 hover:opacity-92 active:opacity-65 select-none"
      style={{ backgroundColor: bg }}
    >
      {icon ? <Icon name={icon} size={18} color={fg} filled={iconFilled} /> : null}
      <AppText variant="bodyStrong" color={fg}>
        {label}
      </AppText>
    </button>
  );
}

/** Marks content that is NOT in the source data (layout examples, placeholder values). */
export function ExampleBadge({ label = 'Example layout' }: { label?: string }) {
  return (
    <div
      className="inline-flex self-start border border-dashed px-1.5 py-[3px] select-none"
      style={{ borderColor: colors.faint, backgroundColor: 'rgba(10, 10, 12, 0.72)' }}
    >
      <AppText variant="label" color={colors.muted} style={{ fontSize: '9px', letterSpacing: '0.8px' }}>
        {label}
      </AppText>
    </div>
  );
}

/** Inline value that is NOT in the source data (route distance, hall, aisle): blue and in [brackets]. */
export function Placeholder({ children }: { children: string }) {
  return (
    <AppText as="span" color={colors.accent} style={{ fontSize: 'inherit', lineHeight: 'inherit', fontWeight: 400 }}>
      [{children}]
    </AppText>
  );
}

/** Segmented EN | NL | FR language switcher (ordered English first, then Dutch and French). */
export function LanguageSwitch({
  lang,
  onChange,
  compact,
}: {
  lang: Lang;
  onChange: (next: Lang) => void;
  compact?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={UI_COPY[lang].languageLabel}
      className="flex shrink-0 border border-paper"
    >
      {LANGS.map((l) => {
        const selected = lang === l;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(l)}
            className={`relative flex items-center justify-center border-0 select-none after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] ${
              compact ? 'min-w-[30px] px-2 py-1' : 'min-w-[36px] px-2.5 py-1.5'
            }`}
            style={{ backgroundColor: selected ? colors.paper : 'transparent' }}
          >
            <AppText
              variant="label"
              color={selected ? colors.ink : colors.muted}
              style={compact ? { fontSize: '10px', lineHeight: '12px' } : undefined}
            >
              {l}
            </AppText>
          </button>
        );
      })}
    </div>
  );
}

/** The brand's three-chevron arrow (brandbook 10 · Code), drawn in the edition colour. */
export function Chevrons({ color = colors.accent }: { color?: string }) {
  return (
    <svg width={30} height={14} viewBox="0 0 30 14" aria-hidden="true" className="shrink-0">
      <path d="M2 1l6 6-6 6M12 1l6 6-6 6M22 1l6 6-6 6" stroke={color} strokeWidth={2.4} fill="none" />
    </svg>
  );
}
