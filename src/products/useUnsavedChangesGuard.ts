import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useNavigationGuard } from "../app/NavigationGuardContext";

interface GuardLocationState {
  __apartsDirtyGuard?: string;
  [key: string]: unknown;
}

export interface UseUnsavedChangesGuardOptions {
  isDirty: boolean;
  /** Route to replace with when leaving directly entered page without prior history. */
  fallbackPath: string;
}

export interface UseUnsavedChangesGuardResult {
  dialogOpen: boolean;
  requestLeave: (onProceed?: () => void) => void;
  continueEditing: () => void;
  discardChanges: () => void;
}

/**
 * Coordinates unsaved-change protection for BrowserRouter across:
 * - Page Header Back button
 * - Cancel button
 * - Internal app navigation (bottom nav, sidebar, logo, Global Search links)
 * - Browser / Android Back button (via a React Router history sentinel entry)
 * - Browser refresh / tab close (beforeunload)
 *
 * Plays safely with nested history-backed overlays (Global Search, Quick Preview,
 * Photo Viewer) and portal selection sheets (Category / Subcategory), because
 * popping a child layer preserves `__apartsDirtyGuard` in location.state.
 */
export function useUnsavedChangesGuard({
  isDirty,
  fallbackPath,
}: UseUnsavedChangesGuardOptions): UseUnsavedChangesGuardResult {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationGuard = useNavigationGuard();

  const [dialogOpen, setDialogOpen] = useState(false);

  // Unique token for this form instance's history sentinel entry.
  const tokenRef = useRef<string>(
    `guard-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`,
  );

  // Record the original entry index before any guard entry is pushed.
  const initialIdxRef = useRef<number | null>(
    typeof window !== "undefined"
      ? (((window.history.state as { idx?: number } | null)?.idx ?? null) as
          number | null)
      : null,
  );

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  const dialogOpenRef = useRef(dialogOpen);
  dialogOpenRef.current = dialogOpen;

  const pendingActionRef = useRef<(() => void) | null>(null);
  const wasOnGuardRef = useRef(false);
  const ignoringGuardPopRef = useRef(false);
  const isDiscardingRef = useRef(false);

  const locationState = (location.state ?? null) as GuardLocationState | null;
  const isOnGuardEntry = locationState?.__apartsDirtyGuard === tokenRef.current;

  const locationRef = useRef(location);
  locationRef.current = location;

  const leaveToPreviousScreen = useCallback(() => {
    const currentIdx =
      (window.history.state as { idx?: number } | null)?.idx ?? null;
    const originIdx = initialIdxRef.current;

    if (originIdx !== null && originIdx > 0 && currentIdx !== null) {
      // Pop back straight to the entry right before this page (e.g., /inventory or /).
      const targetIdx = originIdx - 1;
      const delta = targetIdx - currentIdx;
      if (delta < 0) {
        navigate(delta);
        return;
      }
    }

    navigate(fallbackPath, { replace: true });
  }, [fallbackPath, navigate]);

  const requestLeave = useCallback(
    (onProceed?: () => void) => {
      if (!isDirtyRef.current) {
        if (onProceed) {
          onProceed();
        } else {
          leaveToPreviousScreen();
        }
        return;
      }

      pendingActionRef.current = onProceed ?? null;
      setDialogOpen(true);
    },
    [leaveToPreviousScreen],
  );

  const continueEditing = useCallback(() => {
    pendingActionRef.current = null;
    ignoringGuardPopRef.current = false;
    setDialogOpen(false);
  }, []);

  const discardChanges = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    isDiscardingRef.current = true;
    isDirtyRef.current = false;
    setDialogOpen(false);

    if (action) {
      // Navigating to another explicit route (e.g. sidebar / bottom nav / global search link).
      // Replacing the guard sentinel avoids leaving a dead dirty entry in history.
      action();
      return;
    }

    leaveToPreviousScreen();
  }, [leaveToPreviousScreen]);

  // Register guard with AppShell NavigationGuardContext.
  useEffect(() => {
    if (!navigationGuard) return;
    return navigationGuard.registerGuard({
      isDirty: () => isDirtyRef.current,
      requestLeave: (onProceed) => {
        requestLeave(onProceed);
      },
      requestBack: () => {
        requestLeave();
      },
    });
  }, [navigationGuard, requestLeave]);

  // Push / clean up the React Router history sentinel as isDirty changes.
  useEffect(() => {
    if (isDiscardingRef.current) return;

    if (isDirty && !isOnGuardEntry && !dialogOpen && !wasOnGuardRef.current) {
      ignoringGuardPopRef.current = false;
      const loc = locationRef.current;
      const nextState: GuardLocationState = {
        ...((loc.state as Record<string, unknown> | null) ?? {}),
        __apartsDirtyGuard: tokenRef.current,
      };
      navigate(loc.pathname + loc.search + loc.hash, { state: nextState });
      return;
    }

    // If the user cleared their inputs back to empty/clean while sitting on the
    // guard entry, pop the sentinel silently so the next Back exits immediately.
    if (!isDirty && isOnGuardEntry && !dialogOpen) {
      const rawHistory = (window.history.state ?? null) as Record<
        string,
        unknown
      > | null;
      const hasChildSheet = Boolean(
        rawHistory?.__apartsPhotoActionSheet ||
        rawHistory?.__apartsCropEditor ||
        rawHistory?.__apartsSelectionSheet ||
        rawHistory?.__apartsSimilarSheet ||
        rawHistory?.__apartsComparePhotos,
      );
      if (hasChildSheet) return;
      ignoringGuardPopRef.current = true;
      navigate(-1);
    }
  }, [dialogOpen, isDirty, isOnGuardEntry, navigate]);

  // Detect when Android / Browser Back pops the guard sentinel entry.
  useEffect(() => {
    if (isOnGuardEntry) {
      wasOnGuardRef.current = true;
      ignoringGuardPopRef.current = false;
      return;
    }

    if (wasOnGuardRef.current) {
      wasOnGuardRef.current = false;
      if (ignoringGuardPopRef.current || isDiscardingRef.current) {
        ignoringGuardPopRef.current = false;
        return;
      }
      if (isDirtyRef.current && !dialogOpenRef.current) {
        pendingActionRef.current = null;
        setDialogOpen(true);
      }
    }
  }, [isOnGuardEntry]);

  // Standard browser tab close / reload warning when form has unsaved data.
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  return {
    dialogOpen,
    requestLeave,
    continueEditing,
    discardChanges,
  };
}
