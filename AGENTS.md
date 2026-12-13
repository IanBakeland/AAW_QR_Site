# AGENTS.md — Architect@Work QR Mobile Web App

Central instruction guide for AI coding agents and human contributors working on `AAW_QR_Site`. Read this document and [`DESIGN.md`](DESIGN.md) before modifying any code. [`README.md`](README.md) explains the broader context and architectural rationale.

---

## 1. Project overview

`AAW_QR_Site` is the **mobile website** edition of the Architect@Work (A@W) visitor prototype. Visitors scan a QR code at the exhibition to browse the real **A@W Frankfurt 2026** innovations export (214 innovations from 142 exhibitors across 4 product groups and 25 subcategories), pin them on the exhibitor's Scan & Pin page (the export's `pinUrl`), and navigate to exhibitor stands. The QR code on the A@W touch wall ([TouchWall](https://github.com/IanBakeland/TouchWall)) opens this site with `?room=<code>`; then every innovation the visitor opens also forms in their own place on that wall while its page is open, and leaves the wall when the visitor leaves the page (categories only browse) (`src/state/wall-link.ts`). The LED portal's printed code adds its own room and `&at=portal` (`src/state/qr-link.ts`): then the portal plays the wall's part, on the map, in routes and in every text (`PORTAL_COPY` in `src/data/i18n.ts`).

### Non-negotiable rules (in priority order)

1. **Zero invented product facts.** Every exhibitor, title, description, category, subcategory, stand number, image, and Scan & Pin URL comes strictly from `data/source/innovations.xlsx` via `src/data/innovations.json`.
2. **Honest markers on illustrative content.** Anything not in the Excel export must be visibly marked with `<ExampleBadge />` (whole areas) or `<Placeholder>` (bold white for inline values).
   **One known exception, at the client's request:** the country flag on the detail page is a stand-in (`exampleCountry()` in `src/data/index.ts`: Benelux or France from a hash of the exhibitor's name) and shows without a marker. Replace it with a real `Country` column in the export as soon as there is one; do not add more unmarked stand-ins.
3. **App-grade mobile web feel.** Keep `100dvh` viewport locking, safe-area insets, 60–120 fps GPU/Canvas animations, and zero dead buttons.
4. **Strict A@W visual identity.** Follow the monochrome + Belgium-blue `#0072B6` brand system in [`DESIGN.md`](DESIGN.md).

---

## 2. Technology stack

| Layer | Technology | Notes |
|---|---|---|
| Build & Bundler | Vite 8 (Rolldown) | Chunk-split into `index`, `innovations-data`, `react-vendor`, `motion`, and lazy `stand-finder` |
| UI Runtime | React 19.3 + TypeScript (`strict: true`) | Functional components, strict types, zero `any` |
| Routing | React Router v8 (`BrowserRouter`) | Client-side routes + `public/_redirects` SPA fallback |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) + `src/theme.ts` | CSS `@theme` custom properties synced 1:1 with `src/theme.ts` |
| Motion & Scroll | `motion` (`motion/react`) | Directional route transitions, toast, scroll-linked header, map springs |
| Map Gestures | `@use-gesture/react` | 1-finger drag, 2-finger pinch-to-zoom, and desktop wheel zoom |
| Bottom Sheet | `vaul` | Non-modal 2-snap-point route drawer mounted inside `.app-shell` |
| Particle Cloud | HTML5 `<canvas>` | Retina DPR-scaled 3-layer sine drift, zero DOM overhead |
| Data Pipeline | Python 3 + `openpyxl` | `scripts/import-excel.py` compiles `.xlsx` → `src/data/innovations.json`; `scripts/import-wall-ids.py` builds `src/data/wall-ids.json` from the wall's `photos.csv` |
| Touch wall link | `fetch` → TouchWall's Cloudflare Worker | `GET api/product|ping|tilt` with room + session id; the wall gets the zones over SSE. Answers carry `walls` (walls listening) on Workers deployed after TouchWall `hub.js` added it. No SDK, no new backend |

---

## 3. Commands

```bash
npm install          # Install dependencies
npm run dev          # Start local Vite dev server
npm run check        # Run tsc --noEmit && eslint . (MUST pass with 0 errors before committing)
npm run build        # Typecheck + build production bundle in dist/
npm run preview      # Serve production dist/ locally
npm run import-data  # Regenerate src/data/innovations.json from data/source/innovations.xlsx
npm run import-palettes  # Regenerate src/data/particle-palettes.json from the wall project's photos (macOS sips)
npm run import-wall-ids  # Regenerate src/data/wall-ids.json from ../TouchWall/public/photos/photos.csv (fails on any miss)
```

---

## 4. Project architecture & folder structure

```text
.
├── AGENTS.md                     # Central rules for AI agents & contributors (you are here)
├── DESIGN.md                     # Brand tokens, visual rules, responsive & a11y guidelines
├── README.md                     # Main project documentation
├── index.html                    # Mobile viewport, meta tags, dark theme-color
├── vite.config.ts                # Tailwind v4, Rolldown chunking
├── tsconfig.json                 # Strict TypeScript + @/* alias
├── eslint.config.js              # Flat ESLint + typescript-eslint + react-hooks v7
├── public/
│   ├── _redirects                # Static host SPA fallback (/* /index.html 200)
│   ├── favicon.png               # Browser tab icon
│   └── icons/                    # Apple touch icon
├── data/source/
│   ├── innovations.xlsx          # Single source of truth for exhibition content (committed)
│   └── brandbook-2024.pdf        # Client brand guidelines (local only, git-ignored)
├── scripts/
│   ├── import-excel.py           # Converts innovations.xlsx → src/data/innovations.json
│   ├── extract-palettes.py       # Wall photos → 8×8 colour grid per innovation (particle-palettes.json)
│   └── import-wall-ids.py        # Wall photos.csv → wall-ids.json (the wall's group / photo id per item)
└── src/
    ├── main.tsx                  # React root mount
    ├── app.tsx                   # BrowserRouter, .app-shell, AppStateProvider, AnimatedRoutes
    ├── index.css                 # Tailwind @theme tokens, 100dvh shell, carousel & deferred CSS
    ├── theme.ts                  # Typed design tokens: colors, materialColors, mapColors, space, type
    ├── assets/vertiko-livingwall-plus.webp  # The wall's cut-out (TouchWall photos/cutout/047), the welcome's product
    ├── data/
    │   ├── innovations.json      # GENERATED — never edit by hand
    │   ├── particle-palettes.json # GENERATED — photo colour grids for WallField (lazy-loaded)
    │   ├── wall-ids.json         # GENERATED — subcategory → wall group id, innovation → wall photo id
    │   ├── index.ts              # Types, O(1) lookup Maps, search haystacks, edition parser
    │   └── venue.ts              # Illustrative 2-hall floor plan, pre-sorted booths, standRouteInfo()
    ├── state/
    │   ├── app-state.tsx         # Session context (lang, results, toast, wall), tap(), navigateBack()
    │   ├── qr-link.ts            # What the scanned QR code says: room, at the wall or the portal (no imports)
    │   └── wall-link.ts          # Touch wall link: room + session id, product / ping / clear on leaving, queue retry
    ├── components/
    │   ├── ui.tsx                # AppText, Icon, Chip, Tag, Button,
    │   │                         #   ExampleBadge, Placeholder, chevrons, BrandHeader
    │   ├── material-card.tsx     # Memoized list card with stretched Link & deferred rendering
    │   ├── home-welcome.tsx      # Welcome on Home (wall QR, once per tab / 20 min): cloud → product → text → button; a tap skips; the button unlocks tilt on iOS
    │   ├── wall-status.tsx       # Touch wall link UI: glyph + the notice after a pick (DESIGN §7.1)
    │   ├── tilt.ts               # Phone tilt for Home (deviceorientation, relative, smoothed, iOS prompt)
    │   ├── wall-particles.ts     # Shared wall port: shader hash/noise, photo colour library, formationPoint, noise grid, lit-sphere + glow (TouchWall glow.wgsl) sprites
    │   ├── home-field.tsx        # Home cloud: live wall port behind the tags, tag hover = filter event
    │   ├── wall-field.tsx        # Live canvas port of the material wall in the overview header (photo colours, filter events)
    │   ├── image-carousel.tsx    # Native CSS scroll-snap hero gallery with scrollend sync
    │   └── iso-map.tsx           # Memoized 3D/2D SVG venue map renderer
    └── pages/
        ├── home.tsx              # / — Figma home frame: wordmark, tag network, wall cloud (English only)
        ├── material-list.tsx     # /materials — Search, group/subcategory filters, card list
        ├── material-detail.tsx   # /materials/:id — Carousel, pin, stand link, pager (language follows the phone)
        └── stand-finder.tsx      # /stand/:stand — Pinch-zoom map + Vaul route sheet
```

### Rules for adding new code

| Adding… | Put it in… |
|---|---|
| A new route / screen | `src/pages/<kebab-name>.tsx`, then register the `<Route>` and `routeDepth()` in `src/app.tsx` |
| A shared primitive or icon | `src/components/ui.tsx` |
| A complex feature component | `src/components/<kebab-name>.tsx` |
| A data lookup or derived index | `src/data/index.ts` (keep lookups O(1) via module-load `Map`s) |
| Venue geometry or routing | `src/data/venue.ts` |
| Cross-page session state | `src/state/app-state.tsx` |
| Something a visitor's pick should do on the touch wall | Only materials reach the wall: `wall.showInnovation()` from `useAppState()` (material-detail). Categories and filters never send |
| A colour, spacing, or type token | Both `src/theme.ts` and `@theme` in `src/index.css`, and document in `DESIGN.md` |

---

## 5. Coding & naming conventions

- **File names**: `kebab-case.ts` / `kebab-case.tsx` for all source files.
- **Exports**: Named `PascalCase` exports for components and pages (`HomePage`, `MaterialCard`). Exception: `StandFinderPage` is mapped to `default` inside `src/app.tsx`'s `React.lazy` loader.
- **Imports**: Always use `@/` for cross-folder imports (`@/components/ui`, `@/data`, `@/theme`). Use `import type` for type-only imports.
- **HTML semantics & accessibility**:
  - Use `<Link>` (`<a>` with `href`) for navigation and `<button type="button">` for in-page actions.
  - **Never nest `<button>` inside `<a>`**. In cards (`MaterialCard`), use a stretched `after:absolute after:inset-0` overlay on the title `<Link>` inside a `relative` `<article>` so sibling action buttons remain valid HTML5.
  - Never remove `:focus-visible` outlines without providing a >= 3:1 contrast replacement (e.g. `focus-within:border-paper` on the search field).
  - Every icon-only button requires an explicit `aria-label`.
- **React 19 & Hooks rules**:
  - `eslint-plugin-react-hooks` v7 enforces `react-hooks/refs`: **never read or mutate `ref.current` during render**. Read/write refs only inside effects and event handlers, or derive render-time state via `useState`.
- **QR-safe back navigation**:
  - Always use `navigateBack(navigate, fallbackPath)` from `@/state/app-state` instead of `navigate(-1)` or `window.history.length > 1`. A visitor arriving directly on `/materials/:id` from a QR scanner may have `window.history.length > 1` from earlier tabs; `navigateBack` checks React Router's `history.state.idx > 0` so Back stays inside the app.

---

## 6. Important technical constraints & decisions to respect

1. **Content integrity**: Do not edit `src/data/innovations.json` by hand, rewrite truncated titles, or invent exhibitor details. Modify `scripts/import-excel.py` or `data/source/innovations.xlsx` and run `npm run import-data`.
2. **No client persistence**: Session state (`lang`, `results`) intentionally resets on page reload so client demos and shared exhibition test phones start clean. Do not add `localStorage` or `IndexedDB` state persistence unless explicitly requested. The exceptions are the touch wall link: the wall's (or portal's) room code, whether it was the portal's, and an anonymous session id (`qr-link.ts`, `wall-link.ts`) and the time the welcome was dismissed (`home-welcome.tsx`) live in `sessionStorage` (per tab), because in-app navigation drops `?room=`, a reload must keep the visitor's zone, and a returning visitor should not get the welcome again.
3. **Vaul drawer snap math**: `vaul` computes pixel `snapPoints` against `container.clientHeight` (`translate3d(0, containerHeight - snapPx, 0)`). Keep `Drawer.Content` at `h-full` with its inner wrapper sized to the active snap height (`EXPANDED_SNAP` / `COLLAPSED_SNAP`), and always pass `container={portalContainer}` so the drawer stays inside `.app-shell` on desktop screens.
4. **Canvas over SVG for particles**: `HomeField` and `WallField` are phone ports of the wall installation (ThreeToTouchDesigner `particles.wgsl`). Keep them on one HTML5 `<canvas>` with the wall's sprites (lit sphere; TouchWall's soft glow on Home) drawn with normal (over) blending into one ImageData (`dot()`), noise baked into coarse `NoiseGrid`s per frame, a `visibilitychange` pause and `prefers-reduced-motion` still frame—no DOM/SVG particles, no WebGPU requirement.
5. **Below-the-fold list performance**: Keep `.card-deferred` (`content-visibility: auto; contain-intrinsic-size: auto none auto 215px`) and `loading="lazy"` restricted to cards at `index >= 6`; keep `index === 0` eager with `fetchPriority="high"`.

---

6. **Touch wall protocol belongs to TouchWall**: the routes, the `{ slot, group, product, walls }` answer, the room pattern (`^[A-Za-z0-9_-]{8,64}$`) and the 30 s ping come from TouchWall's `server/hub.js`, `server/zoneSessions.js`, `worker/index.js` and `src/shared/config.js`. Change them there first; never send anything the Worker does not validate. Do not deploy or change the Worker from this repo (it is shared with ThreeToTouchDesigner).
7. **No zone numbers for visitors**: say *where* (`wallPlaces`, from TouchWall's `ZONE_PLACES` / `ZONE_SLOTS`, or its `portal.slots` at the portal, copied in `WALL_PLACES`) and *what* (the name the wall shows). Change the places with TouchWall.
   **Never claim more than the answer says**: the wall UI (`wall-status.tsx`) shows *on the wall* only when the answer's `walls > 0`; a missing `walls` means *sent*, `walls = 0` means the wall is not connected. No timers or guesses stand in for an answer.
8. **Wall ids are generated, never hand-edited**: rerun `npm run import-wall-ids` when the Excel export or the wall's photos change. Wall calls happen on taps only, so Back never wipes a visitor's zone; answers overtaken by a newer tap are ignored.
9. **Edge to edge on phones**: `html.edge` (set in `app.tsx`) scrolls the document by 62 px so Safari 26 draws behind its bars. A new page's `<main>` gets `edge-stage`, its scroller `edge-scroll` or its top / bottom element a bleed (README §8); the resting layout must stay where it is without edge mode. Never let the document itself scroll with a swipe.

## 7. Quality checklist (Definition of Done)

Before considering any task complete:

1. `npm run check` passes with **0 TypeScript errors and 0 ESLint errors/warnings**.
2. `npm run build` succeeds cleanly with no bundle size warnings.
3. If a change touches the wall link or the pages that call it: open the site with `?room=` next to a running wall (TouchWall `npm run dev:fake`) and check that tags, chips and products reach the wall.
4. All new colours, typography sizes, and spacing reference `src/theme.ts` / `@theme` tokens.
5. Any illustrative/non-source UI uses `<ExampleBadge>` or `<Placeholder>`.
6. Commits are small, atomic, and follow Conventional Commits (`feat:`, `fix:`, `perf:`, `refactor:`, `docs:`, `chore:`).
7. Never commit `data/source/brandbook-2024.pdf`, `.env*`, `node_modules/`, or `dist/`.
