import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';

import { HomePage } from '@/pages/home';
import { MaterialDetailPage } from '@/pages/material-detail';
import { MaterialListPage } from '@/pages/material-list';
import { AppStateProvider } from '@/state/app-state';
import { motionTokens } from '@/theme';

// Lazy-load Stand Finder so its map, gesture, and drawer dependencies stay out of the initial QR-scan bundle.
// React.lazy expects a default export, so we adapt the named StandFinderPage export here.
const loadStandFinder = () => import('@/pages/stand-finder').then((m) => ({ default: m.StandFinderPage }));
const StandFinderPage = lazy(loadStandFinder);

function routeDepth(pathname: string): number {
  if (pathname === '/') return 0;
  if (pathname === '/materials') return 1;
  if (pathname.startsWith('/materials/')) return 2;
  if (pathname.startsWith('/stand/')) return 3;
  return 0;
}

/**
 * Directional screen transitions matching DESIGN.md & native iOS stack feel:
 * - Home (0) ↔ Material List (1): vertical sheet slide (the wireframe moves down from the cloud into the list)
 * - Material List (1) ↔ Detail (2) ↔ Stand Finder (3): horizontal push/pop transition
 * - Same-depth swaps (Previous / Next on Detail): subtle cross-fade
 */
const EASE_IOS = motionTokens.ease;

type TransitionKind = 'slide-up' | 'slide-down' | 'push' | 'pop' | 'fade' | 'none';

function getVariants(kind: TransitionKind) {
  switch (kind) {
    case 'slide-up':
      return {
        initial: { y: '100%', opacity: 1 },
        animate: { y: '0%', opacity: 1 },
        exit: { opacity: 0.6 },
      };
    case 'slide-down':
      return {
        initial: { opacity: 0.75 },
        animate: { opacity: 1, y: '0%' },
        exit: { y: '100%', opacity: 1 },
      };
    case 'push':
      return {
        initial: { x: '24%', opacity: 0 },
        animate: { x: '0%', opacity: 1 },
        exit: { x: '-12%', opacity: 0 },
      };
    case 'pop':
      return {
        initial: { x: '-16%', opacity: 0 },
        animate: { x: '0%', opacity: 1 },
        exit: { x: '24%', opacity: 0 },
      };
    case 'fade':
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      };
    case 'none':
      return {
        initial: { opacity: 1 },
        animate: { opacity: 1 },
        exit: { opacity: 1 },
      };
  }
}

function computeKind(prevDepth: number, currentDepth: number): TransitionKind {
  if (prevDepth === 0 && currentDepth === 1) return 'slide-up';
  if (prevDepth === 1 && currentDepth === 0) return 'slide-down';
  if (currentDepth > prevDepth) return 'push';
  if (currentDepth < prevDepth) return 'pop';
  return 'fade';
}

function AnimatedRoutes() {
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [navState, setNavState] = useState<{ path: string; depth: number; kind: TransitionKind }>(() => ({
    path: location.pathname,
    depth: routeDepth(location.pathname),
    kind: 'none',
  }));

  // Derive the transition direction during render (React's "adjusting state when a prop changes" pattern)
  // rather than in useEffect (which would animate one frame too late) or a ref (disallowed during render in React 19).
  let activeKind = navState.kind;
  if (location.pathname !== navState.path) {
    const nextDepth = routeDepth(location.pathname);
    activeKind = computeKind(navState.depth, nextDepth);
    setNavState({ path: location.pathname, depth: nextDepth, kind: activeKind });
  }

  const kind: TransitionKind = reducedMotion ? 'none' : activeKind;
  const variants = getVariants(kind);
  const routeKey = location.pathname;

  return (
    // mode="popLayout" lets the incoming and outgoing screens overlap like a native mobile stack
    // instead of waiting for the old screen to finish exiting before mounting the new one.
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div
        key={routeKey}
        initial={variants.initial}
        animate={variants.animate}
        exit={variants.exit}
        transition={
          kind === 'none'
            ? { duration: 0 }
            : { duration: kind === 'fade' ? motionTokens.ui : motionTokens.panel, ease: EASE_IOS }
        }
        className="absolute inset-0 h-full w-full bg-bg will-change-transform"
      >
        {/* Pass the frozen location so the exiting screen keeps showing the old route while sliding out. */}
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/materials" element={<MaterialListPage />} />
          <Route path="/materials/:id" element={<MaterialDetailPage />} />
          <Route
            path="/stand/:stand"
            element={
              <Suspense fallback={<div className="h-full w-full bg-bg" />}>
                <StandFinderPage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export function App() {
  // Warm the lazy Stand Finder chunk once the initial screen is idle so opening a map feels instant.
  // Falls back to setTimeout on browsers without requestIdleCallback (e.g. older iOS Safari).
  useEffect(() => {
    const idle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(() => void loadStandFinder())
        : window.setTimeout(() => void loadStandFinder(), 1200);
    return () => {
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, []);

  // Edge to edge on phones (html.edge in index.css): the document scrolls by --edge-top so Safari
  // draws the site behind its bars, and is put back whenever something moves it (a tap on the
  // status bar scrolls to the top, a resize changes the layout).
  useEffect(() => {
    if (!window.matchMedia('(max-width: 519px) and (pointer: coarse)').matches) return;
    const root = document.documentElement;
    root.classList.add('edge');
    let timer = 0;
    const settle = () => {
      const top = parseFloat(getComputedStyle(root).getPropertyValue('--edge-top')) || 0;
      if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, left: 0, behavior: 'instant' });
    };
    const later = () => {
      clearTimeout(timer);
      timer = window.setTimeout(settle, 150);
    };
    settle();
    window.addEventListener('resize', settle);
    window.addEventListener('scroll', later, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', settle);
      window.removeEventListener('scroll', later);
      root.classList.remove('edge');
    };
  }, []);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <div className="app-shell">
        <AppStateProvider>
          <AnimatedRoutes />
        </AppStateProvider>
      </div>
    </BrowserRouter>
  );
}
