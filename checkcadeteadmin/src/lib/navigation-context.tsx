"use client";

import { createContext, useContext, useCallback, useRef, useState, type ReactNode } from "react";

interface NavigationContextValue {
  /** Whether a navigation is currently in progress. */
  isLoading: boolean;
  /** Incremented on each navigation start to force re-renders. */
  navigationKey: number;
  /** Call this when navigation starts (sidebar click, etc.). */
  startNavigation: () => void;
  /**
   * Call this from a page component when its data has finished loading and
   * the page is ready to be displayed. The progress bar will complete once
   * this is called.
   */
  ready: () => void;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

/** Maximum time (ms) the progress bar stays visible before auto-completing. */
const SAFETY_TIMEOUT_MS = 12_000;

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(false);
  const [navigationKey, setNavigationKey] = useState(0);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSafetyTimer = useCallback(() => {
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const startNavigation = useCallback(() => {
    clearSafetyTimer();
    setIsLoading(true);
    setNavigationKey((k) => k + 1);
    safetyTimerRef.current = setTimeout(() => {
      setIsLoading(false);
      safetyTimerRef.current = null;
    }, SAFETY_TIMEOUT_MS);
  }, [clearSafetyTimer]);

  const ready = useCallback(() => {
    clearSafetyTimer();
    setIsLoading(false);
  }, [clearSafetyTimer]);

  return (
    <NavigationContext.Provider value={{ isLoading, navigationKey, startNavigation, ready }}>
      {children}
    </NavigationContext.Provider>
  );
}

/**
 * Hook for page components to signal when they have finished loading.
 *
 * Usage:
 * ```tsx
 * export default function MyPage() {
 *   const { ready } = useNavigationReady();
 *   const [data, setData] = useState(null);
 *
 *   useEffect(() => {
 *     fetchData().then(setData).finally(ready);
 *   }, []);
 *
 *   if (!data) return <Skeleton />;
 *   return <div>{data.name}</div>;
 * }
 * ```
 */
export function useNavigationReady() {
  const ctx = useContext(NavigationContext);
  if (!ctx) {
    // Outside provider — return a no-op so pages don't need to guard.
    return { ready: () => {}, isLoading: false };
  }
  return { ready: ctx.ready, isLoading: ctx.isLoading };
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) {
    return { startNavigation: () => {}, isLoading: false, navigationKey: 0 };
  }
  return {
    startNavigation: ctx.startNavigation,
    isLoading: ctx.isLoading,
    navigationKey: ctx.navigationKey,
  };
}
