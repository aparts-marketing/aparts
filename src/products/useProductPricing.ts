import { useCallback, useMemo, useRef, useState } from "react";
import type { UserRole } from "../more/menuConfig";
import {
  getBelowCostWarnings,
  hasPricingChanges,
  parseOptionalPriceToPaise,
  type ProductPricingInput,
  type ProductPricingPaise,
  type ProductPricingWarnings,
} from "./productPricing";

export type PriceFieldKey = keyof ProductPricingInput;

export interface UseProductPricingOptions {
  initialValues?: Partial<ProductPricingInput>;
  /** Role controls owner-only purchase cost visibility and cost warnings. */
  role?: UserRole;
}

export interface UseProductPricingResult {
  values: ProductPricingInput;
  paise: ProductPricingPaise;
  errors: Partial<Record<PriceFieldKey, string>>;
  warnings: ProductPricingWarnings;
  hasErrors: boolean;
  isDirty: boolean;
  canEditPurchasePrice: boolean;
  setPrice: (field: PriceFieldKey, nextValue: string) => void;
  markTouched: (field: PriceFieldKey) => void;
  markAllTouched: () => void;
  resetPricing: () => void;
}

const EMPTY_PRICING: ProductPricingInput = {
  purchasePrice: "",
  wholesalePrice: "",
  retailPrice: "",
};

/**
 * Controlled optional product pricing hook (Phase 07.4).
 *
 * - Keeps empty inputs as explicit `null` (never coerced to 0).
 * - Converts valid entries into exact integer INR paise.
 * - Exposes purchase cost & below-cost warnings strictly to `owner` role.
 * - Never auto-calculates selling prices or creates purchase bills/stock.
 */
export function useProductPricing({
  initialValues,
  role = "owner",
}: UseProductPricingOptions = {}): UseProductPricingResult {
  const initialRef = useRef<ProductPricingInput>({
    purchasePrice: initialValues?.purchasePrice ?? "",
    wholesalePrice: initialValues?.wholesalePrice ?? "",
    retailPrice: initialValues?.retailPrice ?? "",
  });

  const [values, setValues] = useState<ProductPricingInput>(
    () => initialRef.current,
  );
  const [touched, setTouched] = useState<Record<PriceFieldKey, boolean>>({
    purchasePrice: false,
    wholesalePrice: false,
    retailPrice: false,
  });

  const canEditPurchasePrice = role === "owner";

  const parsedPurchase = useMemo(
    () => parseOptionalPriceToPaise(values.purchasePrice),
    [values.purchasePrice],
  );
  const parsedWholesale = useMemo(
    () => parseOptionalPriceToPaise(values.wholesalePrice),
    [values.wholesalePrice],
  );
  const parsedRetail = useMemo(
    () => parseOptionalPriceToPaise(values.retailPrice),
    [values.retailPrice],
  );

  const paise = useMemo<ProductPricingPaise>(
    () => ({
      purchasePaise: canEditPurchasePrice ? parsedPurchase.paise : null,
      wholesalePaise: parsedWholesale.paise,
      retailPaise: parsedRetail.paise,
    }),
    [
      canEditPurchasePrice,
      parsedPurchase.paise,
      parsedRetail.paise,
      parsedWholesale.paise,
    ],
  );

  const rawErrors = useMemo<Partial<Record<PriceFieldKey, string>>>(
    () => ({
      ...(canEditPurchasePrice && parsedPurchase.error
        ? { purchasePrice: parsedPurchase.error }
        : {}),
      ...(parsedWholesale.error
        ? { wholesalePrice: parsedWholesale.error }
        : {}),
      ...(parsedRetail.error ? { retailPrice: parsedRetail.error } : {}),
    }),
    [
      canEditPurchasePrice,
      parsedPurchase.error,
      parsedRetail.error,
      parsedWholesale.error,
    ],
  );

  const errors = useMemo<Partial<Record<PriceFieldKey, string>>>(
    () => ({
      ...(touched.purchasePrice && rawErrors.purchasePrice
        ? { purchasePrice: rawErrors.purchasePrice }
        : {}),
      ...(touched.wholesalePrice && rawErrors.wholesalePrice
        ? { wholesalePrice: rawErrors.wholesalePrice }
        : {}),
      ...(touched.retailPrice && rawErrors.retailPrice
        ? { retailPrice: rawErrors.retailPrice }
        : {}),
    }),
    [rawErrors, touched],
  );

  const hasErrors = Object.keys(rawErrors).length > 0;

  const warnings = useMemo(
    () => getBelowCostWarnings(paise, role),
    [paise, role],
  );

  const isDirty = useMemo(
    () => hasPricingChanges(values, initialRef.current),
    [values],
  );

  const setPrice = useCallback((field: PriceFieldKey, nextValue: string) => {
    setValues((prev) =>
      prev[field] === nextValue ? prev : { ...prev, [field]: nextValue },
    );
  }, []);

  const markTouched = useCallback((field: PriceFieldKey) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }, []);

  const markAllTouched = useCallback(() => {
    setTouched({
      purchasePrice: true,
      wholesalePrice: true,
      retailPrice: true,
    });
  }, []);

  const resetPricing = useCallback(() => {
    setValues({ ...EMPTY_PRICING, ...initialRef.current });
    setTouched({
      purchasePrice: false,
      wholesalePrice: false,
      retailPrice: false,
    });
  }, []);

  return {
    values,
    paise,
    errors,
    warnings,
    hasErrors,
    isDirty,
    canEditPurchasePrice,
    setPrice,
    markTouched,
    markAllTouched,
    resetPricing,
  };
}
