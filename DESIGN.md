# DESIGN.md — Architect@Work Mobile Web Design System

Visual language, design tokens, interaction patterns, and web implementation guidelines for `AAW_QR_Site`. Token values in [`src/theme.ts`](src/theme.ts) and [`src/index.css`](src/index.css) are the single source of truth; update this document in the same commit whenever tokens change.

---

## Sources

| Source | Role |
|---|---|
| *A@W Brand Identity Guidelines 2024* (`data/source/brandbook-2024.pdf`, local only, git-ignored) | Monochrome base, Helvetica typography, country edition accent, typographic logo, `>>>` chevrons |
| Figma **"02 · Styleboards"** | Dark exhibition hall atmosphere (`#0A0A0C`), Le Corbusier material group palette, particle rules |
| Figma **"07 · Wireframes → prototyped wireframes"** | Screen hierarchy, 1:1 Home tag coordinates, stroke icon paths, card anatomy, Stand Finder flow |
| `data/source/innovations.xlsx` | All real product content, Frankfurt 2026 edition metadata, and product categories |

---

## 1. Visual principles

1. **The screen continues the exhibition hall.** Architect@Work venues use black drapery and focused spotlights on physical material samples. The interface acts as that dark room (`#0A0A0C`), letting product photography and crisp white cards stand in the light.
2. **Monochrome first, colour only as information.** Chrome is strictly black, dark grey, and white. Colour appears only when it carries meaning: the **edition accent** (Belgium blue `#0072B6`) or a **product-group marker** (Le Corbusier tones).
3. **Sharp, architectural geometry.** Zero rounded cards, zero drop shadows, zero decorative gradients. Depth is communicated through flat tonal steps (`bg → surface → raised → paper`).
4. **Honest data presentation.** Real exhibitor content is shown verbatim. Any illustrative element is explicitly flagged with dashed borders or blue `[brackets]`.
5. **Calm, physical motion.** GPU-composited transforms, native scroll-snap momentum, spring map zoom, and slow sine-wave particle drift—never bouncy attention-seeking effects.

---

## 2. Colour palette

### Base tokens (`colors` in `src/theme.ts` / `--color-*` in `src/index.css`)

| Token | Value | Usage |
|---|---|---|
| `bg` | `#0A0A0C` | Primary app background (the dark hall); desktop backdrop uses `#050507` |
| `surface` | `#141518` | Material cards, search bar, Stand Finder bottom sheet, wayfinding box |
| `raised` | `#2A2B2F` | Unselected filter chips, static tags, image loading placeholders, map controls |
| `line` | `rgba(232,236,239,0.14)` | 1 px hairline borders and section dividers |
| `text` | `#FFFFFF` | Primary headings, active labels, icons |
| `textSoft` | `#E8ECEF` | Long-form descriptions and secondary labels |
| `muted` | `rgba(232,236,239,0.62)` | Exhibitor names, metadata, unselected subcategories |
| `faint` | `rgba(232,236,239,0.38)` | Filter counts, input placeholders, disabled controls |
| `paper` | `#FFFFFF` | White "card" motif: Home tags, selected chips, primary CTA, active step circle, toast |
| `ink` | `#0A0A0C` | High-contrast text/icons on `paper` |
| `inkMuted` | `rgba(10,10,12,0.5)` | Count inside a selected white `Chip` |
| `scrim` | `rgba(10,10,12,0.55)` | Translucent backing for `IconButton`s overlaid on photography |
| `dotIdle` | `#9A9A9A` | Inactive carousel diamond indicators (Figma final design) |
| `accent` | `#0072B6` | Belgium edition colour (Pantone 300) |

### Strict rules for `accent` (`#0072B6`)

Use `accent` **exclusively** for:
- Edition city (`KORTRIJK`) on Home and Material List
- Target stand block on the 3D/2D venue map
- Pinned state (filled pin icon, `"Pinned via Scan & Pin"` button)
- `<Placeholder>` bold white non-source values
- Brand `>>>` chevrons on the wayfinding link
- Active subcategory underline, `"Read more"` toggle, and `:active` press state on Home tags

Primary action buttons are always white (`paper`), never blue.

### Material group colours (`materialColors`)

Used **only as small visual markers**: 7 px chip dots, 6 px Home tag dots, 3 px bottom bars on photography, and canvas particles. Never used for text or large backgrounds.

| Token | Value | Product group (`CategorieEN`) | Architectural reference |
|---|---|---|---|
| `sand` | `#CBB89D` | Interior finishing | Interior surfaces |
| `amber` | `#D9A35B` | Building systems | Energy & technical systems |
| `redOchre` | `#B4664A` | Carcass, building envelope | Facade & structure |
| `cerulean` | `#8FD3E0` | Software & Digital Services | Openings & sky |

### Flag colours (`flagColors`)

Used only to draw the EN (UK), NL and FR flags of the language switch on Material Detail. These are flag imagery, never UI colours.

### Venue map palette (`mapColors`)

Flat black & white, no outlines or borders anywhere on the stand finder. Hall floors `#161616`, gallery / entrance / bars `#1F1F1F`, feature zones and seminar room `#262626`. Stands are a white 3D system: `#FFFFFF` top with `#D6D6D6` / `#AFAFAF` shaded sides (2D: white tiles). The target stand is accent blue (`#0072B6` top, `#005A90` / `#00466F` sides). Motion: stands grow in subtly (scale 0.9 → 1, staggered back to front) when the map appears, then the target stand turns blue and rises a little. The stand header uses the overview hierarchy (`exhibitor`, `hero`), the route sheet `cardHeading` + `small`. The touch wall behind "You are here" is a flat `feature` plane with ~90 tiny dots in real photo colours drifting up (CSS `wall-dot`, still with reduced motion). A minimal light "Floor plan" label sits top-right of the map; the route sheet's third snap shows "More at stand N" with the small cards.

---

## 3. Typography

Brand typeface: **Helvetica** (`"Helvetica Neue", Helvetica, Arial, -apple-system, BlinkMacSystemFont, sans-serif`). Using system fonts avoids network font downloads and layout shift (CLS = 0).

Three weights only: **Light 300** (reading), **Medium 500** (interactive controls), **Bold 700** (hierarchy).

| Variant | Size / Line height | Weight | Transform & tracking | Usage |
|---|---|---|---|---|
| `logo` | 19 px / 18 px | 700 | `-0.2px` | Two-line `ARCHITECT` / `@WORK` header mark |
| `display` | 30 px / 33 px | 700 | `-0.4px` | List screen heading (`Innovations`) |
| `title` | 24 px / 28 px | 700 | `UPPERCASE` | Product title + "More at stand" heading on Material Detail |
| `heading` | 19 px / 23 px | 700 | — | Section headers, Stand header, empty states |
| `cardTitle` | 15 px / 18 px | 700 | `UPPERCASE` | MaterialCard title, sticky detail top bar |
| `body` | 15 px / 22 px | 300 | — | Product descriptions, search input, route steps |
| `bodyStrong` | 15 px / 20 px | 500 | — | Full-width button labels, wayfinding CTA, pager |
| `small` | 13 px / 18 px | 300 | — | Card excerpts, subtitles, metadata |
| `label` | 11 px / 14 px | 700 | `UPPERCASE`, `+0.7px` | Exhibitor name, edition, EN/NL/FR switch, step numbers |
| `chip` | 12 px / 15 px | 500 | — | Filter chips, static tags, Home tags |
| `wordmark` | 40 px / 46 px | 700 | — | Centred `A@W` header mark (home, overview + detail) |
| `homeIntro` | 16 px / 18 px | 700 | — | Centred intro under the home wordmark |
| `hero` | 40 px / 46 px | 700 | — | Overview heading (`Innovations`) |
| `exhibitor` | 16 px / 18 px | 300 | `UPPERCASE`, `+0.64px` | Exhibitor name on cards and detail |
| `cardHeading` | 16 px / 18 px | 700 | `UPPERCASE` | Innovation card title |
| `bodyLg` | 16 px / 23 px | 300 | — | Detail description, pin button label (bold) |
| `tag` | 12 px / 14 px | 700 | — | Detail tags, subcategory chips |
| `tagLg` | 14 px / 16 px | 700 | — | Card tags, product-group chips |
| `findLabel` | 14 px / 16 px | 400 | `UPPERCASE`, `+0.56px` | `FIND AT` label in the blue stand block |
| `findNumber` | 32 px / 36 px | 600 | `+1.28px` | Stand number in the blue stand block |

All text renders through `<AppText variant="…" as="…">` to keep semantic HTML (`h1`, `h2`, `p`, `span`) decoupled from typographic styling.

---

## 4. Spacing, layout & shape rules

- **Spacing scale (`space`)**: `xs: 4 · sm: 8 · md: 12 · lg: 16 · xl: 20 · xxl: 28 · xxxl: 40` (px).
- **Horizontal padding**: `20 px` (`px-5`) on Home and Material List; `28 px` (`px-7`) on Material Detail and the Stand Finder route sheet for comfortable reading measure.
- **Touch targets**: Minimum **44 × 44 px** (`touch = 44`), using CSS `::after` hit-area expansion on compact visual pills (`Chip`, Home tags, `EN | NL | FR` radio buttons).
- **Sharp corners**: `border-radius: 0` everywhere except five OS/wireframe conventions:
  1. Toast notification pill (`rounded-full`)
  2. Route step badges (`26 × 26 px` circles)
  3. Carousel indicators (`7 px` dots expanding to `16 × 7 px` active pill)
  4. Bottom sheet grabber handle (`36 × 4 px` pill)
  5. Map reset target icon (`14 × 14 px` ring)

---

## 5. Component design principles

- **Primitives (`src/components/ui.tsx`)**: Stateless, token-driven building blocks (`AppText`, `Icon`, `Logo`, `IconButton`, `Chip`, `Tag`, `Button`, `ExampleBadge`, `Placeholder`, `Chevrons`).
- **`MaterialCard` (`src/components/material-card.tsx`)**: Uses a semantic `<article>` with a stretched `<Link>` overlay on the heading and a sibling `<IconButton>` for Scan & Pin—avoiding invalid nested `<button>`-inside-`<a>` markup while keeping the full card clickable.
- **`HomeField` / `WallField` (`src/components/home-field.tsx`, `wall-field.tsx`)**: Phone ports of the material wall particle system. Particle colours come from the real product photos (`particle-palettes.json`), never from invented colours. Particles are drawn like the wall: small lit spheres with normal (over) blending, dense and concentrated, not an additive glow. Home: four drifting forms in the lower half (the more colourful half of the photos), layered over the tags with `mix-blend-mode: lighten` so the white tags stay white and their labels take the particle colours; a tag tap gathers that subcategory's photos into a formation at the tag; the forms lean with the phone's tilt (up to 10 % of the screen width), always still rising. Overview header: occasional single fragments drifting corner to corner; a filter pick sends one at once.
- **`ImageCarousel` (`src/components/image-carousel.tsx`)**: Built on native CSS `scroll-snap-type: x mandatory` and `overscroll-behavior-x: contain` for authentic touch momentum, paired with accessible slide markers and `scrollend` announcements.
- **`IsoMap` (`src/components/iso-map.tsx`)**: Pure vector `<svg>` renderer separated from the floor-plan model in `src/data/venue.ts`.

---

## 6. Marking non-source content

| Component | Appearance | Used for |
|---|---|---|
| `<ExampleBadge label="…" />` | Uppercase `9 px` label inside a `1 px` dashed border | Illustrative regions (`Floor plan · mapped stand positions`) |
| `<Placeholder>…</Placeholder>` | Inline bold (700) white text | Illustrative values (`left into Hall 1`, `north aisle`) |

Map floor labels for unverified halls also include brackets (`HALL [1]`, `HALL [2]`). Never apply placeholder styling to real source data.

---

## 7. Interaction & animation guidelines

| Interaction | Implementation | Timing / Physics |
|---|---|---|
| Home ↔ Material List | Motion vertical sheet slide (`y: '100%' ↔ '0%'`) | `260 ms`, `[0.32, 0.72, 0, 1]` |
| List ↔ Detail ↔ Stand | Motion horizontal iOS push/pop (`x: '24%' ↔ '0%'`) | `260 ms`, `[0.32, 0.72, 0, 1]` |
| Detail Previous / Next | Motion cross-fade + component key reset | `160 ms` |
| Home particle cloud | `<canvas>` fade-in + 3-layer sine drift | `1.4 s` fade; `5.2 / 6.9 / 8.6 s` half-periods |
| Home welcome (`home-welcome.tsx`) | Only when opened from the wall's QR code, once per page load: `A@W TOUCH WALL` label, a two-line display title, two lines of body copy and one white `paper` button with `»»»` (accent on press). The tag web, line and chevrons wait underneath (`opacity: 0`, `inert`) and fade in after the tap. The tap also lets iOS ask for the motion sensor | `600 ms` rise in after `250 ms`, `300 ms` out, web `700 ms` fade |
| Home tilt (`tilt.ts`) | `deviceorientation`, relative to how the phone is held, low-passed. Tags lean by their depth (max `28 px`; tags near a screen edge at most depth `0.7`, so they never touch it), the line follows its tags, the particle forms lean further (`10 %` of the width, nearer layer). Frozen while a finger is down so a tag never slides from under it; iOS asks for the sensor on the welcome button (or a tap beside the tags), never on a tag | `14°` = full lean, `0.2 s` smoothing, rest position follows in `8 s` |
| Overview header bar | The «« / A@W bar scrolls up by its top margin while A@W shrinks to `65 %` and «« to `80 %` (centred) and a `bg` backdrop fades in, then sticks `56 px` tall; the filter line sticks right under it on `bg`, with a `16 px` fade over the cards | Linear with scroll over the bar's top margin (`≈ 42 px`) |
| Detail header tone | «« and A@W turn `ink` over a light photo (mean linear luminance of the photo's colour-grid cells under the header `> 0.4`); first photo only, other slides keep white | `300 ms` colour fade |
| Detail sticky header | Motion `useScroll` + `useTransform` opacity | Mapped across `[heroH - 140, heroH - 70]` |
| Stand map pan / zoom | `@use-gesture/react` 1:1 drag/pinch + Motion `animate` spring | `stiffness: 320, damping: 28` |
| Stand route drawer | `vaul` non-modal bottom sheet (`196px` / `388px` snap points) | Native Vaul cubic-bezier + drag physics |
| Toast feedback | Motion `AnimatePresence` fade + `12 px` rise | `180 ms` in, `1.8 s` hold, `240 ms` out |
| Touch wall feedback | The same toast, only when opened from the wall's QR code: *On the wall in zone 03* after every pick, *All zones busy, you're next* while queued (then the zone when it arrives), *Can't reach the wall* when a tap fails. Zone numbers are two digits, exactly as on the wall's zone tags. Leaving the wall (**All**) shows nothing. | Answer from the Worker, usually `< 500 ms` |
| Haptics | `navigator.vibrate` progressive enhancement via `tap()` | `8 ms` tick (`select`), `[12,30,18]` (`success`) |

All animations honour `prefers-reduced-motion: reduce`: route transitions become instant, smooth carousel scrolling switches to `auto`, Home ignores tilt, and the `<canvas>` particle field renders a single crisp static frame with no continuous `requestAnimationFrame` loop.

---

## 8. Responsive behaviour

- **Mobile viewport (`< 520 px`)**: `.app-shell` fills `100% × 100dvh` edge-to-edge, honouring `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` for iPhone notches and Home Indicators, with `overscroll-behavior: none` to prevent browser rubber-banding.
- **Compact mobile heights (`< 560 px` stage on Home / `< 720 px` viewport on Stand Finder)**:
  - Home uses the Figma frame (440 × 956) as its coordinate system: x scales with the width, y with the height, type and tag sizes with the smaller factor so rows keep their spacing on short screens. The tags keep the frame's look but are respaced: ten rows on a `66 px` rhythm, pairs and singles stepping left / right (one tag of each pair `8 px` off the row), all `40 px` high, at least `24 px` from the screen edges and `18 px` apart; the line runs through every tag and ends in the chevrons. Checked at 390 × 844 and 375 × 667 for overlaps and edges. Labels are the English source names, as in the frame.
  - On phones `html`, `body` and `#root` use `bg` (`#0A0A0C`), because Safari 26 colours its status bar and toolbar from that background while the page does not scroll.
  - Stand Finder tightens control gaps and sheet padding so the map remains spacious.
- **Desktop & tablet presentation (`>= 520 px`)**: `.app-shell` centers a `430 px`-wide mobile frame (`100dvh`) with hairline side borders over a `#050507` dark stage, preserving mobile proportions during laptop reviews and classroom projections.

---

## 9. Accessibility considerations

- **Landmarks & headings**: Every page exposes a `<main>`, logical `<h1>` / `<h2>` hierarchy, and labeled `<nav>` / `role="region"` containers.
- **Keyboard & focus**: `:focus-visible` renders a `2 px solid #FFFFFF` outline (`> 18:1` contrast on dark surfaces). The search input illuminates its full container border (`focus-within:border-paper`).
- **Colour independence (WCAG 1.4.1)**: Active carousel dots expand from `7 px` circles into `16 × 7 px` pills, active subcategories add a `2 px` bottom border, and completed route steps switch from numbers to check icons.
- **Contrast**: Body copy (`#E8ECEF` on `#0A0A0C`) exceeds `16:1`; secondary `muted` copy exceeds `7:1`.
- **Screen readers**: Live `role="status" aria-live="polite"` regions announce Scan & Pin and touch wall toasts and settled carousel slide changes.

---

## 10. Guidelines for future design changes

1. Update tokens in **both** `src/theme.ts` and `src/index.css` (`@theme`), then document the change here.
2. Keep the monochrome hierarchy intact; never add decorative gradients, rounded card corners, or extra accent colours.
3. Wrap any new illustrative or placeholder data in `<ExampleBadge>` or `<Placeholder>`.
4. Test both mobile touch (including compact `375 × 667` iPhone SE dimensions and German `DE` text length) and keyboard navigation before committing.
