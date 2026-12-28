import {
  AlertTriangle,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Button } from "../../design-system";
import type { InventoryProduct } from "../../inventory/inventoryData";
import {
  canOverrideBillingPrice,
  evaluateCartItemWarnings,
  formatBillingPrice,
  parseBillingUnitPriceInput,
} from "../billingLogic";
import type {
  BillingCartItem,
  BillingCartTotals,
  BillingPriceMode,
  UserRole,
} from "../types";

export interface BillingCartPanelProps {
  items: readonly BillingCartItem[];
  productsBySku: ReadonlyMap<string, InventoryProduct>;
  totals: BillingCartTotals;
  priceMode: BillingPriceMode;
  role: UserRole;
  onUpdateQty: (lineId: string, nextQty: number) => void;
  onUpdatePrice: (lineId: string, paise: number | null) => void;
  onToggleZeroConfirmed: (lineId: string, confirmed: boolean) => void;
  onRemoveItem: (lineId: string) => void;
  onClearBill: () => void;
  onOpenCheckout: () => void;
  /** Compact header omission when rendered inside mobile modal drawer. */
  hideHeader?: boolean;
}

function CartPriceEditor({
  item,
  canEdit,
  onUpdatePrice,
}: {
  item: BillingCartItem;
  canEdit: boolean;
  onUpdatePrice: (paise: number | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftVal, setDraftVal] = useState(
    item.unitPricePaise === null
      ? ""
      : item.unitPricePaise % 100 === 0
        ? String(item.unitPricePaise / 100)
        : (item.unitPricePaise / 100).toFixed(2),
  );
  const [err, setErr] = useState<string | null>(null);

  if (!canEdit && item.unitPricePaise !== null) {
    return (
      <span className="ds-numeric text-[12px] font-medium text-fg-secondary">
        {formatBillingPrice(item.unitPricePaise)} / pc
      </span>
    );
  }

  if (!editing) {
    return (
      <button
        type="button"
        disabled={!canEdit}
        data-testid={`edit-price-${item.sku}`}
        onClick={() => {
          setDraftVal(
            item.unitPricePaise === null
              ? ""
              : item.unitPricePaise % 100 === 0
                ? String(item.unitPricePaise / 100)
                : (item.unitPricePaise / 100).toFixed(2),
          );
          setErr(null);
          setEditing(true);
        }}
        className="ds-focus-ring ds-numeric rounded px-1 py-0.5 text-left text-[12px] font-semibold text-fg-brand underline-offset-2 hover:underline disabled:text-fg-secondary disabled:no-underline"
      >
        {item.unitPricePaise === null
          ? "Enter price"
          : `${formatBillingPrice(item.unitPricePaise)} / pc`}
        {item.isPriceOverridden && (
          <span className="ml-1 text-[10px] font-medium text-fg-muted">
            (manual)
          </span>
        )}
      </button>
    );
  }

  const commit = () => {
    const parsed = parseBillingUnitPriceInput(draftVal);
    if (!parsed.valid) {
      setErr(parsed.error ?? "Invalid price");
      return;
    }
    onUpdatePrice(parsed.paise);
    setErr(null);
    setEditing(false);
  };

  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1">
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          placeholder="0.00"
          data-testid={`price-input-${item.sku}`}
          value={draftVal}
          onChange={(e) => {
            setDraftVal(e.target.value);
            setErr(null);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(false);
          }}
          className="ds-focus-ring ds-numeric h-8 w-20 rounded border border-brand-primary bg-surface px-1.5 text-[12px] font-semibold"
        />
        <span className="text-[11px] text-fg-muted">₹</span>
      </div>
      {err && <span className="text-[10px] text-error-text">{err}</span>}
    </div>
  );
}

export function BillingCartPanel({
  items,
  productsBySku,
  totals,
  priceMode,
  role,
  onUpdateQty,
  onUpdatePrice,
  onToggleZeroConfirmed,
  onRemoveItem,
  onClearBill,
  onOpenCheckout,
  hideHeader = false,
}: BillingCartPanelProps) {
  const allowPriceOverride = canOverrideBillingPrice(role);

  return (
    <section
      data-testid="billing-cart-panel"
      className="flex flex-col overflow-hidden rounded-xl border border-edge-subtle bg-surface"
    >
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <ShoppingCart
              size={17}
              strokeWidth={2}
              className="text-fg-brand"
              aria-hidden="true"
            />
            <h2 className="text-[15px] font-bold text-fg-primary">
              Bill Cart ({totals.itemCount})
            </h2>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              data-testid="clear-bill-button"
              onClick={onClearBill}
              className="ds-focus-ring rounded-md px-2 py-1 text-[12px] font-semibold text-error-text hover:bg-error-soft"
            >
              Clear Bill
            </button>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div
          data-testid="billing-cart-empty"
          className="flex flex-col items-center gap-2 px-4 py-12 text-center"
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-subtle text-fg-muted">
            <ShoppingCart size={20} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <p className="text-[14px] font-semibold text-fg-primary">
            Your bill cart is empty
          </p>
          <p className="max-w-[220px] text-[12px] text-fg-secondary">
            Search and tap Add on any spare part to start building the bill.
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-edge-subtle overflow-y-auto lg:max-h-[calc(100dvh-320px)]">
            {items.map((item) => {
              const product = productsBySku.get(item.sku);
              const warnings = evaluateCartItemWarnings(item, product);
              const lineTotalPaise =
                item.unitPricePaise === null
                  ? null
                  : item.quantity * item.unitPricePaise;

              return (
                <li
                  key={item.lineId}
                  data-testid={`cart-line-${item.sku}`}
                  className="flex flex-col gap-2 px-3.5 py-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-[13px] font-semibold leading-4 text-fg-primary">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-fg-muted">
                        {item.sku}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      data-testid={`cart-remove-${item.sku}`}
                      onClick={() => onRemoveItem(item.lineId)}
                      className="ds-focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-error-soft hover:text-error-text"
                    >
                      <Trash2 size={16} strokeWidth={1.9} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center overflow-hidden rounded-lg border border-edge-default">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${item.name}`}
                        data-testid={`cart-dec-${item.sku}`}
                        onClick={() =>
                          onUpdateQty(
                            item.lineId,
                            Math.max(1, item.quantity - 1),
                          )
                        }
                        className="ds-focus-ring inline-flex h-10 w-10 items-center justify-center border-r border-edge-subtle hover:bg-surface-subtle"
                      >
                        <Minus size={15} strokeWidth={2.2} />
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`Quantity for ${item.name}`}
                        data-testid={`cart-qty-${item.sku}`}
                        value={String(item.quantity)}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "");
                          if (!digits) return;
                          const n = Number.parseInt(digits, 10);
                          if (Number.isSafeInteger(n) && n > 0 && n <= 99999) {
                            onUpdateQty(item.lineId, n);
                          }
                        }}
                        className="ds-focus-ring ds-numeric h-10 w-12 bg-transparent text-center text-[14px] font-bold text-fg-primary"
                      />
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${item.name}`}
                        data-testid={`cart-inc-${item.sku}`}
                        onClick={() =>
                          onUpdateQty(item.lineId, item.quantity + 1)
                        }
                        className="ds-focus-ring inline-flex h-10 w-10 items-center justify-center border-l border-edge-subtle hover:bg-surface-subtle"
                      >
                        <Plus size={15} strokeWidth={2.2} />
                      </button>
                    </div>

                    <div className="text-right">
                      <p
                        data-testid={`cart-line-total-${item.sku}`}
                        className="ds-numeric text-[14px] font-bold text-fg-primary"
                      >
                        {formatBillingPrice(lineTotalPaise)}
                      </p>
                      <CartPriceEditor
                        item={item}
                        canEdit={allowPriceOverride}
                        onUpdatePrice={(p) => onUpdatePrice(item.lineId, p)}
                      />
                    </div>
                  </div>

                  {item.unitPricePaise === 0 && (
                    <label className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-soft/60 px-2.5 py-1.5 text-[11px] text-warning-text">
                      <input
                        type="checkbox"
                        checked={Boolean(item.zeroPriceConfirmed)}
                        onChange={(e) =>
                          onToggleZeroConfirmed(item.lineId, e.target.checked)
                        }
                        className="mt-0.5 accent-brand-primary"
                      />
                      <span>Confirm genuine ₹0 selling price for this item.</span>
                    </label>
                  )}

                  {warnings.length > 0 && (
                    <div className="flex flex-col gap-1">
                      {warnings.map((w, idx) => (
                        <p
                          key={`${w.kind}-${idx}`}
                          data-testid={`cart-warning-${item.sku}-${w.kind}`}
                          className="inline-flex items-start gap-1.5 rounded-md border border-warning-border bg-warning-soft/70 px-2 py-1 text-[11px] font-medium text-warning-text"
                        >
                          <AlertTriangle
                            size={13}
                            strokeWidth={2.1}
                            className="mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{w.message}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-2.5 border-t border-edge-subtle bg-surface-subtle p-3.5">
            <div className="flex items-center justify-between text-[12px] text-fg-secondary">
              <span>
                {priceMode === "retail" ? "Retail" : "Wholesale"} ·{" "}
                {totals.itemCount} {totals.itemCount === 1 ? "item" : "items"} ·{" "}
                {totals.totalQuantity} pcs
              </span>
              {totals.missingPriceCount > 0 && (
                <span className="font-semibold text-warning-text">
                  {totals.missingPriceCount} price missing
                </span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-semibold text-fg-primary">
                Subtotal
              </span>
              <span
                data-testid="cart-subtotal"
                className="ds-numeric text-[20px] font-bold text-fg-brand"
              >
                {formatBillingPrice(totals.subtotalPaise)}
              </span>
            </div>
            <Button
              type="button"
              variant="primary"
              data-testid="cart-checkout-button"
              disabled={items.length === 0}
              onClick={onOpenCheckout}
              className="min-h-touch w-full"
            >
              Checkout
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
