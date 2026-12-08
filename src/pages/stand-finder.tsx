import { useGesture } from '@use-gesture/react';
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Drawer } from 'vaul';

import { IsoMap } from '@/components/iso-map';
import { MaterialCard } from '@/components/material-card';
import { AppText, BrandHeader, Placeholder } from '@/components/ui';
import { atStand, byId, localizeAisle, localizeZone, UI_COPY } from '@/data';
import { standRouteInfo } from '@/data/venue';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { colors, motionTokens, space } from '@/theme';

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.6;
const COLLAPSED_SNAP = '116px';
const EXPANDED_SNAP = '304px';
const FULL_SHARE = 0.84; // third snap: the sheet over most of the page, for the stand's innovations
// The open sheet (EXPANDED_SNAP) covers more of the map than the reserved COLLAPSED_SNAP. The page opens with
// the sheet closed and the route framed on the whole stage; opening the steps shrinks the map into what is
// still visible above the sheet (scale + lift, a GPU transform), so the whole route stays in view.
const SHEET_EXTRA = parseFloat(EXPANDED_SNAP) - parseFloat(COLLAPSED_SNAP);
// Frame the route left of the 3D | 2D switch (16 px margin + 100 px switch + 8 px gap), so the stand's tag
// never slides under it.
const MAP_INSET = { right: 124 };
// pan glide after a flick: release speed (px/ms) × GLIDE_DISTANCE ms of travel, at most GLIDE_MAX px (a hard
// flick should nudge the plan on, not throw the route off screen), eased out over GLIDE_TIME s
const GLIDE_MIN_SPEED = 0.15;
const GLIDE_DISTANCE = 110;
const GLIDE_MAX = 140;
const GLIDE_TIME = 0.5;
const GLIDE_EASE = [0.25, 1, 0.5, 1] as const; // ease-out-quart: fast start, long soft stop

export function StandFinderPage() {
  const { stand: standParam } = useParams<{ stand: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const parsed = Number(standParam);
  const stand = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 1;
  const from = searchParams.get('from') ?? undefined;
  const exhibitor = (from && byId(from)?.exhibitor) || atStand(stand)[0]?.exhibitor || '';

  const { lang } = useAppState();
  const t = UI_COPY[lang];
  const [mode, setMode] = useState<'3d' | '2d'>('3d');
  // 3D ↔ 2D: the new plan fades in over the old one's place instead of snapping (opacity only: the map is
  // one large GPU layer, so this costs no re-layout). Before paint, so the new plan never flashes in full.
  const reduced = useReducedMotion();
  const mapLayerRef = useRef<HTMLDivElement | null>(null);
  const firstMode = useRef(true);
  useLayoutEffect(() => {
    if (firstMode.current) {
      firstMode.current = false;
      return;
    }
    if (reduced || !mapLayerRef.current) return;
    const fade = animate(mapLayerRef.current, { opacity: [0, 1] }, { duration: motionTokens.ui, ease: 'easeOut' });
    return () => fade.stop();
  }, [mode, reduced]);
  // closed at first: the map is the page; the steps are one pull (or tap) away
  const [snap, setSnap] = useState<number | string | null>(COLLAPSED_SNAP);

  const pageRef = useRef<HTMLElement | null>(null);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const [compact, setCompact] = useState(false);
  const [pageH, setPageH] = useState(0);

  // MotionValues drive GPU pan/zoom without React re-renders, while transformRef keeps the latest
  // synchronous numbers for drag deltas, wheel increments, and pinch start offsets.
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const zoom = useMotionValue(1);
  const transformRef = useRef({ x: 0, y: 0, z: 1 });

  // Portal Vaul's drawer into `<main>` once mounted so it stays clipped inside `.app-shell` (430 px)
  // on desktop screens instead of spanning the full browser viewport.
  useEffect(() => {
    setPortalContainer(pageRef.current);
  }, []);

  useEffect(() => {
    const el = mapStageRef.current;
    if (!el) return;
    const update = () => {
      const width = Math.round(el.clientWidth);
      const height = Math.round(el.clientHeight);
      setCompact(window.innerHeight < 720);
      setPageH(pageRef.current?.clientHeight ?? 0);
      setMapSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clampPan = (nx: number, ny: number) => {
    const limitX = Math.max(220, mapSize.width * 0.9);
    const limitY = Math.max(180, mapSize.height * 0.9);
    return [Math.max(-limitX, Math.min(limitX, nx)), Math.max(-limitY, Math.min(limitY, ny))] as const;
  };

  // A flick keeps the plan gliding a little and easing out, like a native scroll view. Any new touch stops
  // the glide where it is. While a finger moves the plan, the wall dots hold still (.map-moving, index.css):
  // the plan is one large SVG and every animated dot is a repaint inside it.
  const glide = useRef<{ stop: () => void }[]>([]);
  const stopGlide = () => {
    glide.current.forEach((a) => a.stop());
    glide.current = [];
    transformRef.current.x = panX.get();
    transformRef.current.y = panY.get();
  };
  const setMoving = (on: boolean) => mapStageRef.current?.classList.toggle('map-moving', on);

  useGesture(
    {
      onDragStart: () => {
        stopGlide();
        setMoving(true);
      },
      onDrag: ({ delta: [dx, dy], pinching }) => {
        if (pinching) return;
        const [nx, ny] = clampPan(transformRef.current.x + dx, transformRef.current.y + dy);
        transformRef.current.x = nx;
        transformRef.current.y = ny;
        panX.set(nx);
        panY.set(ny);
      },
      onDragEnd: ({ velocity: [vx, vy], direction: [sx, sy], pinching }) => {
        setMoving(false);
        if (pinching || reduced || Math.hypot(vx, vy) < GLIDE_MIN_SPEED) return;
        const throwBy = (v: number, dir: number) => dir * Math.min(GLIDE_MAX, v * GLIDE_DISTANCE);
        const [tx, ty] = clampPan(transformRef.current.x + throwBy(vx, sx), transformRef.current.y + throwBy(vy, sy));
        transformRef.current.x = tx;
        transformRef.current.y = ty;
        const opts = { duration: GLIDE_TIME, ease: GLIDE_EASE };
        glide.current = [animate(panX, tx, opts), animate(panY, ty, opts)];
      },
      onPinchStart: () => {
        stopGlide();
        setMoving(true);
      },
      onPinchEnd: () => setMoving(false),
      onPinch: ({ offset: [s] }) => {
        const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, s));
        transformRef.current.z = clamped;
        zoom.set(clamped);
      },
      onWheel: ({ event, delta: [, dy] }) => {
        event.preventDefault();
        const factor = dy < 0 ? 1.08 : 0.92;
        const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, transformRef.current.z * factor));
        transformRef.current.z = clamped;
        zoom.set(clamped);
      },
    },
    {
      target: mapStageRef,
      eventOptions: { passive: false },
      pinch: {
        scaleBounds: { min: MIN_ZOOM, max: MAX_ZOOM },
        from: () => [transformRef.current.z, 0],
      },
    },
  );

  const goBack = () => navigateBack(navigate, '/materials');

  const toggleSheet = () => {
    tap();
    // collapsed → steps → full (the stand's innovations) → collapsed
    setSnap((prev) => {
      const at = snaps.indexOf(String(prev));
      return snaps[(at + 1) % snaps.length];
    });
  };

  const info = standRouteInfo(stand);
  const steps = [
    <>
      {t.step1Prefix}
      <Placeholder>{t.step1Target(info.direction, info.hall)}</Placeholder>
    </>,
    <>
      {t.step2Prefix}
      <Placeholder>{localizeAisle(info.aisleLabel, lang)}</Placeholder>
      {t.step2Mid}
      <Placeholder>{localizeZone(info.zone, lang)}</Placeholder>
    </>,
    <>
      {t.step3Prefix(stand)}
      <Placeholder>{t.hallPlaceholder(info.hall)}</Placeholder>
    </>,
  ];

  // the "More at stand" list of the exhibition data, minus the innovation the visitor came from
  const more = atStand(stand).filter((i) => i.id !== from);
  const fullSnap = more.length > 0 && pageH > 0 ? `${Math.max(Math.round(pageH * FULL_SHARE), 420)}px` : null;
  const snaps = fullSnap ? [COLLAPSED_SNAP, EXPANDED_SNAP, fullSnap] : [COLLAPSED_SNAP, EXPANDED_SNAP];
  const activeSnap = typeof snap === 'string' && snaps.includes(snap) ? snap : COLLAPSED_SNAP;
  const isExpanded = activeSnap !== COLLAPSED_SNAP;

  return (
    <main
      ref={pageRef}
      className="edge-stage relative flex h-full w-full flex-col overflow-hidden bg-bg"
    >
      {/* The overview's bar as it looks stuck (small marks, 10 px from the top) and a compact destination, so the
          map gets most of the screen */}
      <header className="relative shrink-0 pb-2.5" style={{ paddingTop: 10, '--brand-shrink': 1 } as CSSProperties}>
        <BrandHeader
          onBack={() => {
            tap();
            goBack();
          }}
          backLabel={t.back}
          homeLabel={t.toHome}
        />
        {/* The destination in the button's own words ("Route to"), so the tap's result is obvious */}
        <div className="mt-1 px-3">
          <AppText as="div" variant="label" aria-hidden="true" style={{ opacity: 0.78 }}>
            {t.routeTo}
          </AppText>
          <div className="mt-0.5 flex min-w-0 items-baseline gap-3">
            <AppText as="h1" variant="display" className="shrink-0">
              <span className="sr-only">{t.routeTo} </span>
              {t.standTag(stand)}
            </AppText>
            {exhibitor ? (
              <AppText as="div" variant="exhibitor" lines={1} className="min-w-0">
                {exhibitor}
              </AppText>
            ) : null}
          </div>
        </div>
      </header>

      {/* Interactive map viewport; bottom margin reserves the collapsed sheet height so the route stays centered above it */}
      <div
        ref={mapStageRef}
        className="relative min-h-0 flex-1 overflow-hidden cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none', marginBottom: COLLAPSED_SNAP }}
      >
        {mapSize.width > 0 && mapSize.height > 0 ? (
          // Steps open: scale the stage into the part above the sheet (origin centre, then up by half the cover)
          <motion.div
            className="pointer-events-none absolute inset-0"
            animate={
              snap === EXPANDED_SNAP
                ? { y: -SHEET_EXTRA / 2, scale: Math.max(0.4, (mapSize.height - SHEET_EXTRA) / mapSize.height) }
                : { y: 0, scale: 1 }
            }
            transition={motionTokens.settle}
          >
          {/* Center the 3× overscan IsoMap canvas (shifted by -width, -height) so GPU pan/zoom never exposes blank edges */}
          <motion.div
            ref={mapLayerRef}
            className="pointer-events-none absolute origin-center will-change-transform"
            style={{
              left: -mapSize.width,
              top: -mapSize.height,
              width: mapSize.width * 3,
              height: mapSize.height * 3,
              x: panX,
              y: panY,
              scale: zoom,
            }}
          >
            <IsoMap
              stand={stand}
              mode={mode}
              width={mapSize.width}
              height={mapSize.height}
              lang={lang}
              routeInfo={info}
              inset={MAP_INSET}
            />
          </motion.div>
          </motion.div>
        ) : null}

        {/* Stop pointerDown from bubbling to mapStageRef so tapping map controls never starts a drag.
            3D | 2D is one segmented switch (white frame, the white block slides to the chosen view);
            zooming and panning are touch only. */}
        <div
          className={`absolute right-4 z-10 ${compact ? 'top-9' : 'top-10'}`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div role="group" aria-label={t.floorPlan} className="flex border border-solid border-paper bg-ink p-[3px]">
            {(['3d', '2d'] as const).map((m) => {
              const activeMode = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={activeMode}
                  aria-label={t.viewModeAria(m)}
                  onClick={() => {
                    if (activeMode) return;
                    tap();
                    setMode(m);
                  }}
                  className="relative flex h-[38px] w-[46px] items-center justify-center border-0 bg-transparent p-0 select-none"
                >
                  {activeMode ? (
                    <motion.span
                      layoutId="view-mode"
                      className="absolute inset-0 bg-paper"
                      transition={motionTokens.snappy}
                    />
                  ) : null}
                  <AppText
                    variant="label"
                    color={activeMode ? colors.ink : colors.text}
                    className="relative transition-colors duration-150"
                  >
                    {m}
                  </AppText>
                </button>
              );
            })}
          </div>
        </div>

        {/* minimal marker that the plan is illustrative, top-right above the controls */}
        <AppText
          as="div"
          variant="small"
          className="pointer-events-none absolute top-3 right-4 z-10"
          aria-label={t.floorPlanBadge}
        >
          {t.floorPlan}
        </AppText>
      </div>

      {/* Vaul non-modal draggable bottom sheet mounted inside the mobile app frame */}
      {portalContainer ? (
        <Drawer.Root
          open
          modal={false}
          dismissible={false}
          noBodyStyles
          autoFocus={false}
          container={portalContainer}
          snapPoints={snaps}
          activeSnapPoint={snap}
          setActiveSnapPoint={setSnap}
        >
          <Drawer.Portal container={portalContainer}>
            {/* Vaul computes pixel snap offsets from the full container height, so Content must stay `h-full`
                while this inner wrapper matches the active snap height. */}
            <Drawer.Content
              aria-label={t.routeToStand(stand)}
              className="edge-under absolute inset-x-0 bottom-0 z-20 flex h-full flex-col bg-ink px-3 pt-2 focus:outline-none"
            >
              <div
                className="flex flex-col"
                style={{
                  height: `calc(${activeSnap} - 8px)`,
                  paddingBottom: `calc(var(--safe-bottom) + ${compact ? space.md : space.lg}px)`,
                }}
              >
                {/* vaul centres a 44 px hit area on the handle: give the handle a real size (it was 0 px tall, so the
                    bar sat above the sheet's edge) and let the button fill that hit area */}
                <Drawer.Handle preventCycle className="!bg-transparent !h-5 !w-[92px] !opacity-100 mb-1 self-center">
                  <button
                    type="button"
                    aria-label={isExpanded ? t.collapseSteps : t.expandSteps}
                    aria-expanded={isExpanded}
                    onClick={toggleSheet}
                    className="flex h-full w-full items-center justify-center border-0 bg-transparent p-0"
                  >
                    <span className="h-1 w-9 bg-paper" aria-hidden="true" />
                  </button>
                </Drawer.Handle>

                {/* Closed, this row is all there is: it names the route description and how many steps it
                    has. A tap on it opens or closes the steps (like a pull on the sheet). */}
                <button
                  type="button"
                  onClick={() => {
                    // open or close: no third stop here (the handle still cycles through all)
                    tap();
                    setSnap(isExpanded ? COLLAPSED_SNAP : EXPANDED_SNAP);
                  }}
                  aria-expanded={isExpanded}
                  className="block w-full border-0 bg-transparent p-0 text-left text-inherit"
                >
                  <span className="block">
                    <Drawer.Title asChild>
                      <AppText as="h2" variant="title">
                        {t.routeSteps}
                      </AppText>
                    </Drawer.Title>
                    <Drawer.Description asChild>
                      <AppText as="p" variant="body" color={colors.textSoft} className="mt-0.5">
                        {t.stepsFromWall(steps.length)}
                      </AppText>
                    </Drawer.Description>
                  </span>
                </button>

                <div
                  className={`no-scrollbar flex flex-col transition-opacity duration-150 ${
                    isExpanded ? 'mt-3.5 min-h-0 flex-1 overflow-y-auto opacity-100' : 'pointer-events-none h-0 overflow-hidden opacity-0'
                  }`}
                  aria-hidden={!isExpanded}
                >
                  {/* grow, never shrink: with nothing below, the steps spread over the open sheet instead of
                      bunching at the top; with "More at stand" below, the content overflows and they keep gap-3 */}
                  <div className="flex flex-[1_0_auto] flex-col justify-evenly gap-3">
                    {steps.map((s, i) => (
                      <div key={i} className="flex items-center gap-3.5">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center bg-paper">
                          <AppText variant="bodyStrong" color={colors.ink} style={{ fontWeight: 700 }}>
                            {i + 1}
                          </AppText>
                        </div>
                        {/* regular, not light: light 300 next to the bold route words read as two different fonts */}
                        <AppText as="p" variant="bodyLg" className="flex-1" style={{ fontWeight: 400, lineHeight: '21px' }}>
                          {s}
                        </AppText>
                      </div>
                    ))}
                  </div>

                  {/* "More at stand" as on the detail page: the innovations at this stand from the export */}
                  {more.length > 0 ? (
                    <>
                      <AppText as="h2" variant="title" className="mt-8">
                        {t.moreAtStandHeading(stand)}
                      </AppText>
                      <div className="mt-4 flex flex-col gap-4 pb-2">
                        {more.map((m, i) => (
                          <MaterialCard key={m.id} item={m} index={i} lang={lang} size="sm" />
                        ))}
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      ) : null}
    </main>
  );
}
