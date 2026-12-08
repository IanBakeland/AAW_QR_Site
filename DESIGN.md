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
- The **Find on map** button on the detail page. User tests: the old *Find at 112* block read as a label; a full-width *Route to this stand* bar after it read as a banner. Now a small square button (`44 px` high, square corners like every tag and card) floating on the photo `12 px` above the panel, right-aligned with the white bracket: `accent` fill, a white map pin, *Find on map* (`bodyStrong`, bold; NL *Toon op plattegrond*, FR *Voir sur le plan*) and a small ↗ that says "this goes somewhere" (it nudges up-right on hover and press), and a soft dark shadow that lifts it off the photo. No stand number: the panel's *Stand 112* tag is right below. The whole button is one link to `/stand/:stand?from=`; hover lightens it and deepens the shadow, a press darkens and shrinks it (`0.96`) and flattens the shadow. The photo dots sit above it. The stand finder opens with *ROUTE TO* over the stand as its heading
- The **Scan & Pin** link on the detail page: a plain `accent` block (the site's action colour, like *Find on map*, without a decorative bar; a press shrinks it to `0.98`), `Scan & Pin` in bold, `ARCHITECT@WORK WEBSITE` as a `label`, and the box-with-arrow glyph for "leaves the site" (*Find on map*'s pin stays in-app). It opens the exhibitor's `pinUrl` in a new tab; no pinned state is faked
- The **stand row** in search results (*SALTO SYSTEMS / Stand 71 · Find on map*): the same action as *Find on map*, so the same `accent` block, pin and ↗; one link to `/stand/:stand`
- The search field's focus frame and caret (the typing place, like a focused input on the A@W site)
- `<Placeholder>` bold white non-source values
- Brand `>>>` chevrons on the wayfinding link
- Active subcategory underline, `"Read more"` toggle, and `:active` press state on Home tags
- The visitor's pick on the wall glyph and the wall notice frame, **only** when a wall has the pick; the selection frame in the phone → wall demonstration

Primary action buttons are always white (`paper`), never blue.

### Material group colours (`materialColors`)

Used **only as small visual markers**: 7 px chip dots, 6 px Home tag dots, 3 px bottom bars on photography, and canvas particles. Never used for text or large backgrounds.

| Token | Value | Product group (`CategorieEN`) | Architectural reference |
|---|---|---|---|
| `sand` | `#CBB89D` | Interior finishing | Interior surfaces |
| `amber` | `#D9A35B` | Building systems | Energy & technical systems |
| `redOchre` | `#B4664A` | Carcass, building envelope | Facade & structure |
| `cerulean` | `#8FD3E0` | Software & Digital Services | Openings & sky |

### Venue map palette (`mapColors`)

Flat black & white, no outlines or borders anywhere on the stand finder. Hall floors `#161616`, gallery / entrance / bars `#1F1F1F`, feature zones and seminar room `#262626`. The green zones are the plan's one other colour: low planters in muted green (`#4F8A5B` top, `#3C6B46` / `#2E5236` sides; 2D: green tiles), so they read at a glance as on the organiser's plan. Stands are a white 3D system: `#FFFFFF` top with `#D6D6D6` / `#AFAFAF` shaded sides (2D: white tiles). The target stand is accent blue (`#0072B6` top, `#005A90` / `#00466F` sides). Motion: stands grow in subtly (scale 0.9 → 1, staggered back to front) when the map appears, then the target stand turns blue and rises a little. The map is the page: the «« / A@W bar is drawn as when it is stuck on the overview (`--brand-shrink: 1`, `10 px` from the top), then *ROUTE TO* (`label`) over *Stand N* (`display`) with the exhibitor (`exhibitor`, one line) beside it. The route sheet starts closed: one row, *ROUTE DESCRIPTION* (`title`) over *3 steps from the touch wall* (`body`), no arrow; a tap on the row opens and closes the steps, like a pull on the sheet (the handle still cycles to *More at stand N*). Opening the steps scales the map into the space left above the sheet (centre origin, then up by half the extra cover), so the whole route stays in view; the steps are `16/21 px` regular (400, not the light body weight, which read as a second font next to the bold route values) in white, centred on `28 px` number squares. Two landmarks from the organiser's floor plan stand across the bridge ends as flat `feature` planes (3D: upright; 2D: a thin strip): the touch wall at the Hall 5 entrance, with ~90 tiny dots in real photo colours drifting up (CSS `wall-dot`, still with reduced motion), and the portal at the Hall 4 end, just in front of the green zones (on their bridge side, as on the organiser's plan): a much simplified version of the LED portal in `aaw-virtual-demo` (a box tunnel: dark fronts reaching beyond the opening, a white light line round the near opening, a roof, and the photo-coloured dots on the inner LED wall you see through it; in 2D two dotted strips and two floor lines). The portal carries no name on the map. Routes start at the touch wall (visitors scan its QR code there): a short *You are here* tag sits left of the dot over the empty bridge, so it stays clear of Hall 5's stands; the wall itself is named *TOUCH WALL* in the hall-label style (over its top edge in 3D, on the empty floor just north of the bridge's end in 2D). A minimal light "Floor plan" label sits top-right of the map, above a square `3D | 2D` segmented switch (white `1 px` frame on ink; the white block slides to the chosen view, `3D` / `2D` in `label` type). No other map buttons: zoom and pan are touch only (pinch, drag); the route sheet's third snap shows "More at stand N" with the small cards. With nothing below them, the route steps spread evenly over the open sheet instead of bunching at the top. The map frames the route and both tags (*Stand N*, *You are here*) on the whole stage left of the `3D | 2D` switch (`124 px`), so the stand's tag never sits under the switch (`MAP_INSET` in `stand-finder.tsx`).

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
| `bodyLg` | 16 px / 23 px | 300 | — | Detail description (lead and a list's intro line at 500, list items with a 5 px accent square, 12 px between blocks), pin button label (bold) |
| `tag` | 12 px / 14 px | 700 | — | Detail tags, subcategory chips |
| `tagLg` | 14 px / 16 px | 700 | — | Card tags, product-group chips |

All text renders through `<AppText variant="…" as="…">` to keep semantic HTML (`h1`, `h2`, `p`, `span`) decoupled from typographic styling.

---

## 4. Spacing, layout & shape rules

- **Spacing scale (`space`)**: `xs: 4 · sm: 8 · md: 12 · lg: 16 · xl: 20 · xxl: 28 · xxxl: 40` (px).
- **Horizontal padding**: `20 px` (`px-5`) on Home and Material List; `28 px` (`px-7`) on Material Detail and the Stand Finder route sheet for comfortable reading measure.
- **Touch targets**: Minimum **44 × 44 px** (`touch = 44`), using CSS `::after` hit-area expansion on compact visual pills (`Chip`, Home tags `34 → 44 px`, photo dots `24 → 44 px`); a chip is at least `44 px` wide (*All*). The sheet grabber is a `44 px` tap area around its `4 px` bar.
- **Sharp corners**: `border-radius: 0` everywhere except five OS/wireframe conventions:
  1. Toast notification pill (`rounded-full`)
  2. Route step badges (`26 × 26 px` circles)
  3. Carousel indicators (`7 px` dots expanding to `16 × 7 px` active pill)
  4. Bottom sheet grabber handle (`36 × 4 px` pill)
  5. Map reset target icon (`14 × 14 px` ring)

---

## 5. Component design principles

- **Primitives (`src/components/ui.tsx`)**: Stateless, token-driven building blocks (`AppText`, `Icon`, `Logo`, `IconButton`, `Chip`, `Tag`, `Button`, `ExampleBadge`, `Placeholder`, `Chevrons`).
- **`MaterialCard` (`src/components/material-card.tsx`)**: Uses a semantic `<article>` with a stretched `<Link>` overlay on the heading, so the full card is clickable without wrapping it in `<a>`. Scan & Pin lives on the detail page only.
- **`HomeField` / `WallField` (`src/components/home-field.tsx`, `wall-field.tsx`)**: Phone ports of the material wall particle system. Particle colours come from the real product photos (`particle-palettes.json`), never from invented colours. Particles are drawn like the wall: small lit spheres with normal (over) blending, dense and concentrated, not an additive glow. Home: four drifting forms in the lower half, from the photos with real bright colour (`vivid` in `wall-particles.ts`: at least 5 % bright, saturated, non-brown cells; 23 of the 214 photos now, the more colourful half as fallback), their colours lifted `1.45×` away from grey and their white / grey / dark-brown particles faded to `30 %`, so the coloured ones carry the cloud and the site feels colourful (the wall itself keeps the plain grade), layered over the tags with `mix-blend-mode: lighten` so the white tags stay white and their labels take the particle colours; a tag opens the overview at once (no wait for an animation); with a mouse, hovering a tag gathers that subcategory's photos into a formation at it; the forms lean with the phone's tilt (up to 10 % of the screen width), always still rising. Overview header: occasional single fragments drifting corner to corner; a filter pick sends one at once.
- **Search (`SearchField`, `StandRow` in `src/pages/material-list.tsx`)**: No new screen and no extra height: a `42 px` square magnifier opens the field in the place of the filter line, and *Cancel* brings the line, the heading and the filters back. While searching the heading band leaves, so the field sits right under the bar and the results get the screen above the keyboard. Results reuse `MaterialCard` (`sm`) and the existing count label; dragging the results closes the keyboard, Enter closes it too, Escape cancels. The input is `16 px` (iOS does not zoom), `type="search"` with the search key, no autocorrect. `search()` in `src/data/index.ts` returns only items and stands from the data, never suggestions.
- **`ImageCarousel` (`src/components/image-carousel.tsx`)**: Built on native CSS `scroll-snap-type: x mandatory` and `overscroll-behavior-x: contain` for authentic touch momentum, paired with accessible slide markers and `scrollend` announcements.
- **`IsoMap` (`src/components/iso-map.tsx`)**: Pure vector `<svg>` renderer separated from the floor-plan model in `src/data/venue.ts`.

---

## 6. Marking non-source content

| Component | Appearance | Used for |
|---|---|---|
| `<ExampleBadge label="…" />` | Uppercase `9 px` label inside a `1 px` dashed border | Illustrative regions (`Floor plan · mapped stand positions`) |
| `<Placeholder>…</Placeholder>` | Inline bold (700) white text | Illustrative values (`back across the bridge into Hall 4`, `north aisle`) |

Map floor labels for unverified halls also include brackets (`HALL [4]` left, `HALL [5]` right). Never apply placeholder styling to real source data.

---

## 7. Interaction & animation guidelines

| Interaction | Implementation | Timing / Physics |
|---|---|---|
| Home ↔ Material List | Motion vertical sheet slide (`y: '100%' ↔ '0%'`) | `260 ms`, `[0.32, 0.72, 0, 1]` |
| List ↔ Detail ↔ Stand | Motion horizontal iOS push/pop (`x: '24%' ↔ '0%'`) | `260 ms`, `[0.32, 0.72, 0, 1]` |
| Detail Previous / Next | Motion cross-fade + component key reset | `160 ms` |
| Home particle cloud | `<canvas>` fade-in + 3-layer sine drift | `1.4 s` fade; `5.2 / 6.9 / 8.6 s` half-periods |
| Home welcome (`home-welcome.tsx`) | Only when opened from the wall's QR code: once per tab (`sessionStorage`), again after 20 min. it fills the screen under the header: the phone → wall demonstration (WallDemo, §7.1) with its three step words on top (its canvas edges masked out, so it blends into the particle cloud instead of sitting in a dark box); in the middle of the free space, on a soft dark radial halo (no box), a small accent square + `LINKED TO THE TOUCH WALL` label, a two-line display title (`36 px`, `text-wrap: balance`) and the body copy; at the bottom, in thumb reach above the home indicator, one full-width white `paper` button, label left and `»»»` right (accent and `0.98` on press). The tag web, line and chevrons wait underneath (`opacity: 0`, `inert`) and fade in after the tap. The tap also lets iOS ask for the motion sensor | `600 ms` rise in after `250 ms`, `300 ms` out, web `700 ms` fade |
| Home tilt (`tilt.ts`) | `deviceorientation`, relative to how the phone is held, low-passed. Tags lean by their depth (max `28 px`; tags near a screen edge at most depth `0.7`, so they never touch it), the line follows its tags, the particle forms lean further (`10 %` of the width, nearer layer). Frozen while a finger is down so a tag never slides from under it; iOS asks for the sensor on the welcome button (or a tap beside the tags), never on a tag | `14°` = full lean, `0.2 s` smoothing, rest position follows in `8 s` |
| Overview header bar | The «« / A@W bar scrolls up by its top margin while A@W shrinks to `65 %` and «« to `80 %` (centred) and a `bg` backdrop fades in, then sticks `56 px` tall; the filter line sticks right under it on `bg`, with a `16 px` fade over the cards | Linear with scroll over the bar's top margin (`≈ 42 px`) |
| Detail header tone | «« and A@W turn `ink` over a light photo (mean linear luminance of the photo's colour-grid cells under the header `> 0.4`); first photo only, other slides keep white | `300 ms` colour fade |
| Detail sticky header | Motion `useScroll` + `useTransform` opacity | Mapped across `[heroH - 140, heroH - 70]` |
| Stand map pan / zoom | `@use-gesture/react` 1:1 drag/pinch; a flick glides on (release speed × `110 ms`, at most `140 px`, within the pan limits) and eases out; a new touch stops it where it is. The wall dots pause while a finger moves the plan (`.map-moving`): the plan is one large SVG and every moving dot is a repaint in it | glide `500 ms`, `[0.25, 1, 0.5, 1]`; none with reduced motion |
| Stand map 3D ↔ 2D | The new plan fades in (opacity only, set before paint so it never flashes); the white block of the switch slides (`snappy` spring) | `200 ms` ease-out |
| Target stand rise | Its own small component (`Rising` in `iso-map.tsx`), so the spring re-renders three polygons per frame, not the whole map | `stiffness: 170, damping: 16`, after `850 ms` |
| Stand route drawer | `vaul` non-modal bottom sheet (`116px` / `304px` / 84 % snap points); while it is at `304px` the map lifts by half the extra height (spring), so the blue stand stays visible above it | Native Vaul cubic-bezier + drag physics |
| Toast feedback | Motion `AnimatePresence` fade + `12 px` rise | `180 ms` in, `1.8 s` hold, `240 ms` out |
| Touch wall link | See §7.1 | Answer from the Worker, usually `< 500 ms` |

### 7.0 Motion system

One set of timings (`motionTokens` in `src/theme.ts`; in CSS Tailwind's `duration-*` and `ease-ios` from `index.css`). Animate `transform` and `opacity` only; never animate layout.

| Token | Value | For |
|---|---|---|
| `tap` | `100 ms` (`duration-100`) | Press feedback: `active:opacity-60…80`, buttons with a fill `active:scale-[0.98]`. Applied on touch-down, no delay |
| `ui` | `200 ms` | Small state changes: 3D ↔ 2D, Previous / Next cross-fade, colour changes (`150–300 ms` for colour) |
| `panel` | `260 ms` | Screen push / pop and sheet slides |
| `ease` | `[0.32, 0.72, 0, 1]` (`ease-ios`) | Screens and sheets: the iOS navigation curve |
| `snappy` | spring `520 / 40` | A selection indicator that moves (3D/2D block, filter chips reordering): fast, no overshoot |
| `settle` | spring `320 / 34` | Something large settling into place (the map under the route sheet) |

Controls (`button`, `[role=button]`, links) are not text-selectable, show no iOS long-press callout and use `touch-action: manipulation` (no double-tap-zoom wait); body text stays selectable. Scroll-linked effects write at most once per frame (`requestAnimationFrame`), reading layout before writing. Ambient fades (particles `700 ms–1.4 s`) are deliberately slower: they are atmosphere, not feedback.
| Haptics | `navigator.vibrate` progressive enhancement via `tap()` | `8 ms` tick (`select`), `[12,30,18]` (`success`) |

### 7.1 Touch wall link (`wall-status.tsx`, `wall-intro.tsx`)

User tests showed visitors did not see that the site steers the wall, and that *zone 03* meant
nothing to them. Principle: show, don't tell. One flow, one visual language, only when the site
was opened from the wall's QR code (nothing changes without `?room=`):

1. **Welcome demonstration** on Home, one screen, the button there from the start (skip = start): a phone whose screen shows a real product photo as particles is selected (accent frame), its particles arc over to a plane of the wall and settle into a formation there, like a pick forms on the wall. About 2.8 s, then 3.5 s of calm breathing and the loop stops; tap it to play again. Three step words under it light up with it (`01 CHOOSE · 02 SEND · 03 SEE IT ON THE WALL`, brandbook index style); then *Your picks shape the wall* and one line. The words only name what the animation shows.
2. **Hint, once, where picking starts**: Home's intro becomes *Find a material and watch it appear on the touch wall*; the overview shows one `bodyStrong` line in full white under *Innovations*, with a soft dark text shadow because it sits on the drifting particles (a `small` `muted` line was unreadable there). Never on every card. **Only a material steers the wall**: opening an innovation sends it; Home tags and filter chips only browse, and a Home tag opens the overview at once (it used to wait 1.1 s for particles rising "to the wall"). Visitors read a category on the wall as "not mine".
3. **First material → WallInfo**: the first innovation that reaches a place opens WallInfo (4) by itself instead of the notice, so the visitor sees their own material fly to their own place right when it matters. Once per visitor: `sessionStorage`, reset with the welcome.
4. **Every later pick → notice** at the bottom (thumb zone): a black card with a `1 px` hairline (the brandbook's *Code* frame), the wall glyph, *what* was picked as the wall writes it (`label`, English source name or product title), *where* it is (`bodyStrong`: *Now on the wall, left*) and the brand `>>>` chevrons. While sending, the pick glides into the glyph and the chevrons pulse; the frame and chevrons turn `accent` only when a wall has the pick. Stays `2.6 s` after the answer, never stacks.
5. **Header indicator**, right of A@W (`BrandHeader`, and at the same spot on Home), built as the mirror of the `«««` on the left so the header balances: the same `64 × 44` column, centred `76 px` from the edge (where the `«««` is centred), the wall glyph (`26 px`, `1.4` stroke to sit with the bold chevrons) on top and the place (*LEFT*) or the state below in `9 px` `label` caps. A long label wraps to two lines inside the column (*TOUCH / WALL*, *UITERST / RECHTS*), so the right side never grows wider than the left and never reaches the wordmark, also at `320 px`. Tap = **WallInfo**: the same demonstration with the visitor's **own** pick (its photo colours) at its **own** place, the welcome copy and the current status. Escape / scrim / button close it.

**Places, not zones**: the wall has six places for phones (TouchWall `ZONE_SLOTS`), named by where they sit across the image: *far left, left, centre, centre right, right, far right* (`wallPlaces`, slot order, TouchWall `ZONE_PLACES`). The wall's tag shows the pick's name, the phone says where: together they find it. **Wall glyph**: the wall as an 8 : 5 card (brandbook 06 · Cards); the pick is a small card at its real place. **Demonstration**: one plane in the brand's card perspective (`16°`), thin white outlines, the wall's particle language (`wall-particles.ts`: photo colour grids, formationPoint, lit-sphere sprite), 520 + 900 particles on a 300 × 190 canvas, drawn on the CPU only for those few seconds. It is a demonstration, never a live preview: the site does not see the wall's image.

**At the LED portal** (opened from the portal's QR code, `here === 'portal'`): the demonstration flies into the portal instead, drawn without its roof, seen straight into the opening: its two LED walls in perspective (white outlines) and the floor between them (`0.45` opacity). With the roof it read as a box you could look into from either side. The pick forms on its left or right LED wall in perspective, as the portal splits the wall image (`portalPoint()` in `wall-intro.tsx`: left half on the left wall front to back, right half on the right wall back to front). The portal has its own places, three per LED wall (TouchWall `portal.slots`, copied in `WALL_PLACES` when `here === 'portal'`). The welcome forms on the left wall halfway in (place 0). The header glyph is the same two walls and floor, with the pick on its wall. Copy: *See it in the portal*, *Your picks shape the portal*, places *Left, middle* … *Right, back*.

**Honest states** (from real Worker answers only, `wall-link.ts`):

| Answer | Indicator | Sentence | Colour |
|---|---|---|---|
| no pick yet / place expired | `TOUCH WALL` | Nothing picked yet | outline |
| request on its way | `SENDING` | Sending to the wall… | pick gliding in |
| place, `walls > 0` | `LEFT` | Now on the wall, left | `accent` pick + frame |
| place, `walls` missing (older Worker) | `LEFT` | Sent to the wall, left | white pick |
| place, `walls = 0` | `WALL OFF` | Sent, but the wall isn't connected right now | dimmed |
| all six places taken | `NEXT IN LINE` | The wall is full, you're next | dashed outline |
| no answer | `OFFLINE` | Can't reach the wall | dimmed |

"On the wall" means the server wrote the pick to at least one connected wall before it answered; the site cannot see the pixels. The wall does not confirm what it drew.

**Checking it with visitors** (people who never saw the installation, no explanation): scan the QR code; say what the site is connected to; say what the animation shows; browse; open a material (the panel opens by itself); say in their own words what happens on the wall and where to look; keep browsing without help. Watch whether they get it without reading. Success = understanding, not whether they like the look.

All animations honour `prefers-reduced-motion: reduce`: route transitions become instant, smooth carousel scrolling switches to `auto`, Home ignores tilt, Home's `»»»` to all innovations stands still (otherwise a wave runs down its three chevrons every `2.2 s`, each dipping `4 px`, CSS `scroll-cue`: "there is more below"); scrolling down does what the `»»»` does: a swipe up (`> 50 px`, mostly vertical), a wheel or trackpad scroll down (`> 60 px` within `250 ms`), or `↓` / `PageDown` / `Space` opens all innovations, which slide up from below (Home is one fixed screen, phones block native scroll there for edge to edge), and the `<canvas>` particle field renders a single crisp static frame with no continuous `requestAnimationFrame` loop.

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
- **Keyboard & focus**: `:focus-visible` renders a `2 px solid #FFFFFF` outline (`> 18:1` contrast on dark surfaces). The search input shows focus on its frame instead (`focus-within:border-accent` plus a 1 px inset accent shadow), so it has no double ring.
- **Colour independence (WCAG 1.4.1)**: Active carousel dots expand from `7 px` circles into `16 × 7 px` pills, active subcategories add a `2 px` bottom border, and completed route steps switch from numbers to check icons.
- **Contrast**: Body copy (`#E8ECEF` on `#0A0A0C`) exceeds `16:1`; secondary `muted` copy exceeds `7:1`.
- **Screen readers**: Live `role="status" aria-live="polite"` regions announce toasts, the touch wall notice and settled carousel slide changes. The wall indicator's label reads the full status sentence; WallInfo is a labelled `dialog`.

---

## 10. Guidelines for future design changes

1. Update tokens in **both** `src/theme.ts` and `src/index.css` (`@theme`), then document the change here.
2. Keep the monochrome hierarchy intact; never add decorative gradients, rounded card corners, or extra accent colours.
3. Wrap any new illustrative or placeholder data in `<ExampleBadge>` or `<Placeholder>`.
4. Test both mobile touch (including compact `375 × 667` iPhone SE dimensions and German `DE` text length) and keyboard navigation before committing.
