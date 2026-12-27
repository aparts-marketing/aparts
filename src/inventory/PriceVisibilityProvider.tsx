import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_PRICE_DISPLAY_MODE,
  getPriceVisibilityStorageKey,
  isPriceDisplayMode,
  readPriceDisplayMode,
  writePriceDisplayMode,
  type PriceDisplayMode,
} from "./priceVisibility";

export interface PriceVisibilityContextValue {
  mode: PriceDisplayMode;
  setMode: (next: PriceDisplayMode) => void;
}

const defaultContextValue: PriceVisibilityContextValue = {
  mode: DEFAULT_PRICE_DISPLAY_MODE,
  setMode: () => {},
};

const PriceVisibilityContext =
  createContext<PriceVisibilityContextValue>(defaultContextValue);

export interface PriceVisibilityProviderProps {
  /** Optional initial mode (defaults to reading localStorage synchronously). */
  initialMode?: PriceDisplayMode;
  /** Optional user scope for future user-specific preferences. */
  userId?: string;
  children: ReactNode;
}

/**
 * Provides shared Inventory price visibility state across List View, Grid View,
 * search results, and filtered inventory views. Initializes synchronously from
 * localStorage so hidden prices never flash on first paint.
 */
export function PriceVisibilityProvider({
  initialMode,
  userId,
  children,
}: PriceVisibilityProviderProps) {
  const [mode, setModeState] = useState<PriceDisplayMode>(
    () => initialMode ?? readPriceDisplayMode(userId),
  );

  const setMode = useCallback(
    (next: PriceDisplayMode) => {
      setModeState(next);
      writePriceDisplayMode(next, userId);
    },
    [userId],
  );

  // Keep preference synchronized if updated in another tab.
  useEffect(() => {
    const key = getPriceVisibilityStorageKey(userId);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === key && isPriceDisplayMode(e.newValue)) {
        setModeState(e.newValue);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [userId]);

  const value = useMemo<PriceVisibilityContextValue>(
    () => ({ mode, setMode }),
    [mode, setMode],
  );

  return (
    <PriceVisibilityContext.Provider value={value}>
      {children}
    </PriceVisibilityContext.Provider>
  );
}

export function usePriceVisibility(): PriceVisibilityContextValue {
  return useContext(PriceVisibilityContext);
}
