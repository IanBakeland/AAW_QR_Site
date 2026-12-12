# Architect@Work — Mobile Web & QR Visitor App

A fast **mobile website** for the **Architect@Work Kortrijk 2027** exhibition. Visitors scan a QR code in the venue to explore **214 real product innovations from 142 exhibitors** across 4 product groups and 25 subcategories, pin them on the exhibitor's Scan & Pin page, and navigate to exhibitor stands. Opened from the QR code of the **A@W touch wall** (printed next to it), every innovation they open also forms in their own place on that wall, for as long as its page stays open.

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
| `/` | **Home** | Live 60–120 fps HTML5 `<canvas>` port of the material wall's particle cloud (product-photo colours), over the tag network of the 15 subcategories. Opened from the wall's QR code, a short welcome step explains the link with the wall first. Tilting the phone leans the web and the cloud a little. |
| `/materials` | **Material list** | Product-group chips, subcategory filters with live counts and the card list. The magnifier before **All** opens a search (`?q=`, so Back restores it): exhibitors, products, categories, descriptions and stand numbers, ranked, forgiving of accents and small typos, with a **Find on map** row for a matching exhibitor or stand. |
| `/materials/:id` | **Material detail** | Native CSS scroll-snap photo carousel, scroll-linked sticky header, descriptions laid out as paragraphs, lists and a lead, a compact **Find on map** button that opens the stand finder with this stand as the destination, a **Scan & Pin** link to the exhibitor's page on the A@W site, other innovations at the same stand, and Previous/Next result paging. |
| `/stand/:stand` | **Stand finder** | Interactive 3D isometric / 2D top-down SVG venue map with 1-finger pan and 2-finger pinch-to-zoom, paired with a draggable route sheet. The map fills most of the screen: the bar is small (as stuck on the overview) and the sheet starts closed, showing only *Route description · 3 steps* (a tap or a pull opens it); opened, the map shrinks into the space above it so the whole route stays visible. |

### The touch wall link

The wall installation ([TouchWall](https://github.com/IanBakeland/TouchWall): 400 000 particles, touched through a LiDAR sensor) shows a QR code that opens this site as `https://ianbakeland.com/AAW_QR_Site/?room=<code>`. The room code ties the phone to that one wall. From then on:

| Visitor action | On the wall |
|---|---|
| Opens an innovation | That product forms sharply in the visitor's place (one of six) |
| Taps a Home tag or a filter chip | Nothing: categories only browse; the wall shows materials |

Opened from the wall's QR code, Home starts with a few-second demonstration: the phone's pick flies to the wall as particles and forms there. The first material opens the same demonstration with the visitor's own material at its own place; every later one gets a notice at the bottom with what was picked (as the wall names it) and where: from *Sending to the wall…* to *Now on the wall, left* (a wall is listening), *Sent to the wall, left* (the Worker does not say), *Sent, but the wall isn't connected right now*, *The wall is full, you're next* (the site asks again every 3 s), or *Can't reach the wall*. No zone numbers: the wall's six places are named by where they sit (far left … far right). A small indicator right of A@W keeps that place in view and replays the demonstration with the visitor's own pick (DESIGN.md §7.1). Opened without a room (a typed URL, a shared link), the site works exactly as before and sends nothing.

### The LED portal link

The LED portal at the Hall 4 end of the bridge shows the same particle wall on its two LED walls (TouchWall `portal.html`). We do not have the means to build the real portal, so it is shown virtually: a 3D model on a screen whose LED walls show the particle wall. It has a printed QR code of its own: `?room=<portal code>&at=portal`. Its own room means a phone steers only the installation whose code it scanned. `&at=portal` (kept for the tab in `src/state/qr-link.ts`, like the room) makes the portal play the wall's part everywhere: the map puts *You are here* at the portal and every route starts there (`src/data/venue.ts`), and the texts speak of the portal, its places named by LED wall and depth (*Left, back*, *Right, front*; `PORTAL_COPY` in `src/data/i18n.ts`). The phone → wall demonstration and the header icon show the portal too: the particles fly into a tunnel and form on the LED wall where the pick really is. Scanning the touch wall's code later in the same tab moves the visitor back to the wall.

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
| **Data Pipeline** | Python 3 + `openpyxl` | Converts the client's Excel export (`data/source/innovations.xlsx`) into static JSON (`src/data/innovations.json`) at build time. |

*External services & hardware*: Product photography is loaded over HTTPS from `exhibitorgate.com`. The touch wall link uses the wall project's existing **Cloudflare Worker** (`aw-materiaalmuur-phones`, plain `fetch` GETs, no SDK). Target hardware is any modern smartphone browser (iOS Safari / Android Chrome), with progressive `navigator.vibrate` haptic feedback where supported.

---

## 3. Architecture overview

The codebase follows a layered client architecture. Its only runtime backend is optional: the touch wall's phone server, used only when the site is opened from the wall's QR code.

```mermaid
flowchart LR
  XLSX["data/source/innovations.xlsx"] -->|"npm run import-data"| JSON["src/data/innovations.json"]
  JSON --> DATA["src/data/index.ts\n(O(1) Maps + search index)"]
  VENUE["src/data/venue.ts\n(2-hall plan + cached routes)"] --> ISOMAP["src/components/iso-map.tsx"]
  TOKENS["src/theme.ts + src/index.css\n(@theme brand tokens)"] --> COMP["src/components/*"]
  STATE["src/state/app-state.tsx\n(lang, results, toast, wall)"] --> PAGES["src/pages/*"]
  DATA --> PAGES
  VENUE --> PAGES
  COMP --> PAGES
  PAGES --> ROUTER["src/app.tsx\n(React Router + Motion transitions)"]
  CSV["TouchWall public/photos/photos.csv"] -->|"npm run import-wall-ids"| IDS["src/data/wall-ids.json"]
  IDS --> LINK["src/state/wall-link.ts"]
  PAGES -->|"tag, chip, product"| LINK
  LINK -->|"GET select / product / ping"| WORKER["Cloudflare Worker\n(TouchWall worker/index.js)"]
  WORKER -->|"Server-Sent Events: zones"| WALL["Touch wall"]
```

### How the main systems communicate

1. **Build-time data compilation**: `scripts/import-excel.py` validates column headers in `innovations.xlsx`, strips exact duplicate rows (10 in the Frankfurt export), rewrites `http://` image URLs to `https://`, and outputs `src/data/innovations.json`.
2. **Pre-indexed data layer (`src/data/index.ts`)**: At startup, all 214 items are indexed once into JavaScript `Map` structures (`byId`, `atStand`, `categoryOf`, `subcategoriesOf`, EN/NL/FR category/subcategory labels, and a per-language search index built on the first query). Every lookup runs in **O(1)** time; a search scores all items in about 1 ms.
3. **Decoupled venue model (`src/data/venue.ts`)**: Computes the illustrative two-hall floor plan, pre-sorts booth blocks in isometric painter's order, and caches `standRouteInfo(stand)` results—completely separated from the `<svg>` renderer in `src/components/iso-map.tsx`.
4. **Global state with React Context (`src/state/app-state.tsx`)**: A single `AppStateProvider` wraps the whole app in `src/app.tsx` and holds the global state: `lang`, `results` (for Previous/Next paging on detail), `toast()` and `wall` (the touch wall link). Pages read it with the `useAppState()` hook. A second, smaller context, `WallCtx` (`src/components/wall-status.tsx`), carries the wall's status to the header indicator and its info sheet. State that belongs to one component (Home's welcome screen, a carousel's slide) stays local in `useState`. Nothing is stored in `localStorage` so shared demo phones reset cleanly on reload.
5. **Touch wall link (`src/state/wall-link.ts`)**: The wall and the phones never talk directly. Both use the phone server of the wall project, a Cloudflare Worker with one Durable Object per room: phones send `GET api/product?p=` and `api/ping` with the room and an anonymous session id (and `api/select?g=-1` when the visitor leaves the innovation's page: back, the map or any other page, so the material leaves the wall), and while an innovation is open `api/tilt?x=&y=` (-100..100) when the visitor tilts the phone, so the material turns a little with it on the wall (measured from how the phone was held when the page opened, at most 4 a second, fire and forget; iOS asks for motion access on the first tap), and the wall listens to a Server-Sent Events stream of the six zones. The wall knows products by their row in its photo library (subcategory 0–24, photo 0–212), so `src/data/wall-ids.json` maps this site's ids to the wall's (generated, see §5).
6. **Directional router (`src/app.tsx`)**: Tracks route depth (`Home 0 → List 1 → Detail 2 → Stand 3`) to coordinate vertical sheet slides (`Home ↔ List`), horizontal push/pop transitions (`List ↔ Detail ↔ Stand`), and idle-time prefetching of the lazy `StandFinderPage` chunk.

---

## 4. Project structure

```text
.
├── AGENTS.md                     # Instructions & rules for AI coding agents and contributors
├── DESIGN.md                     # Design system, colour/type tokens, motion & accessibility rules
├── README.md                     # Project overview, setup, architecture & technical decisions
├── index.html                    # Mobile viewport, meta tags, root mount
├── vite.config.ts                # Tailwind v4, Rolldown chunk splitting
├── tsconfig.json                 # Strict TypeScript config + @/* path alias
├── eslint.config.js              # ESLint 9 + typescript-eslint + react-hooks v7
├── public/
│   ├── _redirects                # SPA deep-link rewrite rule for static hosts
│   ├── favicon.png               # Browser favicon
│   └── icons/                    # Apple touch icon
├── data/source/
│   ├── innovations.xlsx          # Source of truth for all Frankfurt 2026 product data
│   └── brandbook-2024.pdf        # Brand guidelines (local only, git-ignored)
├── scripts/
│   ├── import-excel.py           # Excel → JSON importer
│   ├── extract-palettes.py       # Wall photos → 8×8 colour grid per innovation (macOS sips)
│   └── import-wall-ids.py        # Wall photos.csv → wall-ids.json (the wall's ids per innovation)
└── src/
    ├── main.tsx                  # Application entry point
    ├── app.tsx                   # Router, .app-shell mobile frame, directional transitions
    ├── index.css                 # Tailwind v4 @theme tokens, 100dvh lock, carousel & deferred CSS
    ├── theme.ts                  # Typed design tokens (colors, materialColors, mapColors, type)
    ├── data/
    │   ├── innovations.json      # Generated exhibition dataset (do not edit manually)
    │   ├── particle-palettes.json # Generated photo colour grids for the particle fields
    │   ├── wall-ids.json         # Generated: subcategory → wall group id, innovation → wall photo id
    │   ├── index.ts              # Types, O(1) lookup Maps, search(), edition metadata
    │   └── venue.ts              # Two-hall floor plan geometry & standRouteInfo()
    ├── state/
    │   ├── app-state.tsx         # AppStateProvider, toast, tap() haptics, QR-safe navigateBack()
    │   ├── qr-link.ts            # What the scanned QR code says: room, and at the wall or the portal
    │   └── wall-link.ts          # Touch wall link: room, session id, product / ping, clear on leaving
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

No `.env` configuration or API credentials are needed; `src/data/innovations.json` and `src/data/wall-ids.json` are pre-generated and committed. The touch wall's Worker address is public and set in `src/state/wall-link.ts`; set `VITE_PHONE_SERVER` (ending in `/`) to use another one.

### Re-importing Excel data (optional)

```bash
pip install openpyxl          # once
# Replace data/source/innovations.xlsx, then run:
npm run import-data
```

### Re-importing the wall ids (after the Excel export or the wall's photos change)

```bash
npm run import-wall-ids     # reads ../TouchWall/public/photos/photos.csv, or pass another photos folder
```

The script matches every innovation to a wall photo on exhibitor + English title and **stops with a list of misses** instead of writing a partial file, so the site can never steer the wall to the wrong product. With the current export all 214 innovations and 25 subcategories match (`121-56` and `121-57` are the same product listed twice and share one photo).

---

## 6. Running the project

### Local development server

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.
- On **desktop**, the app renders inside a centered `430 px` mobile viewport frame so proportions and bottom sheets match a real smartphone.
- To test on a **physical phone** on the same Wi-Fi network, run `npx vite --host` and scan/open the printed network URL on your phone.
- To test the **portal link**: open TouchWall's `portal.html` and this site with `?room=<code>&at=portal`.
- To test the **touch wall link**: start the wall (`npm run dev:fake` in TouchWall), read its room code from the QR code (or `localStorage.aw_room` in the wall's tab), and open this site's printed URL with `?room=<code>` (Vite moves to `:5174` when the wall already uses `:5173`). Picks appear on the wall within a second.

---

## 7. Build and deployment

### Create a production build

```bash
npm run build
```

This runs strict TypeScript checking (`tsc --noEmit`), compiles optimized CSS and code-split JS chunks into `dist/`.

Preview the production build locally with:

```bash
npm run preview
```

### Deployment

The live site is built and published by GitHub Actions (`.github/workflows/pages.yml`) on every push to `main`, at `https://ianbakeland.com/AAW_QR_Site/`. That is the address in the touch wall's QR code (`VITE_PHONE_PAGE` in TouchWall's `.env`), so a push changes what visitors get when they scan the wall.

`dist/` is a pure static site ready for **Netlify**, **Cloudflare Pages**, **Vercel**, or any static web server:
- Build command: `npm run build`
- Publish directory: `dist`
- `public/_redirects` (`/* /index.html 200`) is automatically copied into `dist/` so deep QR links like `/materials/94-195` or `/stand/94` resolve directly without 404 errors.

---

## 8. Technical decisions

### Why this web stack was chosen

- **Vite + React Router over Next.js**: All 214 innovations come from a static exhibition export and run inside an interactive event website. Vite avoids server runtime complexity and gives instant client-side route transitions.
- **HTML5 `<canvas>` over SVG DOM for the particle fields (`HomeField`, `WallField`)**: Rendering 1,424 `<circle>` SVG elements in the browser DOM taxes layout and compositing on mobile Safari. Drawing pre-formatted `rgba` particle layers on a Retina-scaled `<canvas>` keeps Home animations smooth at 60–120 fps, pauses automatically when the tab is backgrounded (`visibilitychange`), and renders a static frame under `prefers-reduced-motion`.
- **Native CSS `scroll-snap` over heavy JS carousel libraries**: `scroll-snap-type: x mandatory` + `overscroll-behavior-x: contain` delivers genuine iOS/Android swipe physics at **0 KB library cost**, enhanced with accessible slide markers, `fetchPriority="high"` on the first hero photo, and `scrollend` live status updates.
- **`@use-gesture/react` + `motion` for the venue map**: Standard browser scrolling conflicts with 2D map panning and pinching. Combining `touch-action: none` with `useGesture` (`onDrag`, `onPinch`, `onWheel`) and Motion `MotionValue`s gives lag-free multi-touch manipulation; zoom is pinch / wheel only; the only map button is the 3D | 2D switch.
- **`vaul` for the Stand Finder route sheet**: Provides authentic iOS-style bottom-sheet drag physics with two snap points (`196px` collapsed, `388px` expanded) in non-modal mode (`modal={false}`) so visitors can pan/zoom the map while reading route steps.
- **Rolldown chunk splitting + idle prefetch**: Splitting `innovations.json` (`480 KB`), `react-vendor` (`248 KB`), `motion` (`153 KB`), and lazy `stand-finder` (`122 KB`) shrinks the entry application bundle (`index.js`) from `1,050 KB` down to **`48 KB` (`17.4 KB` gzip)** while prefetching `stand-finder` during `requestIdleCallback` so `/stand/:stand` opens without delay.

### Why global state works this way

- **React Context over Redux or Zustand**: the app has only a few values that several pages need (language, the current result list, toasts, the wall link). Context is built into React, so global state costs no extra dependency or boilerplate.
- **Only what is shared is global**: everything else stays local in its component, so a page is readable on its own and a change in one place does not re-render the rest.
- **Two contexts instead of one**: only the wall's header indicator and its info sheet need the wall's status, so `WallCtx` gives them just that; pages get what they use from `useAppState()`.

### Why the touch wall link works this way

- **Reuse the wall's phone server instead of a new backend**: the wall project already runs a Cloudflare Worker for phones (zones, timeouts, the queue when all six zones are busy, input checks). This site speaks the same four-route protocol as the wall's original phone page, so nothing had to be deployed or changed on the server side, and both phone pages keep working side by side.
- **Ids mapped at build time, not at runtime**: the site and the wall come from the same Excel export but number products differently. A generated 3 kB file is explicit, checked when it is made, and needs no extra request. Matching names in the browser would hide a mismatch until a visitor hit it.
- **On taps, not on page loads**: the zone changes only when the visitor does something (tag, chip, opening a product). Going back to the list therefore never wipes the product they just formed.
- **The newest tap wins**: answers can arrive out of order on mobile networks; an answer that a newer tap overtook is ignored.
- **`sessionStorage` for the room and session id**: in-app navigation drops `?room=` from the URL and a reload must keep the visitor's zone, but a closed tab or a shared test phone must start clean, so the ids live per tab and never in `localStorage`.
- **A small zone indicator after all** (replaces *toast instead of a permanent zone badge*): user tests showed visitors did not see that the site steers the wall once the toast was gone. The indicator sits in the header's empty right side, one glyph and one word, so it does not compete with the Figma layout; the pick notice replaced the wall toasts.
- **Limitation, no internet**: this site is on HTTPS (GitHub Pages) and cannot call a wall server on the venue's local network (browsers block it as mixed content). Without internet, TouchWall falls back to its own local phone page; see TouchWall's README §8.

### Why Home's tilt works this way

- **`deviceorientation`, not `devicemotion`**: angles mean the same on iOS and Android; the signs of `devicemotion` differ per platform.
- **Relative to how the phone is held**: the rest position follows the phone within a few seconds, so the web leans when the visitor moves and always settles back into its designed layout.
- **Never in the way of a tap**: the lean freezes while a finger is down. Safari only shows its motion-sensor prompt in response to a tap, never on page load, so the welcome step's button ("Start exploring") asks for it; a category tap never brings up a dialog. Without the welcome (a link without `?room=`), a tap beside the tags asks instead. Android Chrome sends data without a prompt.
- **No React render per frame**: the transforms and the line are written to the DOM in one `requestAnimationFrame` loop; the particles read the same smoothed value inside their own loop.

### Edge to edge: the site behind Safari's bars

On iPhone, Safari 26 shows a page behind its status bar (Dynamic Island) and its floating toolbar only when the whole document scrolls. This site is an app-like screen that is locked to the viewport, so on phones (narrow screen with a touch pointer) `app.tsx` sets `html.edge`: the document becomes 62 px taller and is scrolled by 62 px, so the app sits exactly between the bars, and each page lets something run on behind them (classes in `src/index.css`):

| Page | Behind the bars |
|---|---|
| Home | the particle canvas, up and down (`edge-bleed`) |
| Material list | the list scrolls on underneath both bars (`edge-scroll`) |
| Material detail | the photo runs up behind the status bar |
| Stand finder | the route drawer's colour continues under the toolbar (`edge-under`) |

- The document must not move: each page's `<main>` has `edge-stage` (no swipe on the document, scrollers keep their overscroll), and `app.tsx` scrolls the document back after a tap on the status bar or a resize.
- The 62 / 136 px come from developers' tests on real iPhones ([1ar.io](https://1ar.io/updates/safari-26-liquid-glass-web/)); Home was confirmed on an iPhone as an experiment first. Safari 26 versions differ, so check a new iOS release on a phone.
- Desktop browsers and wide screens are unchanged.

### Content limitations & honest markers

- **Illustrative floor plan**: The Excel export includes stand numbers (`1–176`) without hall coordinates. `src/data/venue.ts` deterministically maps stands onto a two-hall A@W layout (`1–105` → Hall 4 on the left, `106+` → Hall 5 on the right; on the real plan Hall 4 holds stands 1–196 and Hall 5 201–324). The touch wall stands at the Hall 5 entrance and every route starts there, unless the visitor scanned the portal's code: then routes start at the portal, at the Hall 4 end of the bridge. Hall numbers, aisles, zones, distances, and walking minutes are visibly flagged with `<ExampleBadge>` and blue `[brackets]`. Swapping in real booth coordinates requires updating only `src/data/venue.ts`.
- **Scan & Pin**: The detail page's Scan & Pin button opens the exhibitor's `pinUrl` from the export (A@W's lead site, a new tab). The export has one link per *exhibitor*, not per product. The site keeps no pin state of its own: it cannot see whether the visitor pinned there.
- **Trilingual EN | NL | FR localization + device locale detection**: Automatically detects `en`, `nl`, or `fr` from `navigator.languages` (defaulting to `en`) and translates both UI chrome and the 214 product titles, descriptions, categories, and subcategories across the entire app. There is no language switch: the flag on the detail page looked like a language switch but the design meant it as the exhibitor's country, which the export does not contain, so it was removed (add a `Country` column to the export to show it).
- **Verbatim source titles**: Truncated titles in the Excel source (e.g. `"…ANTI-GLARE CON"`) are displayed unaltered.
- **Readable descriptions, word for word**: The import keeps the exhibitors' own line breaks in the English descriptions (130 of 214 have paragraphs or bullet lists in the export). The detail page shows them as paragraphs and lists, cuts paragraphs over 480 characters at sentence ends (`Intl.Segmenter`) into pieces of about 260, and sets a short first sentence as the lead. The NL / FR translations have no line breaks, so they only get the sentence cuts: a list flattened in a translation ("Voordelen in één oogopslag: - Bouwproces: …") stays one paragraph until the translations keep line breaks.

---

## 9. Testing

### Validation commands

```bash
npm run check       # Runs tsc --noEmit (strict TypeScript) + eslint . (ESLint 9 + React Hooks v7)
npm run typecheck   # TypeScript compiler check only
npm run lint        # ESLint check only
npm run build       # Verifies full production build
```

### What has been verified
- `npm run check`: **0 TypeScript errors and 0 ESLint warnings/errors** (including React 19 strict ref/hook rules).
- `npm run build`: **0 bundler warnings** and verified chunk sizes.
- `python3 -m py_compile scripts/import-excel.py`: Verified data import pipeline syntax.
- Dataset edge-case check across all 214 items (including index-qualified slide keys for duplicate image URLs on item `94-195`).
- **Home layout and tilt** (headless Chromium): no tag overlaps or crosses the screen edge at 390 × 844 and 375 × 667; with simulated orientation events the tags lean up to 24 px, never touch each other or come within 6 px of the screen edge at full tilt (390 × 844, 375 × 667, 360 × 780), stay put while a finger is down, and drift back once the phone is held still; 0 console errors. Real phones (sensor feel, the iOS prompt) still need a hand test.
- **Touch wall link, end to end** (headless Chromium driven over the DevTools protocol, against the live Worker with a throwaway room, while listening to the same event stream the wall listens to): opening an innovation sends `product` with the right photo id (Home tags and **All** sent `select` before categories stopped steering the wall); with six other phones on the wall the toast says *All zones busy, you're next* and the zone (04) arrives about 6 s after one is freed (2.5 s fade + 3 s retry); the room survives a reload without `?room=`; without a room the site makes no request at all; 0 console errors.

### Known testing limitations
- The wall link was checked against the wall's event stream, not by looking at the particles on a running wall (the wall code that turns that stream into zones did not change).
- Automated live browser clicks via Chrome DevTools MCP could not run in this environment because Chrome remote debugging was not enabled locally; touch gestures (2-finger pinch, Vaul sheet drag, Safari address bar) should be verified directly in a browser or on a smartphone.

---

## 10. Development notes

- **Below-the-fold list optimization**: Following **Modern Web Guidance**, cards from index `6` onward apply `content-visibility: auto` paired with `contain-intrinsic-size: auto none auto 172px` and `loading="lazy"`, while index `0` elevates LCP priority with `fetchPriority="high"`.
- **QR-safe back buttons**: Visitors scanning a QR code directly to `/materials/:id` or `/stand/:stand` often have `window.history.length > 1` from previous websites in the same tab. `navigateBack()` inspects React Router's internal `window.history.state.idx` so clicking Back falls back to `/materials` or `/` instead of leaving the site.
- **Valid HTML5 card semantics**: `MaterialCard` uses a stretched CSS `::after` overlay on the title `<Link>` inside `<article>` rather than wrapping the whole card in `<a>`, so the whole card stays one link for screen readers and keyboard navigation.
- **Future improvements**:
  - Replace illustrative booth coordinates in `src/data/venue.ts` once official Frankfurt CAD/JSON stand coordinates are available.
  - Localize static UI labels into German alongside product content.

---

## 11. Additional documentation

- [`AGENTS.md`](AGENTS.md) — Coding conventions, architecture rules, technical constraints, and quality checklist for contributors and AI agents.
- [`DESIGN.md`](DESIGN.md) — Complete design system: colour palette, typography scale, sharp geometry rules, motion timing, responsive behaviour, and accessibility standards.

---

## License

No license is granted. Code is published for educational and review purposes; Architect@Work brand assets, exhibition data, and product photography belong to their respective owners.
