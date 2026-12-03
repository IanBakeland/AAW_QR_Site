import { useGesture } from '@use-gesture/react';
import { animate, motion, useMotionValue } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Drawer } from 'vaul';

import { IsoMap } from '@/components/iso-map';
import { AppText, Button, ExampleBadge, Icon, IconButton, Placeholder } from '@/components/ui';
import { atStand, byId } from '@/data';
import { standRouteInfo } from '@/data/venue';
import { navigateBack, tap } from '@/state/app-state';
import { colors, space } from '@/theme';

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.6;
const COLLAPSED_SNAP = '196px';
const EXPANDED_SNAP = '388px';

export function StandFinderPage() {
  const { stand: standParam } = useParams<{ stand: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const parsed = Number(standParam);
  const stand = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 1;
  const from = searchParams.get('from') ?? undefined;
  const exhibitor = (from && byId(from)?.exhibitor) || atStand(stand)[0]?.exhibitor || '';

  const [mode, setMode] = useState<'3d' | '2d'>('3d');
  const [step, setStep] = useState(0); // 0 = not started, 1–3 = active leg
  const [snap, setSnap] = useState<number | string | null>(EXPANDED_SNAP);

  const pageRef = useRef<HTMLElement | null>(null);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const [compact, setCompact] = useState(false);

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

  const advance = () => {
    tap(step === 3 ? 'success' : 'select');
    if (step === 3) {
      goBack();
      return;
    }
    setStep((s) => s + 1);
  };

  const toggleSheet = () => {
    tap();
    setSnap((prev) => (prev === EXPANDED_SNAP ? COLLAPSED_SNAP : EXPANDED_SNAP));
  };

  const info = standRouteInfo(stand);
  const steps = [
    <>
      From the installation in the transit hall, walk <Placeholder>{`${info.direction} into Hall ${info.hall}`}</Placeholder>
    </>,
    <>
      Follow the <Placeholder>{info.aisleLabel}</Placeholder> towards the <Placeholder>{info.zone}</Placeholder>
    </>,
    <>
      Arrive at stand {stand} — marked orange in <Placeholder>{`Hall ${info.hall}`}</Placeholder>
    </>,
  ];

  const isExpanded = snap === EXPANDED_SNAP;

  return (
    <main
      ref={pageRef}
      className="relative flex h-full w-full flex-col overflow-hidden bg-bg"
      style={{ paddingTop: 'var(--safe-top)' }}
    >
      <header className="flex shrink-0 items-center gap-1 px-2 py-2">
        <IconButton
          aria-label="Back"
          onClick={() => {
            tap();
            goBack();
          }}
        >
          <Icon name="back" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <AppText as="div" variant="label" color={colors.muted} lines={1}>
            {exhibitor}
          </AppText>
          <AppText as="h1" variant="heading" style={{ fontSize: '22px', lineHeight: '26px' }}>
            Stand {stand}
          </AppText>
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
              progress={step}
              routeInfo={info}
            />
          </motion.div>
        ) : null}

        {/* Stop pointerDown from bubbling to mapStageRef so tapping map controls never starts a drag */}
        <div
          className={`absolute right-4 z-10 flex flex-col ${compact ? 'top-2 gap-1' : 'top-3 gap-2'}`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {(['3d', '2d'] as const).map((m) => {
            const activeMode = mode === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={activeMode}
                aria-label={`${m.toUpperCase()} view`}
                onClick={() => {
                  tap();
                  setMode(m);
                }}
                className="flex h-[44px] w-[44px] items-center justify-center border-0 transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none"
                style={{ backgroundColor: activeMode ? colors.paper : colors.raised }}
              >
                <AppText variant="label" color={activeMode ? colors.ink : colors.text}>
                  {m}
                </AppText>
              </button>
            );
          })}

          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => springZoom(transformRef.current.z + 0.35)}
            className="flex h-[44px] w-[44px] items-center justify-center border-0 bg-raised transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none"
          >
            <AppText variant="heading">+</AppText>
          </button>

          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => springZoom(transformRef.current.z - 0.35)}
            className="flex h-[44px] w-[44px] items-center justify-center border-0 bg-raised transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none"
          >
            <AppText variant="heading">–</AppText>
          </button>

          <button
            type="button"
            aria-label="Reset map view"
            onClick={resetView}
            className="flex h-[44px] w-[44px] items-center justify-center border-0 bg-raised transition-opacity duration-100 hover:opacity-90 active:opacity-65 select-none"
          >
            <span className="h-[14px] w-[14px] rounded-full border-2 border-text" aria-hidden="true" />
          </button>
        </div>

        <div className="pointer-events-none absolute right-[76px] bottom-3 left-4 z-10">
          <ExampleBadge label="Floor plan · mapped stand positions" />
        </div>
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
          snapPoints={[COLLAPSED_SNAP, EXPANDED_SNAP]}
          activeSnapPoint={snap}
          setActiveSnapPoint={setSnap}
        >
          <Drawer.Portal container={portalContainer}>
            {/* Vaul computes pixel snap offsets from the full container height, so Content must stay `h-full`
                while this inner wrapper matches the active snap height to keep the CTA pinned at the bottom. */}
            <Drawer.Content
              aria-label={`Route to stand ${stand}`}
              className="absolute inset-x-0 bottom-0 z-20 flex h-full flex-col border-t border-line bg-surface px-7 pt-2 focus:outline-none"
            >
              <div
                className="flex flex-col"
                style={{
                  height: `calc(${isExpanded ? EXPANDED_SNAP : COLLAPSED_SNAP} - 8px)`,
                  paddingBottom: `calc(var(--safe-bottom) + ${compact ? space.md : space.lg}px)`,
                }}
              >
                <Drawer.Handle preventCycle className="!bg-transparent !h-auto !w-auto !opacity-100 mb-1 self-center">
                  <button
                    type="button"
                    aria-label={isExpanded ? 'Collapse route steps' : 'Expand route steps'}
                    aria-expanded={isExpanded}
                    onClick={toggleSheet}
                    className="flex border-0 bg-transparent px-7 py-2"
                  >
                    <span className="h-1 w-9 rounded-full bg-faint" aria-hidden="true" />
                  </button>
                </Drawer.Handle>

                <Drawer.Title asChild>
                  <AppText as="h2" variant="heading" style={{ fontSize: compact ? '19px' : '21px' }}>
                    Route to stand {stand}
                  </AppText>
                </Drawer.Title>

                <Drawer.Description asChild>
                  <AppText as="p" variant="small" color={colors.muted} className="mt-0.5">
                    <Placeholder>{`~${info.meters} m · ${info.minutes} min walk`}</Placeholder> · from the installation
                  </AppText>
                </Drawer.Description>

                <div
                  className={`flex flex-col transition-opacity duration-150 ${
                    isExpanded ? 'mt-3.5 gap-3 opacity-100' : 'pointer-events-none h-0 overflow-hidden opacity-0'
                  }`}
                  aria-hidden={!isExpanded}
                >
                  {steps.map((s, i) => {
                    const active = step === i + 1 || (step === 0 && i === 0);
                    const done = step > i + 1;
                    return (
                      <div
                        key={i}
                        className={`flex items-center gap-3 ${!active && !done && step > 0 ? 'opacity-50' : ''}`}
                      >
                        <div
                          className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border border-paper"
                          style={{ backgroundColor: active || done ? colors.paper : 'transparent' }}
                        >
                          {done ? (
                            <Icon name="check" size={14} color={colors.ink} strokeWidth={2.6} />
                          ) : (
                            <AppText variant="label" color={active ? colors.ink : colors.text}>
                              {i + 1}
                            </AppText>
                          )}
                        </div>
                        <AppText
                          as="p"
                          variant="body"
                          color={colors.textSoft}
                          className="flex-1"
                          style={{ fontSize: '14px', lineHeight: '19px' }}
                        >
                          {s}
                        </AppText>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-auto pt-3">
                  <Button
                    label={step === 0 ? 'Show me the way' : step < 3 ? 'Next step' : "I'm at the stand"}
                    variant={step === 3 ? 'accent' : 'primary'}
                    onClick={advance}
                  />
                </div>
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      ) : null}
    </main>
  );
}
