import { useCallback, useMemo, useRef, useState } from "react";
import {
  buildInitialTrackedStock,
  createDefaultStockTrackingConfig,
  hasStockTrackingChanges,
  validateLowStockThreshold,
  type StockTrackingConfigState,
  type StockTrackingMode,
} from "./stockTrackingLogic";

export interface UseProductStockTrackingOptions {
  initialConfig?: StockTrackingConfigState;
}

export interface UseProductStockTrackingResult {
  config: StockTrackingConfigState;
  thresholdError: string | undefined;
  hasErrors: boolean;
  isDirty: boolean;
  setMode: (mode: StockTrackingMode) => void;
  setLowStockThreshold: (next: string) => void;
  markThresholdTouched: () => void;
  buildTrackedStock: () => ReturnType<typeof buildInitialTrackedStock>;
  resetStockTracking: () => void;
}

/**
 * Controlled hook for Add Product Stock Tracking configuration (Phase 07.5).
 *
 * - Defaults to Counted Stock (per-product Low Stock Alert Level = 5).
 * - Never assigns an opening stock quantity or manual level automatically.
 * - Ensures incompatible fields never coexist across tracking modes.
 */
export function useProductStockTracking({
  initialConfig,
}: UseProductStockTrackingOptions = {}): UseProductStockTrackingResult {
  const initialRef = useRef<StockTrackingConfigState>(
    initialConfig ?? createDefaultStockTrackingConfig(),
  );
  const [config, setConfig] = useState<StockTrackingConfigState>(
    () => initialRef.current,
  );
  const [thresholdTouched, setThresholdTouched] = useState(false);

  const thresholdCheck = useMemo(
    () =>
      config.mode === "counted"
        ? validateLowStockThreshold(config.lowStockThreshold)
        : { valid: true, value: null, error: undefined },
    [config.lowStockThreshold, config.mode],
  );

  const thresholdError =
    config.mode === "counted" && thresholdTouched
      ? thresholdCheck.error
      : undefined;

  const hasErrors = config.mode === "counted" && !thresholdCheck.valid;

  const isDirty = useMemo(
    () => hasStockTrackingChanges(config, initialRef.current),
    [config],
  );

  const setMode = useCallback((mode: StockTrackingMode) => {
    setConfig((prev) => (prev.mode === mode ? prev : { ...prev, mode }));
  }, []);

  const setLowStockThreshold = useCallback((lowStockThreshold: string) => {
    setConfig((prev) =>
      prev.lowStockThreshold === lowStockThreshold
        ? prev
        : { ...prev, lowStockThreshold },
    );
  }, []);

  const markThresholdTouched = useCallback(() => {
    setThresholdTouched(true);
  }, []);

  const buildTrackedStock = useCallback(
    () => buildInitialTrackedStock(config),
    [config],
  );

  const resetStockTracking = useCallback(() => {
    setConfig(createDefaultStockTrackingConfig());
    setThresholdTouched(false);
  }, []);

  return {
    config,
    thresholdError,
    hasErrors,
    isDirty,
    setMode,
    setLowStockThreshold,
    markThresholdTouched,
    buildTrackedStock,
    resetStockTracking,
  };
}
