import { useGesture } from '@use-gesture/react';
import { animate, motion, useMotionValue } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Drawer } from 'vaul';

import { IsoMap } from '@/components/iso-map';
import { MaterialCard } from '@/components/material-card';
import { AppText, BrandHeader, Placeholder } from '@/components/ui';
import { atStand, byId, localizeAisle, localizeZone, UI_COPY } from '@/data';
import { standRouteInfo } from '@/data/venue';
import { navigateBack, tap, useAppState } from '@/state/app-state';
import { colors, space } from '@/theme';

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.6;
const COLLAPSED_SNAP = '116px';
const EXPANDED_SNAP = '304px';
const FULL_SHARE = 0.84; // third snap: the sheet over most of the page, for the stand's innovations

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
  const [snap, setSnap] = useState<number | string | null>(EXPANDED_SNAP);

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

  useGesture(
    {
      onDrag: ({ delta: [dx, dy], pinching }) => {
        if (pinching) return;
        const [nx, ny] = clampPan(transformRef.current.x + dx, transformRef.current.y + dy);
        transformRef.current.x = nx;
        transformRef.current.y = ny;
        panX.set(nx);
        panY.set(ny);
      },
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

  const springZoom = (nextZ: number) => {
    tap();
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZ));
    transformRef.current.z = clamped;
    animate(zoom, clamped, { type: 'spring', stiffness: 320, damping: 28 });
  };

  const resetView = () => {
    tap();
    transformRef.current = { x: 0, y: 0, z: 1 };
    animate(zoom, 1, { type: 'spring', stiffness: 320, damping: 28 });
    animate(panX, 0, { type: 'spring', stiffness: 320, damping: 28 });
    animate(panY, 0, { type: 'spring', stiffness: 320, damping: 28 });
  };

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
      {/* Same header and type hierarchy as the overview: «« / A@W, exhibitor, big heading */}
      <header className="relative shrink-0 pb-3" style={{ paddingTop: 'max(52px, calc(var(--safe-top) + 12px))' }}>
        <BrandHeader
          onBack={() => {
            tap();
            goBack();
          }}
          backLabel={t.back}
          homeLabel={t.toHome}
        />
        {/* The destination in the button's own words ("Route to"), so the tap's result is obvious */}
        <div className="mt-6 px-3">
          <AppText as="h1" variant="hero">
            <AppText as="span" variant="label" className="mb-1 block" style={{ opacity: 0.78 }}>
              {t.routeTo}
            </AppText>
            {t.standTag(stand)}
          </AppText>
          {exhibitor ? (
            <AppText as="div" variant="exhibitor" lines={1} className="mt-1">
              {exhibitor}
            </AppText>
          ) : null}
        </div>
      </header>

      {/* Interactive map viewport; bottom margin reserves the collapsed sheet height so the route stays centered above it */}
      <div
        ref={mapStageRef}
        className="relative min-h-0 flex-1 overflow-hidden cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none', marginBottom: COLLAPSED_SNAP }}
      >
        {mapSize.width > 0 && mapSize.height > 0 ? (
          // Center the 3× overscan IsoMap canvas (shifted by -width, -height) so GPU pan/zoom never exposes blank edges
          <motion.div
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
            />
          </motion.div>
        ) : null}

        {/* Stop pointerDown from bubbling to mapStageRef so tapping map controls never starts a drag */}
        <div
          className={`absolute right-4 z-10 flex flex-col ${compact ? 'top-9 gap-1' : 'top-10 gap-2'}`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {(['3d', '2d'] as const).map((m) => {
            const activeMode = mode === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={activeMode}
                aria-label={t.viewModeAria(m)}
                onClick={() => {
                  tap();
                  setMode(m);
                }}
                className="flex h-[44px] w-[44px] items-center justify-center border-0 transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none"
                style={{ backgroundColor: activeMode ? colors.paper : colors.ink }}
              >
                <AppText variant="label" color={activeMode ? colors.ink : colors.text}>
                  {m}
                </AppText>
              </button>
            );
          })}

          <button
            type="button"
            aria-label={t.zoomIn}
            onClick={() => springZoom(transformRef.current.z + 0.35)}
            className="flex h-[44px] w-[44px] items-center justify-center border-0 bg-paper transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none"
          >
            <AppText variant="heading" color={colors.ink}>+</AppText>
          </button>

          <button
            type="button"
            aria-label={t.zoomOut}
            onClick={() => springZoom(transformRef.current.z - 0.35)}
            className="flex h-[44px] w-[44px] items-center justify-center border-0 bg-paper transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none"
          >
            <AppText variant="heading" color={colors.ink}>–</AppText>
          </button>

          <button
            type="button"
            aria-label={t.resetMapView}
            onClick={resetView}
            className="flex h-[44px] w-[44px] items-center justify-center border-0 bg-paper transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none"
          >
            <span className="h-[14px] w-[14px] rounded-full border-2 border-ink" aria-hidden="true" />
          </button>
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
                <Drawer.Handle preventCycle className="!bg-transparent !h-auto !w-auto !opacity-100 mb-1 self-center">
                  <button
                    type="button"
                    aria-label={isExpanded ? t.collapseSteps : t.expandSteps}
                    aria-expanded={isExpanded}
                    onClick={toggleSheet}
                    className="flex border-0 bg-transparent px-7 py-2"
                  >
                    <span className="h-1 w-9 bg-paper" aria-hidden="true" />
                  </button>
                </Drawer.Handle>

                <Drawer.Title asChild>
                  <AppText as="h2" variant="cardHeading">
                    {t.routeToStand(stand)}
                  </AppText>
                </Drawer.Title>

                <Drawer.Description asChild>
                  <AppText as="p" variant="small" color={colors.textSoft} className="mt-1">
                    {t.fromInstallation}
                  </AppText>
                </Drawer.Description>

                <div
                  className={`no-scrollbar flex flex-col transition-opacity duration-150 ${
                    isExpanded ? 'mt-3.5 min-h-0 flex-1 overflow-y-auto opacity-100' : 'pointer-events-none h-0 overflow-hidden opacity-0'
                  }`}
                  aria-hidden={!isExpanded}
                >
                  <div className="flex flex-col gap-3">
                    {steps.map((s, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <div className="flex h-[24px] w-[24px] shrink-0 items-center justify-center bg-paper">
                          <AppText variant="tag" color={colors.ink}>
                            {i + 1}
                          </AppText>
                        </div>
                        <AppText as="p" variant="small" color={colors.textSoft} className="flex-1">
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
