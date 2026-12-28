import { CheckCircle2, Info, Minus, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, StatusBadge } from "../../design-system";
import { formatINRPaise } from "../../home/CurrencyFormatter";
import { sampleInventoryProducts } from "../../inventory/inventoryData";
import {
  getActiveBillingProducts,
  searchBillingProducts,
} from "../../billing/billingLogic";
import {
  calculateRefundBreakdown,
  type ExchangeItemSelection,
} from "../resolutionService";
import { calculateDraftTotals, getPermittedResolutions } from "../returnLogic";
import {
  RETURN_CONDITION_LABELS,
  RETURN_RESOLUTION_LABELS,
  type ReturnableInvoice,
  type ReturnDraft,
  type ReturnResolutionOption,
  type UserRole,
} from "../types";

export interface ResolutionStepProps {
  catalogProducts?: typeof sampleInventoryProducts;
  invoice: ReturnableInvoice;
  draft: ReturnDraft;
  role: UserRole;
  actorName: string;
  confirmErrors: readonly string[];
  isConfirming: boolean;
  onBack: () => void;
  onConfirm: (payload: {
    resolution: ReturnResolutionOption;
    exchangeItems: ExchangeItemSelection[];
    upiRefundRef: string;
    upiRefundConfirmed: boolean;
  }) => void;
}

export function ResolutionStep({
  catalogProducts = sampleInventoryProducts,
  invoice,
  draft,
  role,
  actorName,
  confirmErrors,
  isConfirming,
  onBack,
  onConfirm,
}: ResolutionStepProps) {
  const permitted = getPermittedResolutions(invoice);
  const defaultOption =
    (draft.preferredResolution &&
      permitted.find((p) => p.option === draft.preferredResolution && p.allowed)
        ?.option) ??
    permitted.find((p) => p.allowed)?.option ??
    "product_exchange";

  const [resolution, setResolution] =
    useState<ReturnResolutionOption>(defaultOption);
  const [outstandingFirst, setOutstandingFirst] = useState(true);
  const [upiRef, setUpiRef] = useState("");
  const [upiConfirmed, setUpiConfirmed] = useState(false);
  const [exchangeQuery, setExchangeQuery] = useState("");
  const [exchangeItems, setExchangeItems] = useState<ExchangeItemSelection[]>(
    [],
  );

  const totals = useMemo(
    () => calculateDraftTotals(invoice, draft),
    [draft, invoice],
  );

  const activeCatalog = useMemo(
    () => getActiveBillingProducts(catalogProducts),
    [catalogProducts],
  );

  const searchResults = useMemo(() => {
    if (resolution !== "product_exchange") return [];
    const list = searchBillingProducts(activeCatalog, exchangeQuery, "All");
    return list.slice(0, 6);
  }, [activeCatalog, exchangeQuery, resolution]);

  const replacementTotalPaise = exchangeItems.reduce(
    (s, e) => s + e.unitPricePaise * e.quantity,
    0,
  );

  const breakdown = useMemo(
    () =>
      calculateRefundBreakdown({
        invoice,
        eligibleReturnValuePaise: totals.totalReturnPaise,
        resolution,
        replacementTotalPaise,
        outstandingFirst,
      }),
    [
      invoice,
      outstandingFirst,
      replacementTotalPaise,
      resolution,
      totals.totalReturnPaise,
    ],
  );

  const handleAddExchange = (sku: string) => {
    const prod = activeCatalog.find((p) => p.sku === sku);
    if (!prod) return;
    const price =
      invoice.priceMode === "wholesale"
        ? prod.wholesalePricePaise
        : prod.retailPricePaise;
    if (price === null) return;
    const avail =
      prod.stock.mode === "counted" && typeof prod.stock.qty === "number"
        ? prod.stock.qty
        : null;
    setExchangeItems((prev) => {
      const idx = prev.findIndex((i) => i.sku === sku);
      if (idx >= 0) {
        return prev.map((it, i) =>
          i === idx ? { ...it, quantity: it.quantity + 1 } : it,
        );
      }
      return [
        ...prev,
        {
          sku: prod.sku,
          productName: prod.name,
          unitPricePaise: price,
          quantity: 1,
          trackingMode: prod.stock.mode,
          availableQty: avail,
        },
      ];
    });
  };

  const canSubmit =
    totals.canReview &&
    !isConfirming &&
    (resolution !== "upi_refund" ||
      breakdown.refundPayablePaise === 0 ||
      upiConfirmed) &&
    (resolution !== "product_exchange" || exchangeItems.length > 0);

  return (
    <div className="flex flex-col gap-3 pb-28">
      {/* Resolution Picker */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="text-[14px] font-bold text-fg-primary">
          Resolution Method
        </h2>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {permitted.map(({ option, allowed, note }) => {
            const active = resolution === option;
            return (
              <button
                key={option}
                type="button"
                disabled={!allowed}
                aria-pressed={active}
                data-testid={`resolution-${option}`}
                onClick={() => setResolution(option)}
                className={[
                  "ds-focus-ring flex min-h-[56px] flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors",
                  !allowed
                    ? "cursor-not-allowed border-edge-subtle bg-bg-subtle/60 opacity-60"
                    : active
                      ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                      : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                ].join(" ")}
              >
                <span className="text-[13px] font-bold">
                  {RETURN_RESOLUTION_LABELS[option]}
                </span>
                <span className="text-[11px] text-fg-secondary">{note}</span>
              </button>
            );
          })}
        </div>

        {!invoice.isWalkIn &&
          invoice.invoiceOutstandingPaise > 0 &&
          resolution !== "credit_adjustment" && (
            <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-lg border border-edge-subtle bg-surface-subtle px-3 py-2 text-[12px] text-fg-primary">
              <input
                type="checkbox"
                checked={outstandingFirst}
                onChange={(e) => setOutstandingFirst(e.target.checked)}
                className="h-4 w-4 accent-[var(--brand-primary)]"
              />
              <span>
                Adjust unpaid invoice outstanding first (
                {formatINRPaise(invoice.invoiceOutstandingPaise)})
              </span>
            </label>
          )}
      </section>

      {/* UPI Manual Refund Confirmation */}
      {resolution === "upi_refund" && breakdown.refundPayablePaise > 0 && (
        <section className="rounded-xl border border-info-border bg-info-soft p-4 text-[13px]">
          <p className="font-bold text-info-text">
            External UPI Refund Confirmation Required
          </p>
          <p className="mt-0.5 text-[12px] text-fg-secondary">
            Bank refunds are never verified automatically. Confirm manually
            after sending {formatINRPaise(breakdown.refundPayablePaise)}.
          </p>
          <input
            type="text"
            placeholder="Optional UPI / UTR reference"
            value={upiRef}
            onChange={(e) => setUpiRef(e.target.value)}
            className="ds-focus-ring mt-2.5 min-h-touch w-full rounded-lg border border-edge-default bg-surface px-3 text-[13px] text-fg-primary"
          />
          <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-fg-primary">
            <input
              type="checkbox"
              checked={upiConfirmed}
              onChange={(e) => setUpiConfirmed(e.target.checked)}
              className="h-4 w-4 accent-[var(--brand-primary)]"
            />
            <span>I confirm the external UPI refund has been sent</span>
          </label>
        </section>
      )}

      {/* Product Exchange Replacement Picker */}
      {resolution === "product_exchange" && (
        <section className="rounded-xl border border-edge-subtle bg-surface p-4">
          <h2 className="text-[14px] font-bold text-fg-primary">
            Replacement Products ({invoice.priceMode})
          </h2>
          <div className="relative mt-2">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted"
            />
            <input
              type="text"
              placeholder="Search replacement name or SKU..."
              value={exchangeQuery}
              onChange={(e) => setExchangeQuery(e.target.value)}
              className="ds-focus-ring min-h-touch w-full rounded-lg border border-edge-default bg-surface pl-9 pr-3 text-[13px] text-fg-primary"
            />
          </div>

          <ul className="mt-2 divide-y divide-edge-subtle rounded-lg border border-edge-subtle">
            {searchResults.map((p) => {
              const price =
                invoice.priceMode === "wholesale"
                  ? p.wholesalePricePaise
                  : p.retailPricePaise;
              const avail =
                p.stock.mode === "counted" && typeof p.stock.qty === "number"
                  ? p.stock.qty
                  : null;
              const canAdd = price !== null && (avail === null || avail > 0);
              return (
                <li
                  key={p.sku}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-fg-primary">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-fg-muted">
                      {p.sku} ·{" "}
                      {avail !== null ? `${avail} in stock` : "Manual"} ·{" "}
                      {price !== null ? formatINRPaise(price) : "No price"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canAdd}
                    onClick={() => handleAddExchange(p.sku)}
                    className="ds-focus-ring inline-flex min-h-[34px] shrink-0 items-center rounded-md border border-edge-default px-2.5 text-[12px] font-semibold text-fg-brand disabled:opacity-40"
                  >
                    + Add
                  </button>
                </li>
              );
            })}
          </ul>

          {exchangeItems.length > 0 && (
            <ul className="mt-3 divide-y divide-edge-subtle rounded-lg border border-brand-primary/40 bg-brand-primary-soft/20 px-3">
              {exchangeItems.map((ex) => (
                <li
                  key={ex.sku}
                  className="flex items-center justify-between gap-2 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-fg-primary">
                      {ex.productName}
                    </p>
                    <p className="ds-numeric text-fg-secondary">
                      {formatINRPaise(ex.unitPricePaise)} × {ex.quantity} ={" "}
                      {formatINRPaise(ex.unitPricePaise * ex.quantity)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setExchangeItems((prev) =>
                          prev.map((it) =>
                            it.sku === ex.sku
                              ? {
                                  ...it,
                                  quantity: Math.max(1, it.quantity - 1),
                                }
                              : it,
                          ),
                        )
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-edge-default bg-surface"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="ds-numeric w-6 text-center font-bold">
                      {ex.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExchangeItems((prev) =>
                          prev.map((it) =>
                            it.sku === ex.sku
                              ? {
                                  ...it,
                                  quantity:
                                    it.availableQty !== null
                                      ? Math.min(
                                          it.availableQty,
                                          it.quantity + 1,
                                        )
                                      : it.quantity + 1,
                                }
                              : it,
                          ),
                        )
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-edge-default bg-surface"
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove replacement"
                      onClick={() =>
                        setExchangeItems((prev) =>
                          prev.filter((it) => it.sku !== ex.sku),
                        )
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded text-error-text"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Refund / Credit / Exchange Breakdown */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
        <h2 className="mb-2 text-[14px] font-bold text-fg-primary">
          Financial Calculation Summary
        </h2>
        <dl className="flex flex-col gap-1.5">
          <div className="flex justify-between">
            <dt className="text-fg-secondary">Original Invoice Total</dt>
            <dd className="ds-numeric font-medium">
              {formatINRPaise(breakdown.originalInvoiceTotalPaise)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-fg-secondary">Amount Already Received</dt>
            <dd className="ds-numeric font-medium">
              {formatINRPaise(breakdown.amountAlreadyReceivedPaise)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-fg-secondary">Current Invoice Outstanding</dt>
            <dd className="ds-numeric font-medium">
              {formatINRPaise(breakdown.currentInvoiceOutstandingPaise)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-edge-subtle pt-1.5 font-semibold">
            <dt>Eligible Return Value</dt>
            <dd className="ds-numeric text-fg-brand">
              {formatINRPaise(breakdown.eligibleReturnValuePaise)}
            </dd>
          </div>
          {resolution === "product_exchange" && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Replacement Value</dt>
              <dd className="ds-numeric font-semibold">
                {formatINRPaise(replacementTotalPaise)}
              </dd>
            </div>
          )}
          <div className="flex justify-between text-success-text">
            <dt>Credit Balance Adjustment</dt>
            <dd className="ds-numeric font-bold">
              −{formatINRPaise(breakdown.creditAdjustmentPaise)}
            </dd>
          </div>
          {breakdown.customerPaysExtraPaise > 0 && (
            <div className="flex justify-between text-[15px] font-bold text-warning-text">
              <dt>Customer Pays Extra</dt>
              <dd className="ds-numeric">
                +{formatINRPaise(breakdown.customerPaysExtraPaise)}
              </dd>
            </div>
          )}
          <div className="flex justify-between text-[15px] font-bold text-fg-brand">
            <dt>Refund Payable to Customer</dt>
            <dd className="ds-numeric">
              {formatINRPaise(breakdown.refundPayablePaise)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-edge-subtle pt-1.5">
            <dt className="text-fg-secondary">Remaining Invoice Balance</dt>
            <dd className="ds-numeric font-bold">
              {formatINRPaise(breakdown.remainingInvoiceBalancePaise)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Stock Movement & Staff Summary */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[12px]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-bold text-fg-primary">
            Stock Movement Preview
          </h2>
          <StatusBadge variant="neutral">
            {actorName} ({role})
          </StatusBadge>
        </div>
        <ul className="mt-2 flex flex-col gap-1 text-fg-secondary">
          <li>
            • {RETURN_CONDITION_LABELS.good}: <strong>+{totals.goodQty}</strong>{" "}
            (restores sellable stock for counted items only)
          </li>
          <li>
            • Damaged / Defective:{" "}
            <strong>{totals.damagedOrDefectiveQty}</strong> (held separately,
            never restocked)
          </li>
          <li>
            • Pending Inspection: <strong>{totals.pendingInspectionQty}</strong>{" "}
            (on hold)
          </li>
          {resolution === "product_exchange" && exchangeItems.length > 0 && (
            <li>
              • Exchange Replacement:{" "}
              <strong>
                −{exchangeItems.reduce((s, e) => s + e.quantity, 0)}
              </strong>{" "}
              (deducted from sellable stock)
            </li>
          )}
        </ul>
      </section>

      {confirmErrors.length > 0 && (
        <ul
          role="alert"
          className="rounded-xl border border-error-border bg-error-soft px-3.5 py-2.5 text-[12px] text-error-text"
        >
          {confirmErrors.map((err) => (
            <li key={err}>• {err}</li>
          ))}
        </ul>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] leading-5 text-info-text">
        <Info size={16} className="mt-0.5 shrink-0" />
        <span>
          Confirming saves an immutable DEMO return with operation-ID duplicate
          protection. Shared production databases are never modified.
        </span>
      </div>

      {/* Sticky Confirm Bar */}
      <div className="fixed inset-x-0 bottom-[var(--returns-bottom,0px)] z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-3xl gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            className="min-h-touch flex-1"
          >
            Back
          </Button>
          <Button
            type="button"
            variant="primary"
            leadingIcon={<CheckCircle2 />}
            disabled={!canSubmit}
            data-testid="confirm-return-button"
            onClick={() =>
              onConfirm({
                resolution,
                exchangeItems,
                upiRefundRef: upiRef,
                upiRefundConfirmed: upiConfirmed,
              })
            }
            className="min-h-touch flex-1"
          >
            {isConfirming ? "Confirming..." : "Confirm Return"}
          </Button>
        </div>
      </div>
    </div>
  );
}
