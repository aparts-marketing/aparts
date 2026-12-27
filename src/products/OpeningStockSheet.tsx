import { AlertCircle, Check, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import {
  MANUAL_STOCK_LEVELS,
  type ManualStockLevel,
} from "../home/stockAlerts";
import type { InventoryProduct } from "../inventory/inventoryData";
import { validateOpeningQuantity } from "./stockTrackingLogic";

export interface OpeningStockSheetProps {
  open: boolean;
  product: InventoryProduct | null;
  saving?: boolean;
  errorMessage?: string | null;
  onSave: (payload: {
    operationId: string;
    countedQty?: number;
    manualLevel?: ManualStockLevel;
    openingDate: string;
  }) => Promise<void> | void;
  onCancel: () => void;
}

function createOperationId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `op-open-${crypto.randomUUID()}`;
  }
  return `op-open-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Separate Opening Stock workflow sheet (Phase 07.5 Part E).
 *
 * - Counted: requires explicit non-negative whole number (`0` valid) + date.
 * - Manual: requires explicit level selection (High / Medium / Low / Very Low / Out of Stock).
 * - Uses a stable `operationId` so retrying never duplicates stock movements.
 */
export function OpeningStockSheet({
  open,
  product,
  saving = false,
  errorMessage = null,
  onSave,
  onCancel,
}: OpeningStockSheetProps) {
  const [qtyInput, setQtyInput] = useState("");
  const [manualLevel, setManualLevel] = useState<ManualStockLevel | null>(null);
  const [openingDate, setOpeningDate] = useState(todayIsoDate);
  const [localError, setLocalError] = useState<string | null>(null);
  const operationIdRef = useRef<string>(createOperationId());

  const qtyId = useId();
  const dateId = useId();

  useEffect(() => {
    if (open) {
      setQtyInput("");
      setManualLevel(null);
      setOpeningDate(todayIsoDate());
      setLocalError(null);
      operationIdRef.current = createOperationId();
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [open, product?.sku]);

  if (!open || !product || typeof document === "undefined") return null;

  const isCounted = product.stock.mode === "counted";
  const displayError = localError ?? errorMessage;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (isCounted) {
      const check = validateOpeningQuantity(qtyInput);
      if (!check.valid || check.value === null) {
        setLocalError(
          check.error ?? "Enter a whole number for the opening quantity.",
        );
        return;
      }
      setLocalError(null);
      void onSave({
        operationId: operationIdRef.current,
        countedQty: check.value,
        openingDate,
      });
    } else {
      if (!manualLevel) {
        setLocalError("Select an opening stock level.");
        return;
      }
      setLocalError(null);
      void onSave({
        operationId: operationIdRef.current,
        manualLevel,
        openingDate,
      });
    }
  };

  return createPortal(
    <div
      role="presentation"
      onClick={() => {
        if (!saving) onCancel();
      }}
      className="fixed inset-0 z-[65] flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <form
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="opening-stock-title"
        data-testid="opening-stock-sheet"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="flex max-h-[90dvh] w-full max-w-sm flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-md sm:rounded-2xl"
      >
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <h2
            id="opening-stock-title"
            className="text-[16px] font-semibold leading-6 text-fg-primary"
          >
            Set Opening Stock
          </h2>
          <button
            type="button"
            disabled={saving}
            aria-label="Close opening stock sheet"
            onClick={onCancel}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          <div className="flex items-center gap-3 rounded-lg border border-edge-subtle bg-surface-subtle p-2.5">
            <ProductThumbnail
              photo={product.photo}
              alt={product.name}
              size={48}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-fg-primary">
                {product.name}
              </p>
              <p className="ds-numeric text-[12px] text-fg-muted">
                SKU: {product.sku} ·{" "}
                {isCounted ? "Counted Stock" : "Manual Stock"}
              </p>
            </div>
          </div>

          {isCounted ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={qtyId}
                  className="text-[13px] font-semibold text-fg-primary"
                >
                  Opening Quantity
                </label>
                <div
                  className={[
                    "flex min-h-touch w-full items-center rounded-md border bg-surface",
                    displayError
                      ? "border-error-solid focus-within:border-error-solid focus-within:shadow-[var(--ds-focus-ring-error)]"
                      : "border-edge-default focus-within:border-edge-focus focus-within:shadow-[var(--ds-focus-ring)]",
                  ].join(" ")}
                >
                  <input
                    id={qtyId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={qtyInput}
                    placeholder="e.g. 25 or 0"
                    data-testid="opening-stock-qty-input"
                    onChange={(e) => {
                      setQtyInput(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    className="ds-numeric min-h-touch w-full min-w-0 bg-transparent pl-3 pr-2 text-[16px] text-fg-primary placeholder:text-fg-muted focus:outline-none"
                  />
                  <span className="inline-flex min-h-touch shrink-0 self-stretch items-center rounded-r-md border-l border-edge-subtle bg-surface-subtle px-3 text-[13px] font-semibold text-fg-secondary">
                    pcs
                  </span>
                </div>
                <p className="text-[12px] leading-4 text-fg-muted">
                  Low Stock Alert Level:{" "}
                  <strong className="ds-numeric text-fg-secondary">
                    {product.stock.mode === "counted"
                      ? `${product.stock.lowStockThreshold} pcs`
                      : "—"}
                  </strong>
                  . Zero (0) is allowed as an explicit opening quantity.
                </p>
              </div>
            </>
          ) : (
            <fieldset className="flex flex-col gap-2">
              <legend className="text-[13px] font-semibold text-fg-primary">
                Opening Stock Level
              </legend>
              <div className="flex flex-col gap-1.5">
                {MANUAL_STOCK_LEVELS.map((level) => {
                  const active = manualLevel === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={active}
                      data-testid={`opening-manual-level-${level.toLowerCase().replace(/\s+/g, "-")}`}
                      onClick={() => {
                        setManualLevel(level);
                        if (localError) setLocalError(null);
                      }}
                      className={[
                        "ds-focus-ring flex min-h-touch w-full items-center justify-between rounded-lg border px-3.5 text-left text-[14px] font-semibold transition-colors",
                        active
                          ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                          : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      <span>{level}</span>
                      {active && (
                        <Check size={17} strokeWidth={2.5} aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-[12px] leading-4 text-fg-muted">
                Stock levels are updated manually and do not track exact pieces.
              </p>
            </fieldset>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={dateId}
              className="text-[13px] font-semibold text-fg-primary"
            >
              Opening Stock Date
            </label>
            <input
              id={dateId}
              type="date"
              value={openingDate}
              data-testid="opening-stock-date-input"
              onChange={(e) => setOpeningDate(e.target.value)}
              className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[16px] text-fg-primary focus:border-edge-focus focus:outline-none"
            />
          </div>

          {displayError && (
            <p
              role="alert"
              data-testid="opening-stock-error"
              className="flex items-start gap-1.5 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium leading-4 text-error-text"
            >
              <AlertCircle
                size={15}
                strokeWidth={2}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>{displayError}</span>
            </p>
          )}

          <p className="text-[11px] leading-4 text-fg-muted">
            Recorded as a separate Opening Stock operation. Does not create a
            purchase bill or supplier dues.
          </p>
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:pb-3">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            data-testid="opening-stock-cancel"
            onClick={onCancel}
            className="min-h-touch w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={saving}
            data-testid="opening-stock-save"
            className="min-h-touch w-full sm:w-auto"
          >
            {saving ? "Saving..." : "Save Opening Stock"}
          </Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
