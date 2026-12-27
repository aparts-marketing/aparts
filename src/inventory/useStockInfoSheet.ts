import { useCallback, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

interface StockSheetHistoryState {
  apartsStockSku?: string;
  apartsStockSession?: string;
}

/**
 * History-backed state for the read-only Stock Information bottom sheet so
 * Android system Back and browser Back close only the sheet while preserving
 * scroll position, category, filters, search query, and List/Grid view mode.
 */
export function useStockInfoSheet() {
  const location = useLocation();
  const navigate = useNavigate();

  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );
  const triggerElRef = useRef<HTMLElement | null>(null);

  const historyState = (location.state ??
    null) as StockSheetHistoryState | null;
  const isThisSession =
    historyState?.apartsStockSession === sessionIdRef.current;
  const openSku = isThisSession ? (historyState?.apartsStockSku ?? null) : null;

  const openStockInfo = useCallback(
    (sku: string, triggerEl?: HTMLElement | null) => {
      triggerElRef.current =
        triggerEl ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);

      const nextState: Record<string, unknown> = {
        ...((location.state as Record<string, unknown> | null) ?? {}),
        apartsStockSku: sku,
        apartsStockSession: sessionIdRef.current,
      };
      navigate(
        { pathname: location.pathname, search: location.search },
        { state: nextState },
      );
    },
    [location.pathname, location.search, location.state, navigate],
  );

  const closeStockInfo = useCallback(() => {
    if (!openSku) return;
    navigate(-1);
    const target = triggerElRef.current;
    if (target && target.isConnected) {
      requestAnimationFrame(() => target.focus({ preventScroll: true }));
    }
  }, [navigate, openSku]);

  return {
    openSku,
    openStockInfo,
    closeStockInfo,
  };
}
