import { Minus, Plus, Trash2 } from "lucide-react";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import { parseOptionalPriceToPaise } from "../../products/productPricing";
import { formatSupplierAmount } from "../../suppliers/utils/supplierFormatting";
import { getPreviewProductPhotoUrl } from "../services/purchaseDraftRepository";
import type {
  CalculatedPurchaseLine,
  PurchaseLineItem,
} from "../types/purchase";

export interface PurchaseItemCardProps {
  item: PurchaseLineItem;
  calculated?: CalculatedPurchaseLine;
  error?: {
    quantity?: string;
    unitRate?: string;
    zeroCost?: string;
  };
  amountsHidden: boolean;
  onChangeQuantity: (lineId: string, nextQty: string) => void;
  onChangeRate: (lineId: string, nextRate: string) => void;
  onToggleZeroCostConfirmed: (lineId: string, confirmed: boolean) => void;
  onRemove: (lineId: string) => void;
}

export function PurchaseItemCard({
  item,
  calculated,
  error,
  amountsHidden,
  onChangeQuantity,
  onChangeRate,
  onToggleZeroCostConfirmed,
  onRemove,
}: PurchaseItemCardProps) {
  const rateParsed = parseOptionalPriceToPaise(item.unitRateInput);
  const isExplicitZeroCost =
    rateParsed.status === "valid" && rateParsed.paise === 0;
  const qtyNum = Number.parseInt(item.quantityInput, 10);
  const canStepDown = Number.isFinite(qtyNum) && qtyNum > 1;

  const photo =
    typeof item.photoIndex === "number"
      ? item.photoIndex
      : (getPreviewProductPhotoUrl(item.productSku) ?? null);

  const hasError = Boolean(
    error?.quantity || error?.unitRate || error?.zeroCost,
  );

  return (
    <article
      data-testid={`purchase-line-${item.productSku}`}
      className={[
        "flex flex-col gap-3 rounded-xl border bg-surface p-3.5",
        hasError ? "border-error-border" : "border-edge-subtle",
      ].join(" ")}
    >
      <div className="flex items-start gap-3">
        <ProductThumbnail photo={photo} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="break-words text-[14px] font-semibold leading-5 text-fg-primary">
                {item.productName}
              </p>
              <p className="text-[11px] text-fg-muted">
                {item.productSku}
                {item.category ? ` · ${item.category}` : ""}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Remove ${item.productName}`}
              data-testid={`remove-line-${item.productSku}`}
              onClick={() => onRemove(item.id)}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-error-soft hover:text-error-text"
            >
              <Trash2 size={17} strokeWidth={1.9} />
            </button>
          </div>
        </div>
      </div>

      {/* Quantity + Unit Purchase Rate + Line Total */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[152px_1fr_auto] sm:items-end">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`qty-${item.id}`}
            className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted"
          >
            Billed Qty
          </label>
          <div className="flex items-center overflow-hidden rounded-lg border border-edge-default bg-surface">
            <button
              type="button"
              aria-label={`Decrease quantity for ${item.productName}`}
              disabled={!canStepDown}
              onClick={() =>
                onChangeQuantity(
                  item.id,
                  String(
                    Math.max(1, (Number.isFinite(qtyNum) ? qtyNum : 1) - 1),
                  ),
                )
              }
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center border-r border-edge-subtle text-fg-primary hover:bg-surface-subtle disabled:opacity-40"
            >
              <Minus size={16} strokeWidth={2.2} />
            </button>
            <input
              id={`qty-${item.id}`}
              type="text"
              inputMode="numeric"
              data-testid={`line-qty-${item.productSku}`}
              value={item.quantityInput}
              onChange={(e) => onChangeQuantity(item.id, e.target.value)}
              className="ds-focus-ring ds-numeric min-h-touch w-full min-w-[44px] bg-transparent px-1.5 text-center text-[15px] font-semibold text-fg-primary"
            />
            <button
              type="button"
              aria-label={`Increase quantity for ${item.productName}`}
              onClick={() =>
                onChangeQuantity(
                  item.id,
                  String(
                    (Number.isFinite(qtyNum) && qtyNum >= 0 ? qtyNum : 0) + 1,
                  ),
                )
              }
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center border-l border-edge-subtle text-fg-primary hover:bg-surface-subtle"
            >
              <Plus size={16} strokeWidth={2.2} />
            </button>
          </div>
          {error?.quantity && (
            <p role="alert" className="text-[11px] font-medium text-error-text">
              {error.quantity}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`rate-${item.id}`}
            className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted"
          >
            Unit Rate (₹)
          </label>
          <div className="relative flex items-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3 text-[14px] font-semibold text-fg-muted"
            >
              ₹
            </span>
            <input
              id={`rate-${item.id}`}
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              data-testid={`line-rate-${item.productSku}`}
              value={item.unitRateInput}
              onChange={(e) => onChangeRate(item.id, e.target.value)}
              className={[
                "ds-focus-ring ds-numeric min-h-touch w-full rounded-lg border bg-surface pl-7 pr-3 text-[15px] font-semibold text-fg-primary",
                error?.unitRate ? "border-error-border" : "border-edge-default",
              ].join(" ")}
            />
          </div>
          {error?.unitRate && (
            <p role="alert" className="text-[11px] font-medium text-error-text">
              {error.unitRate}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-edge-subtle pt-2 sm:flex-col sm:items-end sm:border-t-0 sm:pb-2 sm:pt-0">
          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Line Total
          </span>
          <span
            data-testid={`line-total-${item.productSku}`}
            className="ds-numeric text-[16px] font-bold text-fg-primary"
          >
            {calculated && calculated.unitRatePaise !== null
              ? formatSupplierAmount(
                  calculated.lineSubtotalPaise,
                  amountsHidden,
                )
              : "—"}
          </span>
        </div>
      </div>

      {/* Explicit zero-cost validation */}
      {isExplicitZeroCost && (
        <label
          data-testid={`zero-cost-confirm-${item.productSku}`}
          className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/60 px-3 py-2 text-[12px] text-warning-text"
        >
          <input
            type="checkbox"
            checked={Boolean(item.zeroCostConfirmed)}
            onChange={(e) =>
              onToggleZeroCostConfirmed(item.id, e.target.checked)
            }
            className="mt-0.5 h-4 w-4 accent-brand-primary"
          />
          <span>
            Confirm this item is intentionally received at ₹0 unit cost (e.g.
            free replacement or sample).
          </span>
        </label>
      )}
      {error?.zeroCost && (
        <p role="alert" className="text-[11px] font-medium text-error-text">
          {error.zeroCost}
        </p>
      )}
    </article>
  );
}
