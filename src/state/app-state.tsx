import { AnimatePresence, motion } from 'motion/react';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { NavigateFunction } from 'react-router';

import { detectDeviceLang, type Lang, UI_COPY } from '@/data';
import { colors, type } from '@/theme';

import { useWallLink, type WallLink, type WallMessage } from './wall-link';

/** Prototype state only: nothing is persisted, everything resets on reload (the wall link keeps its ids per tab). */
type AppState = {
  lang: Lang;
  setLang: (l: Lang) => void;
  pinned: Set<string>;
  togglePin: (id: string) => void;
  /** Ids of the list the visitor came from, for Previous / Next on the detail page. */
  results: string[];
  setResults: (ids: string[]) => void;
  toast: (message: string) => void;
  /** Steers this phone's zone on the touch wall (no-op unless opened from the wall's QR code). */
  wall: WallLink;
};

const Ctx = createContext<AppState | null>(null);

/** Progressive haptic feedback on supported mobile browsers; silent no-op on iOS Safari and desktop. */
export const tap = (kind: 'select' | 'success' = 'select') => {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(kind === 'success' ? [12, 30, 18] : 8);
    } catch {
      // Ignore blocked vibration calls prior to user gesture
    }
  }
};

/**
 * Navigates back within the React Router session if in-app history exists;
 * otherwise replaces to `fallback` so QR-code deep links never exit the app.
 *
 * Why `history.state.idx` instead of `window.history.length`: a visitor scanning a QR code
 * may land in a tab that already has earlier browser history, where `length > 1` is misleading.
 */
export function navigateBack(navigate: NavigateFunction, fallback: string) {
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  if (idx > 0) navigate(-1);
  else navigate(fallback, { replace: true });
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  // Initialize language from the visitor's browser/device locale (en / nl / fr, fallback en).
  const [lang, setLang] = useState<Lang>(detectDeviceLang);
  const langRef = useRef(lang);
  const [pinned, setPinned] = useState<Set<string>>(() => new Set());
  const pinnedRef = useRef(pinned);
  const [results, setResults] = useState<string[]>([]);
  const [toastItem, setToastItem] = useState<{ id: number; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    langRef.current = lang;
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Each toast gets a fresh timestamp id so rapid consecutive toasts re-trigger the entrance animation.
  const toast = useCallback((text: string) => {
    clearTimeout(timer.current);
    setToastItem({ id: Date.now(), text });
    timer.current = setTimeout(() => setToastItem(null), 1800);
  }, []);

  // Read/write through pinnedRef so togglePin keeps a stable function reference across renders.
  // That way, memoized MaterialCard rows do not all re-render when a single item is pinned.
  const togglePin = useCallback(
    (id: string) => {
      const wasPinned = pinnedRef.current.has(id);
      const next = new Set(pinnedRef.current);
      if (wasPinned) next.delete(id);
      else next.add(id);
      pinnedRef.current = next;
      setPinned(next);
      tap(wasPinned ? 'select' : 'success');
      const t = UI_COPY[langRef.current];
      toast(wasPinned ? t.unpinnedToast : t.pinnedToast);
    },
    [toast],
  );

  const wall = useWallLink(
    useCallback(
      (m: WallMessage) => {
        const t = UI_COPY[langRef.current];
        toast(m.kind === 'zone' ? t.wallZone(m.zone) : m.kind === 'waiting' ? t.wallWaiting : t.wallOffline);
      },
      [toast],
    ),
  );

  return (
    <Ctx.Provider value={{ lang, setLang, pinned, togglePin, results, setResults, toast, wall }}>
      {children}
      <div
        aria-live="polite"
        role="status"
        className="pointer-events-none absolute inset-x-0 z-50 flex justify-center px-5"
        style={{ bottom: 'calc(var(--safe-bottom) + 24px)' }}
      >
        <AnimatePresence mode="wait">
          {toastItem ? (
            <motion.div
              key={toastItem.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: 'easeOut' } }}
              exit={{ opacity: 0, y: 8, transition: { duration: 0.24, ease: 'easeIn' } }}
              className="rounded-full bg-paper px-[18px] py-3 text-ink select-none"
              style={{ ...type.bodyStrong, fontSize: '14px', color: colors.ink }}
            >
              {toastItem.text}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

export function useAppState() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState outside AppStateProvider');
  return v;
}
