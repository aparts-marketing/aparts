import {
  createContext,
  useCallback,
  useContext,
  useRef,
  type ReactNode,
} from "react";

export interface ActiveNavigationGuard {
  /** Returns true when leaving the current screen would discard unsaved data. */
  isDirty: () => boolean;
  /** Opens a confirmation prompt and invokes onProceed only if confirmed. */
  requestLeave: (onProceed: () => void) => void;
  /** Handles the header Back button (may open discard confirmation or go back). */
  requestBack: () => void;
}

export interface NavigationGuardContextValue {
  registerGuard: (guard: ActiveNavigationGuard) => () => void;
  /** Runs onProceed immediately unless an active dirty guard intercepts it. */
  requestNavigation: (onProceed: () => void) => void;
  /** Triggers the active screen's Back handler if registered; returns true if handled. */
  triggerBack: () => boolean;
}

const NavigationGuardContext =
  createContext<NavigationGuardContextValue | null>(null);

/**
 * Lightweight navigation guard context for BrowserRouter so dirty forms
 * (Add Product, future Edit Product, Purchases, etc.) can intercept in-app
 * navigation links, bottom nav tabs, desktop sidebar links, and header Back
 * actions without switching away from BrowserRouter.
 */
export function NavigationGuardProvider({ children }: { children: ReactNode }) {
  const guardRef = useRef<ActiveNavigationGuard | null>(null);

  const registerGuard = useCallback((guard: ActiveNavigationGuard) => {
    guardRef.current = guard;
    return () => {
      if (guardRef.current === guard) {
        guardRef.current = null;
      }
    };
  }, []);

  const requestNavigation = useCallback((onProceed: () => void) => {
    const guard = guardRef.current;
    if (guard && guard.isDirty()) {
      guard.requestLeave(onProceed);
      return;
    }
    onProceed();
  }, []);

  const triggerBack = useCallback(() => {
    const guard = guardRef.current;
    if (!guard) return false;
    guard.requestBack();
    return true;
  }, []);

  return (
    <NavigationGuardContext.Provider
      value={{ registerGuard, requestNavigation, triggerBack }}
    >
      {children}
    </NavigationGuardContext.Provider>
  );
}

export function useNavigationGuard(): NavigationGuardContextValue | null {
  return useContext(NavigationGuardContext);
}
