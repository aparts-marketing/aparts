import { useCallback, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

interface PhotoViewerHistoryState {
  apartsPhotoSku?: string;
  apartsPhotoIndex?: number;
  apartsPhotoSession?: string;
}

/**
 * Manages history-backed state for ProductImageViewer so Android system Back
 * and browser Back close only the viewer while preserving scroll position,
 * category, filters, search query, and List/Grid view mode without reloading.
 */
export function useProductImageViewer() {
  const location = useLocation();
  const navigate = useNavigate();

  // Mount-scoped token prevents stale viewers after hard browser reloads.
  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );
  const triggerElRef = useRef<HTMLElement | null>(null);

  const historyState = (location.state ??
    null) as PhotoViewerHistoryState | null;
  const isThisSession =
    historyState?.apartsPhotoSession === sessionIdRef.current;

  const openSku = isThisSession ? (historyState?.apartsPhotoSku ?? null) : null;
  const initialIndex = isThisSession
    ? (historyState?.apartsPhotoIndex ?? 0)
    : 0;

  const openViewer = useCallback(
    (sku: string, index = 0, triggerEl?: HTMLElement | null) => {
      triggerElRef.current =
        triggerEl ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);

      const nextState: Record<string, unknown> = {
        ...((location.state as Record<string, unknown> | null) ?? {}),
        apartsPhotoSku: sku,
        apartsPhotoIndex: index,
        apartsPhotoSession: sessionIdRef.current,
      };
      navigate(
        {
          pathname: location.pathname,
          search: location.search,
        },
        { state: nextState },
      );
    },
    [location.pathname, location.search, location.state, navigate],
  );

  const closeViewer = useCallback(() => {
    if (!openSku) return;
    navigate(-1);
  }, [navigate, openSku]);

  return {
    openSku,
    initialIndex,
    triggerElRef,
    openViewer,
    closeViewer,
  };
}
