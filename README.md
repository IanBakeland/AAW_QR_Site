# Architect@Work — Mobile Web & QR Visitor App

A fast, offline-capable **mobile web application (PWA)** for the **Architect@Work Kortrijk 2027** exhibition. Visitors scan a QR code in the venue—or save the app to their phone's Home Screen—to explore **214 real product innovations from 142 exhibitors** across 4 product groups and 25 subcategories, bookmark favourites via simulated Scan & Pin, and navigate to exhibitor stands.

| | |
|---|---|
| **Quick start** | `npm install` → `npm run dev` → open `http://localhost:5173` |
| **AI agent & contributor rules** | [`AGENTS.md`](AGENTS.md) |
| **Design system & brand rules** | [`DESIGN.md`](DESIGN.md) |

---

## 1. Project overview

Architect@Work exhibitions take place in atmospheric, dark halls where architects discover curated architectural materials under spotlights. Rather than forcing visitors to download a native app over congested exhibition Wi-Fi, this project delivers the full visitor experience **instantly in the mobile browser** from a QR scan.

The application translates the Figma wireframes (**"07 · Wireframes → prototyped wireframes"**) and styleboards (**"02 · Styleboards"**) into a tactile, app-like web experience populated strictly with the real Frankfurt 2026 Excel export—never inventing product facts and visibly marking illustrative venue coordinates.

### Core user flows

| Route | Screen | Experience |
|---|---|---|
| `/` | **Home** | Live 60–120 fps HTML5 `<canvas>` port of the material wall's particle cloud (product-photo colours), under the Figma tag network of the 15 subcategories. |
| `/materials` | **Material list** | Instant search (title, exhibitor, subcategory, description, stand), product-group chips, subcategory filters with live counts, and one-tap Scan & Pin on cards. |
| `/materials/:id` | **Material detail** | Native CSS scroll-snap photo carousel, scroll-linked sticky header, `EN | NL | FR` language toggle, expandable descriptions, Scan & Pin CTA, other innovations at the same stand, and Previous/Next result paging. |
| `/stand/:stand` | **Stand finder** | Interactive 3D isometric / 2D top-down SVG venue map with 1-finger pan and 2-finger pinch-to-zoom, paired with a draggable 2-snap-point route sheet. |

---

## 2. Technology stack

| Category | Technology | What it does & why it is used |
|---|---|---|
| **Language** | TypeScript (`strict: true`) | Enforces compile-time safety across all 214 product records, routes, and UI props. |
| **Build & Bundler** | Vite 8 (Rolldown) | Instant HMR in development and fast, code-split production bundles (`< 50 KB` initial app JS). |
| **UI Library** | React 19.3 | Declarative component architecture with strict concurrent-safe hooks. |
| **Routing** | React Router v8 | Client-side URL routing (`/materials?sub=…`, `/materials/:id`, `/stand/:stand`) so every screen is directly QR-linkable. |
| **Styling** | Tailwind CSS v4 + `src/theme.ts` | Zero-runtime utility CSS synced 1:1 with typed A@W brand tokens via CSS `@theme` custom properties. |
| **Animations** | `motion` (`motion/react`) | Drives iOS-like directional screen transitions, toast animations, scroll-linked header opacity, and map zoom springs on the GPU. |
| **Touch Gestures** | `@use-gesture/react` | Adds smooth 1-finger drag, real 2-finger pinch-to-zoom on touchscreens, and trackpad wheel zoom on the venue map. |
| **Bottom Sheet** | `vaul` | Provides a tactile, non-modal draggable bottom drawer with collapsed (`196px`) and expanded (`388px`) snap points. |
| **Graphics** | HTML5 `<canvas>` + inline `<svg>` | `<canvas>` renders 1,424 drifting particles without DOM overhead; `<svg>` keeps icons and the 3D/2D venue map razor-sharp at any zoom. |
| **Offline / PWA** | `vite-plugin-pwa` (Workbox) | Generates a standalone Web App Manifest and service worker that precaches the app shell/data and caches exhibitor photography (`exhibitorgate.com`). |
| **Data Pipeline** | Python 3 + `openpyxl` | Converts the client's Excel export (`data/source/innovations.xlsx`) into static JSON (`src/data/innovations.json`) at build time. |

*External services & hardware*: Product photography is loaded over HTTPS from `exhibitorgate.com` and cached locally by the service worker. Target hardware is any modern smartphone browser (iOS Safari / Android Chrome), with progressive `navigator.vibrate` haptic feedback where supported.

---

## 3. Architecture overview

The codebase follows a clean, layered client architecture with zero runtime backend dependencies:

```mermaid
flowchart LR
  XLSX["data/source/innovations.xlsx"] -->|"npm run import-data"| JSON["src/data/innovations.json"]
  JSON --> DATA["src/data/index.ts\n(O(1) Maps + search index)"]
  VENUE["src/data/venue.ts\n(2-hall plan + cached routes)"] --> ISOMAP["src/components/iso-map.tsx"]
  TOKENS["src/theme.ts + src/index.css\n(@theme brand tokens)"] --> COMP["src/components/*"]
  STATE["src/state/app-state.tsx\n(lang, pinned, results, toast)"] --> PAGES["src/pages/*"]
  DATA --> PAGES
  VENUE --> PAGES
  COMP --> PAGES
  PAGES --> ROUTER["src/app.tsx\n(React Router + Motion transitions)"]
```

### How the main systems communicate

1. **Build-time data compilation**: `scripts/import-excel.py` validates column headers in `innovations.xlsx`, strips exact duplicate rows (10 in the Frankfurt export), rewrites `http://` image URLs to `https://`, and outputs `src/data/innovations.json`.
2. **Pre-indexed data layer (`src/data/index.ts`)**: At startup, all 214 items are indexed once into JavaScript `Map` structures (`byId`, `atStand`, `categoryOf`, `subcategoriesOf`, EN/NL/FR category/subcategory labels, and lowercase EN/NL/FR search haystacks). Every runtime lookup runs in **O(1)** time.
3. **Decoupled venue model (`src/data/venue.ts`)**: Computes the illustrative two-hall floor plan, pre-sorts booth blocks in isometric painter's order, and caches `standRouteInfo(stand)` results—completely separated from the `<svg>` renderer in `src/components/iso-map.tsx`.
4. **Session state (`src/state/app-state.tsx`)**: A single `AppStateProvider` holds `lang`, `pinned`, `results` (for Previous/Next paging on detail), and `toast()`. Nothing is stored in `localStorage` so shared demo phones reset cleanly on reload.
5. **Directional router (`src/app.tsx`)**: Tracks route depth (`Home 0 → List 1 → Detail 2 → Stand 3`) to coordinate vertical sheet slides (`Home ↔ List`), horizontal push/pop transitions (`List ↔ Detail ↔ Stand`), and idle-time prefetching of the lazy `StandFinderPage` chunk.

---

## 4. Project structure

```text
.
├── AGENTS.md                     # Instructions & rules for AI coding agents and contributors
├── DESIGN.md                     # Design system, colour/type tokens, motion & accessibility rules
├── README.md                     # Project overview, setup, architecture & technical decisions
├── index.html                    # Mobile viewport, Apple standalone meta tags, root mount
├── vite.config.ts                # Tailwind v4, PWA manifest/Workbox, Rolldown chunk splitting
├── tsconfig.json                 # Strict TypeScript config + @/* path alias
├── eslint.config.js              # ESLint 9 + typescript-eslint + react-hooks v7
├── public/
│   ├── _redirects                # SPA deep-link rewrite rule for static hosts
│   ├── favicon.png               # Browser favicon
│   └── icons/                    # PWA Home Screen icons (192x192, 512x512)
├── data/source/
│   ├── innovations.xlsx          # Source of truth for all Frankfurt 2026 product data
│   └── brandbook-2024.pdf        # Brand guidelines (local only, git-ignored)
├── scripts/
│   └── import-excel.py           # Excel → JSON importer
└── src/
    ├── main.tsx                  # Application entry point
    ├── app.tsx                   # Router, .app-shell mobile frame, directional transitions
    ├── index.css                 # Tailwind v4 @theme tokens, 100dvh lock, carousel & deferred CSS
    ├── theme.ts                  # Typed design tokens (colors, materialColors, mapColors, type)
    ├── data/
    │   ├── innovations.json      # Generated exhibition dataset (do not edit manually)
    │   ├── index.ts              # Types, O(1) lookup Maps, search(), edition metadata
    │   └── venue.ts              # Two-hall floor plan geometry & standRouteInfo()
    ├── state/
    │   └── app-state.tsx         # AppStateProvider, toast, tap() haptics, QR-safe navigateBack()
    ├── components/
    │   ├── ui.tsx                # AppText, Icon, Logo, IconButton, Chip, Tag, Button,
    │   │                         #   ExampleBadge, Placeholder, Chevrons
    │   ├── material-card.tsx     # Memoized list card with stretched Link & deferred rendering
    │   ├── wall-particles.ts     # Shared phone port of the wall particle system
    │   ├── home-field.tsx        # Home cloud (wall port) behind the subcategory tags
    │   ├── wall-field.tsx        # Overview header: occasional wall fragments, filter events
    │   ├── image-carousel.tsx    # Accessible CSS scroll-snap photo gallery
    │   └── iso-map.tsx           # Memoized 3D/2D SVG floor plan renderer
    └── pages/
        ├── home.tsx              # Home screen (/)
        ├── material-list.tsx     # Innovations search & filter list (/materials)
        ├── material-detail.tsx   # Innovation detail (/materials/:id)
        └── stand-finder.tsx      # Interactive stand map & Vaul route sheet (/stand/:stand)
```

**Where new code belongs**:
- New screen → `src/pages/` + register in `src/app.tsx`
- Reusable UI primitive → `src/components/ui.tsx`
- Self-contained feature widget → `src/components/<kebab-name>.tsx`
- Data index or filter → `src/data/index.ts` (or `src/data/venue.ts` for floor-plan coordinates)
- Design token → `src/theme.ts` and `src/index.css` (`@theme`)

---

## 5. Installation

### Prerequisites
- **Node.js** 20+ and **npm**
- **Python 3** + `openpyxl` *(optional — only required when importing a new `.xlsx` file)*

### Install dependencies

```bash
cd AAW_QR_Site
npm install
```

No `.env` configuration or API credentials are needed; `src/data/innovations.json` is pre-generated and committed.

### Re-importing Excel data (optional)

```bash
pip install openpyxl          # once
# Replace data/source/innovations.xlsx, then run:
npm run import-data
```

---

## 6. Running the project

### Local development server

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.
- On **desktop**, the app renders inside a centered `430 px` mobile viewport frame so proportions and bottom sheets match a real smartphone.
- To test on a **physical phone** on the same Wi-Fi network, run `npx vite --host` and scan/open the printed network URL on your phone (or use Safari → *Share → Add to Home Screen* to test standalone PWA mode).

---

## 7. Build and deployment

### Create a production build

```bash
npm run build
```

This runs strict TypeScript checking (`tsc --noEmit`), compiles optimized CSS and code-split JS chunks into `dist/`, and generates the PWA manifest (`dist/manifest.webmanifest`) and Workbox service worker (`dist/sw.js`).

Preview the production build locally with:

```bash
npm run preview
```

### Deployment

`dist/` is a pure static site ready for **Netlify**, **Cloudflare Pages**, **Vercel**, or any static web server:
- Build command: `npm run build`
- Publish directory: `dist`
- `public/_redirects` (`/* /index.html 200`) is automatically copied into `dist/` so deep QR links like `/materials/94-195` or `/stand/94` resolve directly without 404 errors.

---

## 8. Technical decisions

### Why this web stack was chosen

- **Vite + React Router over Next.js**: All 214 innovations come from a static exhibition export and run inside an interactive, offline-friendly event PWA. Vite avoids server runtime complexity and gives instant client-side route transitions.
- **HTML5 `<canvas>` over SVG DOM for the particle fields (`HomeField`, `WallField`)**: Rendering 1,424 `<circle>` SVG elements in the browser DOM taxes layout and compositing on mobile Safari. Drawing pre-formatted `rgba` particle layers on a Retina-scaled `<canvas>` keeps Home animations smooth at 60–120 fps, pauses automatically when the tab is backgrounded (`visibilitychange`), and renders a static frame under `prefers-reduced-motion`.
- **Native CSS `scroll-snap` over heavy JS carousel libraries**: `scroll-snap-type: x mandatory` + `overscroll-behavior-x: contain` delivers genuine iOS/Android swipe physics at **0 KB library cost**, enhanced with accessible slide markers, `fetchPriority="high"` on the first hero photo, and `scrollend` live status updates.
- **`@use-gesture/react` + `motion` for the venue map**: Standard browser scrolling conflicts with 2D map panning and pinching. Combining `touch-action: none` with `useGesture` (`onDrag`, `onPinch`, `onWheel`) and Motion `MotionValue`s gives lag-free multi-touch manipulation plus spring-animated zoom buttons.
- **`vaul` for the Stand Finder route sheet**: Provides authentic iOS-style bottom-sheet drag physics with two snap points (`196px` collapsed, `388px` expanded) in non-modal mode (`modal={false}`) so visitors can pan/zoom the map while reading route steps.
- **Rolldown chunk splitting + idle prefetch**: Splitting `innovations.json` (`480 KB`), `react-vendor` (`248 KB`), `motion` (`153 KB`), and lazy `stand-finder` (`122 KB`) shrinks the entry application bundle (`index.js`) from `1,050 KB` down to **`48 KB` (`17.4 KB` gzip)** while prefetching `stand-finder` during `requestIdleCallback` so `/stand/:stand` opens without delay.

### Content limitations & honest markers

- **Illustrative floor plan**: The Excel export includes stand numbers (`1–176`) without hall coordinates. `src/data/venue.ts` deterministically maps stands onto a two-hall A@W layout (`1–105` → Hall 1, `106+` → Hall 2). Hall numbers, aisles, zones, distances, and walking minutes are visibly flagged with `<ExampleBadge>` and blue `[brackets]`. Swapping in real booth coordinates requires updating only `src/data/venue.ts`.
- **Simulated Scan & Pin**: The export contains one Scan & Pin URL per *exhibitor* (`pinUrl`), not per product. Pinning is simulated in session state with toast confirmation and progressive haptics.
- **Trilingual EN | NL | FR localization + device locale detection**: Automatically detects `en`, `nl`, or `fr` from `navigator.languages` (defaulting to `en`) and translates both UI chrome and the 214 product titles, descriptions, categories, and subcategories across the entire app.
- **Verbatim source titles**: Truncated titles in the Excel source (e.g. `"…ANTI-GLARE CON"`) are displayed unaltered.

---

## 9. Testing

### Validation commands

```bash
npm run check       # Runs tsc --noEmit (strict TypeScript) + eslint . (ESLint 9 + React Hooks v7)
npm run typecheck   # TypeScript compiler check only
npm run lint        # ESLint check only
npm run build       # Verifies full production build + PWA service worker generation
```

### What has been verified
- `npm run check`: **0 TypeScript errors and 0 ESLint warnings/errors** (including React 19 strict ref/hook rules).
- `npm run build`: **0 bundler warnings**, verified chunk sizes and Workbox precache generation (`16 entries`, `dist/sw.js`).
- `python3 -m py_compile scripts/import-excel.py`: Verified data import pipeline syntax.
- Dataset edge-case check across all 214 items (including index-qualified slide keys for duplicate image URLs on item `94-195`).

### Known testing limitations
- Automated live browser clicks via Chrome DevTools MCP could not run in this environment because Chrome remote debugging was not enabled locally; touch gestures (2-finger pinch, Vaul sheet drag, Safari standalone PWA bar) should be verified directly in a browser or on a smartphone.

---

## 10. Development notes

- **Below-the-fold list optimization**: Following **Modern Web Guidance**, cards from index `6` onward apply `content-visibility: auto` paired with `contain-intrinsic-size: auto none auto 172px` and `loading="lazy"`, while index `0` elevates LCP priority with `fetchPriority="high"`.
- **QR-safe back buttons**: Visitors scanning a QR code directly to `/materials/:id` or `/stand/:stand` often have `window.history.length > 1` from previous websites in the same tab. `navigateBack()` inspects React Router's internal `window.history.state.idx` so clicking Back falls back to `/materials` or `/` instead of leaving the site.
- **Valid HTML5 card semantics**: `MaterialCard` uses a stretched CSS `::after` overlay on the title `<Link>` inside `<article>` rather than wrapping the whole card in `<a>`, keeping the Scan & Pin `<button>` as a valid sibling for screen readers and keyboard navigation.
- **Future improvements**:
  - Replace illustrative booth coordinates in `src/data/venue.ts` once official Frankfurt CAD/JSON stand coordinates are available.
  - Connect `pinUrl` or an in-browser WebRTC QR scanner to the live A@W Scan & Pin API.
  - Localize static UI labels into German alongside product content.

---

## 11. Additional documentation

- [`AGENTS.md`](AGENTS.md) — Coding conventions, architecture rules, technical constraints, and quality checklist for contributors and AI agents.
- [`DESIGN.md`](DESIGN.md) — Complete design system: colour palette, typography scale, sharp geometry rules, motion timing, responsive behaviour, and accessibility standards.

---

## License

No license is granted. Code is published for educational and review purposes; Architect@Work brand assets, exhibition data, and product photography belong to their respective owners.
