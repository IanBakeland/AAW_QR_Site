import { type ButtonHTMLAttributes, type ElementType, type HTMLAttributes, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';

import { WallIndicator } from '@/components/wall-status';
import { LANGS, type Lang, UI_COPY } from '@/data';
import { colors, flagColors, touch, type, type TypeVariant } from '@/theme';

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
 * Filter chip from the Figma "final designs" overview: selected = solid white card with ink text,
 * idle = 1 px white outline. `small` is the subcategory row. An invisible `after:` expansion keeps the
 * small chip's touch target close to 44 px.
 */
export function Chip({
  label,
  selected,
  small,
  onClick,
  buttonRef,
}: {
  label: string;
  selected?: boolean;
  small?: boolean;
  onClick: () => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-pressed={Boolean(selected)}
      onClick={onClick}
      className={`relative inline-flex shrink-0 items-center justify-center border border-solid border-paper px-2.5 transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none after:absolute after:inset-x-0 after:content-[''] ${
        small ? 'h-[34px] after:-inset-y-1' : 'h-[42px] after:inset-y-0'
      }`}
      style={{ backgroundColor: selected ? colors.paper : 'transparent' }}
    >
      <AppText variant={small ? 'tag' : 'tagLg'} color={selected ? colors.ink : colors.text} className="whitespace-nowrap">
        {label}
      </AppText>
    </button>
  );
}

/** Static information tag (stand, category, subcategory): solid white block with bold ink text. */
export function Tag({ label, size = 'sm', maxWidth }: { label: string; size?: 'sm' | 'lg'; maxWidth?: number }) {
  return (
    <span
      className="inline-flex max-w-full items-center overflow-hidden px-2.5 py-[5px]"
      style={{ backgroundColor: colors.paper, ...(maxWidth ? { maxWidth } : {}) }}
    >
      <AppText variant={size === 'lg' ? 'tagLg' : 'tag'} lines={1} color={colors.ink}>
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
    <div className="inline-flex self-start px-1.5 py-[3px] select-none" style={{ backgroundColor: 'rgba(10, 10, 12, 0.72)' }}>
      <AppText variant="label" color={colors.muted} style={{ fontSize: '9px', letterSpacing: '0.8px' }}>
        {label}
      </AppText>
    </div>
  );
}

/** Inline value that is NOT in the source data (route direction, hall, aisle): set apart in bold white. */
export function Placeholder({ children }: { children: string }) {
  return (
    <AppText as="span" color={colors.text} style={{ fontSize: 'inherit', lineHeight: 'inherit', fontWeight: 700 }}>
      {children}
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

/**
 * Figma "final designs" back control: three bold left-pointing chevrons (Vector 21–23, 4 px stroke).
 * Chevron offsets (0 / 16 / 29 px) are copied from the frame.
 */
export function BackChevrons({ color = colors.text }: { color?: string }) {
  const chevron = (x: number) => `M${x + 17} 1.6L${x + 2.6} 13.6L${x + 17} 25.6`;
  return (
    <svg width={48} height={28} viewBox="0 0 48 28" aria-hidden="true" className="shrink-0 overflow-visible">
      <path d={`${chevron(0)} ${chevron(16)} ${chevron(29)}`} stroke={color} strokeWidth={4} fill="none" />
    </svg>
  );
}

/** Figma "Group 30": the thin »»» arrow in the bottom-right corner of an innovation card. */
export function ForwardChevrons({ color = colors.text, width = 38 }: { color?: string; width?: number }) {
  return (
    <svg
      width={width}
      height={(width / 38.194) * 25.5185}
      viewBox="0 0 38.194 25.5185"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M0.6573 24.7649L14.6573 12.5544L0.657299 0.764911M10.6573 24.7649L24.6573 12.5544L10.6573 0.764911M22.6573 24.7649L36.6573 12.5544L22.6573 0.764911"
        stroke={color}
        strokeWidth={2}
        fill="none"
      />
    </svg>
  );
}

/** Figma "image 93 [Vectorized]": the pin / save glyph used on the "Pin this innovation" button. */
export function PinGlyph({ size = 25, color = colors.text }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 25 25" aria-hidden="true" className="shrink-0">
      <path
        fill={color}
        d="M4.56323 2.49783C4.96369 2.47171 5.45392 2.48433 5.86118 2.48438L7.98183 2.48336L9.53696 2.48343C10.3337 2.4838 11.3633 2.36258 11.5158 3.43765C11.5688 3.81082 11.1572 4.4179 10.7749 4.46492C10.2608 4.52816 9.70226 4.50001 9.18054 4.4994L6.68161 4.49825C6.0757 4.49823 5.48683 4.48416 4.88242 4.53231C4.61242 4.72808 4.49767 4.88399 4.49516 5.22479C4.48859 6.12159 4.49418 7.01883 4.49421 7.9158L4.49392 13.3657L4.49272 17.6877C4.49223 18.4291 4.48017 19.1765 4.50256 19.9164C4.51635 20.3721 4.92133 20.5054 5.30317 20.5057C6.34409 20.5066 7.38452 20.5064 8.42521 20.5063L14.6076 20.5062L18.1089 20.5066C18.7147 20.5074 19.3421 20.5249 19.9449 20.4958C20.5072 20.4687 20.5087 19.7802 20.5107 19.3884C20.5193 17.7323 20.4863 16.07 20.5137 14.4148C20.5423 14.2184 20.5432 14.1122 20.6561 13.9457C21.1803 13.1725 22.3334 13.4259 22.469 14.3454C22.527 14.7387 22.5114 15.1003 22.5117 15.4926L22.512 17.1361L22.5109 19.0153C22.5101 19.8214 22.5584 20.774 22.0756 21.469C21.7168 21.9856 21.2087 22.4084 20.5653 22.4847C19.8351 22.5712 19.05 22.5337 18.308 22.5336L13.9607 22.5332L7.84882 22.5334L5.91181 22.5355C5.16577 22.536 4.2228 22.604 3.58244 22.1589C3.04462 21.7879 2.67839 21.2164 2.56594 20.5727C2.44063 19.8797 2.48683 18.529 2.48686 17.7704L2.48679 13.0469L2.4863 7.61788L2.486 5.92603C2.48537 5.10577 2.44257 4.20247 2.93957 3.48773C3.39142 2.83792 3.79787 2.63406 4.56323 2.49783ZM16.4076 2.49664C16.7335 2.47271 17.1423 2.48426 17.476 2.48406L19.2884 2.48326L20.6294 2.48345C22.4318 2.48438 22.5107 2.68858 22.5125 4.43697L22.5132 5.9805L22.5125 7.52852C22.512 8.14165 22.6134 8.97977 22.0391 9.35171C21.327 9.77071 20.5193 9.32371 20.5068 8.47483C20.5013 8.1024 20.5621 6.28279 20.459 6.12107L20.415 6.11868C20.1283 6.4899 19.7366 6.80184 19.4076 7.14253C18.2813 8.30892 17.1032 9.43379 15.9745 10.5971C15.7545 10.8238 15.3101 11.2047 15.146 11.4265L15.139 11.4361L13.6221 12.9475C13.3345 13.2287 12.8612 13.7424 12.4152 13.7013C11.458 13.6129 10.9692 12.5783 11.6352 11.8148C11.9602 11.4423 12.3035 11.128 12.6518 10.7785L14.7401 8.69151L17.1431 6.28523C17.6837 5.73899 18.3097 5.08089 18.8801 4.57998L18.8773 4.5449C18.6139 4.38897 16.3591 4.65806 15.9764 4.3638C15.741 4.18279 15.5817 4.01092 15.5206 3.71619C15.4657 3.44412 15.5203 3.16138 15.6727 2.9294C15.8539 2.65782 16.1045 2.55674 16.4076 2.49664Z"
      />
    </svg>
  );
}

/**
 * Figma "final designs" header: «« back control on the left, centred "A@W" wordmark.
 * Positioned by the caller (overlaid on photography on the detail page, in flow on the overview).
 */
/** Overlay header: back chevrons on the left, the A@W wordmark in the middle always leads home (the material-group filters). */
export function BrandHeader({
  onBack,
  backLabel,
  homeLabel,
  dark = false,
}: {
  onBack: () => void;
  backLabel: string;
  homeLabel: string;
  /** Black marks, for a light photo behind the header. */
  dark?: boolean;
}) {
  // A page may set --brand-shrink (0..1) on an ancestor to shrink the marks, e.g. in a stuck bar.
  const shadow = dark ? 'rgba(255,255,255,0.25)' : 'rgba(10,10,12,0.35)';
  return (
    <div
      className="pointer-events-none relative flex h-[46px] items-center justify-center transition-colors duration-300"
      style={{ color: dark ? colors.ink : colors.text }}
    >
      <button
        type="button"
        aria-label={backLabel}
        onClick={onBack}
        className="pointer-events-auto absolute top-1/2 left-[44px] inline-flex h-[44px] min-w-[64px] -translate-y-1/2 items-center justify-center border-0 bg-transparent p-0 text-inherit transition-opacity duration-100 hover:opacity-85 active:opacity-60"
        style={{ filter: `drop-shadow(0 1px 6px ${shadow})`, scale: 'calc(1 - 0.2 * var(--brand-shrink, 0))' }}
      >
        <BackChevrons color="currentColor" />
      </button>
      <Link
        to="/"
        aria-label={homeLabel}
        className="pointer-events-auto inline-flex min-h-[44px] items-center px-2 no-underline transition-opacity duration-100 hover:opacity-85 active:opacity-60"
        style={{ scale: 'calc(1 - 0.35 * var(--brand-shrink, 0))' }}
      >
        <AppText variant="wordmark" color="inherit" className="select-none" style={{ textShadow: `0 1px 10px ${shadow}` }}>
          A@W
        </AppText>
      </Link>
      {/* the touch wall link, right of A@W (only when opened from the wall's QR code) */}
      <WallIndicator
        className="absolute top-1/2 right-[16px] -translate-y-1/2"
        style={{ filter: `drop-shadow(0 1px 6px ${shadow})` }}
      />
    </div>
  );
}

/** 3:2 national flag for the language switch (EN = United Kingdom, NL = Netherlands, FR = France). */
export function Flag({ lang, width = 36 }: { lang: Lang; width?: number }) {
  const clipId = useId();
  const height = (width / 3) * 2;
  if (lang === 'en') {
    return (
      <svg width={width} height={height} viewBox="0 0 60 40" preserveAspectRatio="none" aria-hidden="true" className="block shrink-0">
        <clipPath id={clipId}>
          <path d="M30 20h30v20zv20H0zH0V0zV0h30z" />
        </clipPath>
        <rect width="60" height="40" fill={flagColors.ukBlue} />
        <path d="M0 0L60 40M60 0L0 40" stroke={flagColors.white} strokeWidth="8" />
        <path d="M0 0L60 40M60 0L0 40" clipPath={`url(#${clipId})`} stroke={flagColors.ukRed} strokeWidth="5" />
        <path d="M30 0v40M0 20h60" stroke={flagColors.white} strokeWidth="12" />
        <path d="M30 0v40M0 20h60" stroke={flagColors.ukRed} strokeWidth="7" />
      </svg>
    );
  }
  const [a, b, c] =
    lang === 'nl'
      ? [flagColors.nlRed, flagColors.white, flagColors.nlBlue]
      : [flagColors.frBlue, flagColors.white, flagColors.frRed];
  const horizontal = lang === 'nl';
  return (
    <svg width={width} height={height} viewBox="0 0 3 3" preserveAspectRatio="none" aria-hidden="true" className="block shrink-0">
      {[a, b, c].map((fill, i) => (
        <rect key={fill + i} x={horizontal ? 0 : i} y={horizontal ? i : 0} width={horizontal ? 3 : 1} height={horizontal ? 1 : 3} fill={fill} />
      ))}
    </svg>
  );
}

/**
 * Language switch as a flag (Figma "image 89"): shows the active language's flag; tapping opens a small
 * list of all three flags. Closes on outside tap and Escape.
 */
export function LanguageFlagSwitch({ lang, onChange }: { lang: Lang; onChange: (next: Lang) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const t = UI_COPY[lang];

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={`${t.languageLabel}: ${lang.toUpperCase()}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex border-0 bg-transparent p-0 transition-opacity duration-100 hover:opacity-90 active:opacity-70 after:absolute after:-inset-2.5 after:content-['']"
      >
        <Flag lang={lang} />
      </button>
      {open ? (
        <div
          role="radiogroup"
          aria-label={t.languageLabel}
          className="absolute top-[calc(100%+8px)] right-0 z-40 flex flex-col border border-paper bg-ink"
        >
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={l === lang}
              onClick={() => {
                setOpen(false);
                if (l !== lang) onChange(l);
              }}
              className="flex min-h-[44px] items-center gap-2.5 border-0 px-3 transition-opacity duration-100 active:opacity-70"
              style={{ backgroundColor: l === lang ? colors.paper : 'transparent' }}
            >
              <Flag lang={l} width={27} />
              <AppText variant="label" color={l === lang ? colors.ink : colors.text}>
                {l}
              </AppText>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
