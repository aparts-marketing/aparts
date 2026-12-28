import { ArrowLeft, ChevronRight, UserRound } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import { formatBillingPrice } from "../billingLogic";
import {
  canAllowCreditSale,
  canApplyBillingDiscount,
} from "../checkoutLogic";
import type {
  BillingCheckoutDraft,
  BillingCustomerRecord,
  BillingDiscount,
  BillingPaymentMethod,
  CalculatedCheckoutSummary,
} from "../checkoutTypes";
import type { BillingDraft, UserRole } from "../types";
import { CustomerSelectorSheet } from "./CustomerSelectorSheet";

export interface CheckoutSummaryViewProps {
  draft: BillingDraft;
  checkout: BillingCheckoutDraft;
  customers: readonly BillingCustomerRecord[];
  selectedCustomer: BillingCustomerRecord;
  summary: CalculatedCheckoutSummary;
  role: UserRole;
  onChangeCheckout: (
    updater: (prev: BillingCheckoutDraft) => BillingCheckoutDraft,
  ) => void;
  onSelectCustomer: (customer: BillingCustomerRecord, applyMode: boolean) => void;
  onCustomersUpdated: (
    all: BillingCustomerRecord[],
    selected: BillingCustomerRecord,
  ) => void;
  onBack: () => void;
  onReviewBill: () => void;
  stickyBottomOffsetClass?: string;
}

const CASH_SHORTCUTS = [100, 200, 500, 1000, 2000] as const;

const PAYMENT_METHODS: readonly {
  value: BillingPaymentMethod;
  label: string;
}[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "credit", label: "Credit" },
  { value: "partial", label: "Partial" },
  { value: "mixed", label: "Cash + UPI" },
];

function paiseToInput(paise: number): string {
  if (paise <= 0) return "";
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

/**
 * Complete Phase 12.2 Checkout screen:
 * Customer Selection, Item & Bill Discounts, Bill Summary, Cash/UPI/Credit/Partial/Mixed Payments,
 * and sticky Review Bill trigger.
 */
export function CheckoutSummaryView({
  draft,
  checkout,
  customers,
  selectedCustomer,
  summary,
  role,
  onChangeCheckout,
  onSelectCustomer,
  onCustomersUpdated,
  onBack,
  onReviewBill,
  stickyBottomOffsetClass = "bottom-0",
}: CheckoutSummaryViewProps) {
  const [customerSheetOpen, setCustomerSheetOpen] = useState(false);
  const [pendingCustomer, setPendingCustomer] =
    useState<BillingCustomerRecord | null>(null);

  const allowDiscount = canApplyBillingDiscount(role);
  const allowCredit = canAllowCreditSale(role);
  const { payment } = checkout;

  const handleCustomerPicked = (customer: BillingCustomerRecord) => {
    if (customer.type !== draft.priceMode && draft.items.length > 0) {
      setPendingCustomer(customer);
      return;
    }
    onSelectCustomer(customer, false);
  };

  const setItemDiscount = (lineId: string, patch: Partial<BillingDiscount>) => {
    onChangeCheckout((prev) => {
      const current = prev.itemDiscounts[lineId] ?? {
        mode: "amount" as const,
        value: "",
      };
      return {
        ...prev,
        itemDiscounts: {
          ...prev.itemDiscounts,
          [lineId]: { ...current, ...patch },
        },
      };
    });
  };

  const fillExact = () => {
    const exact = paiseToInput(summary.grandTotalPaise);
    onChangeCheckout((prev) => ({
      ...prev,
      payment:
        prev.payment.method === "upi"
          ? { ...prev.payment, upiInput: exact }
          : { ...prev.payment, cashInput: exact },
    }));
  };

  return (
    <div
      data-testid="checkout-summary-view"
      className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-4 pb-32 md:px-6 md:py-5"
    >
      {/* Header */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Back to cart"
          onClick={onBack}
          className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>
        <div>
          <h1 className="text-[20px] font-bold leading-6 text-fg-primary">
            Checkout
          </h1>
          <p className="text-[12px] text-fg-secondary">
            {draft.priceMode === "retail" ? "Retail" : "Wholesale"} ·{" "}
            {summary.itemCount} items · {summary.totalQuantity} pcs
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="flex flex-col gap-4">
          {/* 1. Customer Selection */}
          <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Customer
              </h2>
              {!selectedCustomer.isWalkIn && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectCustomer(
                      customers.find((c) => c.isWalkIn) ?? selectedCustomer,
                      false,
                    )
                  }
                  className="ds-focus-ring rounded px-1.5 py-0.5 text-[11px] font-semibold text-error-text hover:bg-error-soft"
                >
                  Remove
                </button>
              )}
            </div>
            <button
              type="button"
              data-testid="open-customer-selector"
              onClick={() => setCustomerSheetOpen(true)}
              className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 rounded-lg border border-edge-default bg-surface px-3 py-2 text-left hover:bg-surface-subtle"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-fg-muted">
                  <UserRound size={17} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[14px] font-semibold text-fg-primary">
                      {selectedCustomer.name}
                    </span>
                    <StatusBadge
                      variant={
                        selectedCustomer.type === "wholesale"
                          ? "info"
                          : "neutral"
                      }
                    >
                      {selectedCustomer.type === "wholesale"
                        ? "Wholesale"
                        : "Retail"}
                    </StatusBadge>
                  </div>
                  {role === "owner" &&
                    !selectedCustomer.isWalkIn &&
                    selectedCustomer.outstandingPaise > 0 && (
                      <p className="ds-numeric text-[11px] font-semibold text-warning-text">
                        Previous due:{" "}
                        {formatBillingPrice(selectedCustomer.outstandingPaise)}
                      </p>
                    )}
                </div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-fg-muted" />
            </button>
          </section>

          {/* 2. Discounts (Owner only) */}
          <section className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Discounts
              </h2>
              {allowDiscount &&
                (checkout.billDiscount.value ||
                  Object.values(checkout.itemDiscounts).some((d) => d.value)) && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeCheckout((prev) => ({
                        ...prev,
                        itemDiscounts: {},
                        billDiscount: { mode: "amount", value: "" },
                      }))
                    }
                    className="ds-focus-ring rounded px-1.5 py-0.5 text-[11px] font-semibold text-error-text hover:bg-error-soft"
                  >
                    Clear Discounts
                  </button>
                )}
            </div>

            {!allowDiscount ? (
              <p className="text-[12px] text-fg-muted">
                Discounts are restricted to the Owner account.
              </p>
            ) : (
              <>
                {/* Item-level discounts */}
                <ul className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle">
                  {draft.items.map((item) => {
                    const disc = checkout.itemDiscounts[item.lineId] ?? {
                      mode: "amount" as const,
                      value: "",
                    };
                    const lineCalc = summary.lines.find(
                      (l) => l.lineId === item.lineId,
                    );
                    return (
                      <li
                        key={item.lineId}
                        className="flex flex-col gap-1.5 px-3 py-2 text-[12px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-fg-primary">
                            {item.name}
                          </span>
                          <span className="ds-numeric shrink-0 text-fg-secondary">
                            {formatBillingPrice(lineCalc?.grossPaise ?? 0)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            aria-label={`Discount mode for ${item.name}`}
                            value={disc.mode}
                            onChange={(e) =>
                              setItemDiscount(item.lineId, {
                                mode: e.target.value as "amount" | "percent",
                              })
                            }
                            className="ds-focus-ring h-9 rounded border border-edge-default bg-surface px-1.5 text-[12px]"
                          >
                            <option value="amount">₹</option>
                            <option value="percent">%</option>
                          </select>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="Item discount"
                            value={disc.value}
                            onChange={(e) =>
                              setItemDiscount(item.lineId, {
                                value: e.target.value,
                              })
                            }
                            className="ds-focus-ring ds-numeric h-9 min-w-0 flex-1 rounded border border-edge-default px-2.5 text-[13px]"
                          />
                        </div>
                        {lineCalc?.itemDiscountError && (
                          <p className="text-[11px] font-medium text-error-text">
                            {lineCalc.itemDiscountError}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Bill-level discount */}
                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-fg-primary">
                    Bill Discount
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-edge-default p-0.5">
                      {(["amount", "percent"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={checkout.billDiscount.mode === m}
                          onClick={() =>
                            onChangeCheckout((prev) => ({
                              ...prev,
                              billDiscount: { ...prev.billDiscount, mode: m },
                            }))
                          }
                          className={[
                            "ds-focus-ring h-9 rounded-md px-2.5 text-[12px] font-semibold",
                            checkout.billDiscount.mode === m
                              ? "bg-brand-primary text-fg-on-brand"
                              : "text-fg-secondary",
                          ].join(" ")}
                        >
                          {m === "amount" ? "₹" : "%"}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0"
                      data-testid="bill-discount-input"
                      value={checkout.billDiscount.value}
                      onChange={(e) =>
                        onChangeCheckout((prev) => ({
                          ...prev,
                          billDiscount: {
                            ...prev.billDiscount,
                            value: e.target.value,
                          },
                        }))
                      }
                      className="ds-focus-ring ds-numeric min-h-touch min-w-0 flex-1 rounded-lg border border-edge-default px-3 text-[15px] font-semibold"
                    />
                  </div>
                  {summary.billDiscountError && (
                    <p className="text-[11px] font-medium text-error-text">
                      {summary.billDiscountError}
                    </p>
                  )}
                </div>
              </>
            )}
          </section>

          {/* 3. Payment Methods */}
          <section className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-4">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Payment Method
            </h2>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {PAYMENT_METHODS.map((pm) => {
                const disabled =
                  !allowCredit &&
                  (pm.value === "credit" || pm.value === "partial");
                const active = payment.method === pm.value;
                return (
                  <button
                    key={pm.value}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    data-testid={`checkout-method-${pm.value}`}
                    onClick={() =>
                      onChangeCheckout((prev) => ({
                        ...prev,
                        payment: { ...prev.payment, method: pm.value },
                      }))
                    }
                    className={[
                      "ds-focus-ring min-h-touch rounded-lg border px-2 text-[12px] font-semibold transition-colors disabled:opacity-40",
                      active
                        ? "border-brand-primary bg-brand-primary text-fg-on-brand"
                        : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                    ].join(" ")}
                  >
                    {pm.label}
                  </button>
                );
              })}
            </div>

            {/* Cash */}
            {payment.method === "cash" && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Cash received (₹)"
                    data-testid="checkout-cash-input"
                    value={payment.cashInput}
                    onChange={(e) =>
                      onChangeCheckout((prev) => ({
                        ...prev,
                        payment: { ...prev.payment, cashInput: e.target.value },
                      }))
                    }
                    className="ds-focus-ring ds-numeric min-h-touch min-w-0 flex-1 rounded-lg border border-edge-default px-3 text-[16px] font-bold"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="checkout-exact-cash"
                    onClick={fillExact}
                    className="min-h-touch shrink-0"
                  >
                    Exact
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CASH_SHORTCUTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() =>
                        onChangeCheckout((prev) => ({
                          ...prev,
                          payment: {
                            ...prev.payment,
                            cashInput: String(amt),
                          },
                        }))
                      }
                      className="ds-focus-ring ds-numeric min-h-[36px] rounded-full border border-edge-default bg-surface-subtle px-3 text-[12px] font-semibold hover:bg-bg-subtle"
                    >
                      ₹{amt.toLocaleString("en-IN")}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* UPI */}
            {payment.method === "upi" && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="UPI amount (₹)"
                    data-testid="checkout-upi-input"
                    value={payment.upiInput}
                    onChange={(e) =>
                      onChangeCheckout((prev) => ({
                        ...prev,
                        payment: { ...prev.payment, upiInput: e.target.value },
                      }))
                    }
                    className="ds-focus-ring ds-numeric min-h-touch min-w-0 flex-1 rounded-lg border border-edge-default px-3 text-[16px] font-bold"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={fillExact}
                    className="min-h-touch shrink-0"
                  >
                    Exact
                  </Button>
                </div>
                <input
                  type="text"
                  placeholder="UPI transaction ref (optional)"
                  value={payment.upiReference}
                  onChange={(e) =>
                    onChangeCheckout((prev) => ({
                      ...prev,
                      payment: {
                        ...prev.payment,
                        upiReference: e.target.value,
                      },
                    }))
                  }
                  className="ds-focus-ring min-h-[40px] rounded-lg border border-edge-default px-3 text-[13px]"
                />
                <label className="flex items-start gap-2 rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text">
                  <input
                    type="checkbox"
                    checked={payment.upiConfirmed}
                    data-testid="checkout-upi-confirm"
                    onChange={(e) =>
                      onChangeCheckout((prev) => ({
                        ...prev,
                        payment: {
                          ...prev.payment,
                          upiConfirmed: e.target.checked,
                        },
                      }))
                    }
                    className="mt-0.5 accent-brand-primary"
                  />
                  <span>
                    I have manually verified that the UPI payment was received
                    (no automatic bank check).
                  </span>
                </label>
              </div>
            )}

            {/* Credit */}
            {payment.method === "credit" && (
              <div className="rounded-lg border border-warning-border bg-warning-soft/60 px-3 py-2.5 text-[12px] text-warning-text">
                Full bill amount (
                <strong className="ds-numeric">
                  {formatBillingPrice(summary.grandTotalPaise)}
                </strong>
                ) will be recorded as credit. Requires a valid selected
                customer.
              </div>
            )}

            {/* Partial */}
            {payment.method === "partial" && (
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {(["cash", "upi"] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      aria-pressed={payment.partialChannel === ch}
                      onClick={() =>
                        onChangeCheckout((prev) => ({
                          ...prev,
                          payment: { ...prev.payment, partialChannel: ch },
                        }))
                      }
                      className={[
                        "ds-focus-ring min-h-[38px] rounded-lg border text-[12px] font-semibold uppercase",
                        payment.partialChannel === ch
                          ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                          : "border-edge-default text-fg-secondary",
                      ].join(" ")}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={`Received ${payment.partialChannel.toUpperCase()} amount (₹)`}
                  data-testid="checkout-partial-input"
                  value={
                    payment.partialChannel === "cash"
                      ? payment.cashInput
                      : payment.upiInput
                  }
                  onChange={(e) =>
                    onChangeCheckout((prev) => ({
                      ...prev,
                      payment:
                        prev.payment.partialChannel === "cash"
                          ? { ...prev.payment, cashInput: e.target.value }
                          : { ...prev.payment, upiInput: e.target.value },
                    }))
                  }
                  className="ds-focus-ring ds-numeric min-h-touch rounded-lg border border-edge-default px-3 text-[16px] font-bold"
                />
                {payment.partialChannel === "upi" && (
                  <label className="flex items-start gap-2 rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text">
                    <input
                      type="checkbox"
                      checked={payment.upiConfirmed}
                      onChange={(e) =>
                        onChangeCheckout((prev) => ({
                          ...prev,
                          payment: {
                            ...prev.payment,
                            upiConfirmed: e.target.checked,
                          },
                        }))
                      }
                      className="mt-0.5 accent-brand-primary"
                    />
                    <span>I manually confirmed UPI receipt.</span>
                  </label>
                )}
              </div>
            )}

            {/* Mixed Cash + UPI */}
            {payment.method === "mixed" && (
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-[12px] font-semibold">
                    <span>Cash (₹)</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      data-testid="checkout-mixed-cash"
                      value={payment.cashInput}
                      onChange={(e) =>
                        onChangeCheckout((prev) => ({
                          ...prev,
                          payment: {
                            ...prev.payment,
                            cashInput: e.target.value,
                          },
                        }))
                      }
                      className="ds-focus-ring ds-numeric min-h-touch rounded-lg border border-edge-default px-3 text-[15px] font-bold"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] font-semibold">
                    <span>UPI (₹)</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      data-testid="checkout-mixed-upi"
                      value={payment.upiInput}
                      onChange={(e) =>
                        onChangeCheckout((prev) => ({
                          ...prev,
                          payment: {
                            ...prev.payment,
                            upiInput: e.target.value,
                          },
                        }))
                      }
                      className="ds-focus-ring ds-numeric min-h-touch rounded-lg border border-edge-default px-3 text-[15px] font-bold"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="UPI transaction ref (optional)"
                  value={payment.upiReference}
                  onChange={(e) =>
                    onChangeCheckout((prev) => ({
                      ...prev,
                      payment: {
                        ...prev.payment,
                        upiReference: e.target.value,
                      },
                    }))
                  }
                  className="ds-focus-ring min-h-[40px] rounded-lg border border-edge-default px-3 text-[13px]"
                />
                {summary.upiReceivedPaise > 0 && (
                  <label className="flex items-start gap-2 rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text">
                    <input
                      type="checkbox"
                      checked={payment.upiConfirmed}
                      onChange={(e) =>
                        onChangeCheckout((prev) => ({
                          ...prev,
                          payment: {
                            ...prev.payment,
                            upiConfirmed: e.target.checked,
                          },
                        }))
                      }
                      className="mt-0.5 accent-brand-primary"
                    />
                    <span>I manually confirmed UPI payment receipt.</span>
                  </label>
                )}
              </div>
            )}

            {/* Inline Validation Messages */}
            {summary.validationErrors.length > 0 && (
              <ul
                role="alert"
                data-testid="checkout-validation-errors"
                className="flex flex-col gap-1 rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
              >
                {summary.validationErrors.map((err, i) => (
                  <li key={i}>• {err}</li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Sticky Bill Summary */}
        <aside className="rounded-xl border border-edge-subtle bg-surface p-4 lg:sticky lg:top-[72px]">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Bill Summary
          </h2>
          <dl className="mt-2.5 flex flex-col gap-1.5 text-[13px]">
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Items / Qty</dt>
              <dd className="ds-numeric font-medium">
                {summary.itemCount} / {summary.totalQuantity} pcs
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Subtotal</dt>
              <dd className="ds-numeric font-medium">
                {formatBillingPrice(summary.grossSubtotalPaise)}
              </dd>
            </div>
            {summary.itemDiscountsTotalPaise > 0 && (
              <div className="flex justify-between text-success-text">
                <dt>Item Discounts</dt>
                <dd className="ds-numeric font-medium">
                  −{formatBillingPrice(summary.itemDiscountsTotalPaise)}
                </dd>
              </div>
            )}
            {summary.billDiscountPaise > 0 && (
              <div className="flex justify-between text-success-text">
                <dt>Bill Discount</dt>
                <dd className="ds-numeric font-medium">
                  −{formatBillingPrice(summary.billDiscountPaise)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-edge-default pt-2">
              <dt className="font-bold text-fg-primary">Grand Total</dt>
              <dd
                data-testid="checkout-grand-total"
                className="ds-numeric text-[18px] font-bold text-fg-brand"
              >
                {formatBillingPrice(summary.grandTotalPaise)}
              </dd>
            </div>
            <div className="flex justify-between pt-1">
              <dt className="text-fg-secondary">Amount Received</dt>
              <dd className="ds-numeric font-semibold">
                {formatBillingPrice(summary.totalReceivedPaise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="font-semibold text-fg-primary">Balance Due</dt>
              <dd
                data-testid="checkout-balance-due"
                className={[
                  "ds-numeric font-bold",
                  summary.balanceDuePaise > 0
                    ? "text-warning-text"
                    : "text-success-text",
                ].join(" ")}
              >
                {formatBillingPrice(summary.balanceDuePaise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="font-semibold text-fg-primary">
                Change to Return
              </dt>
              <dd
                data-testid="checkout-change"
                className="ds-numeric font-bold text-info-text"
              >
                {formatBillingPrice(summary.changeToReturnPaise)}
              </dd>
            </div>
            {role === "owner" && !selectedCustomer.isWalkIn && (
              <div className="mt-1 border-t border-edge-subtle pt-2 text-[12px] text-fg-secondary">
                <div className="flex justify-between">
                  <dt>Previous Outstanding</dt>
                  <dd className="ds-numeric font-medium">
                    {formatBillingPrice(summary.previousOutstandingPaise)}
                  </dd>
                </div>
                <div className="flex justify-between font-semibold text-fg-primary">
                  <dt>Projected Outstanding</dt>
                  <dd
                    data-testid="checkout-projected-outstanding"
                    className="ds-numeric text-warning-text"
                  >
                    {formatBillingPrice(summary.projectedOutstandingPaise)}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </aside>
      </div>

      {/* Sticky Bottom Review Bar */}
      <div
        className={`no-print fixed inset-x-0 z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur lg:sticky lg:inset-x-auto lg:bottom-0 lg:mt-2 lg:rounded-xl lg:border ${stickyBottomOffsetClass}`}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-fg-muted">Grand Total</p>
            <p className="ds-numeric text-[18px] font-bold text-fg-brand">
              {formatBillingPrice(summary.grandTotalPaise)}
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            disabled={!summary.canReview}
            data-testid="review-bill-button"
            onClick={onReviewBill}
            className="min-h-touch px-5"
          >
            Review Bill
          </Button>
        </div>
      </div>

      <CustomerSelectorSheet
        open={customerSheetOpen}
        customers={customers}
        selectedCustomerId={selectedCustomer.id}
        role={role}
        onSelect={handleCustomerPicked}
        onCustomerCreated={(all, created) => {
          onCustomersUpdated(all, created);
          handleCustomerPicked(created);
        }}
        onClose={() => setCustomerSheetOpen(false)}
      />

      {/* Confirm applying customer default price mode */}
      {pendingCustomer &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setPendingCustomer(null)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-lg"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Apply {pendingCustomer.type} pricing?
              </h3>
              <p className="mt-1.5 text-[13px] text-fg-secondary">
                <strong>{pendingCustomer.name}</strong> is a{" "}
                {pendingCustomer.type} customer. Switch cart prices from{" "}
                {draft.priceMode} to {pendingCustomer.type}?
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    onSelectCustomer(pendingCustomer, true);
                    setPendingCustomer(null);
                  }}
                  className="min-h-touch w-full"
                >
                  Apply {pendingCustomer.type} prices
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onSelectCustomer(pendingCustomer, false);
                    setPendingCustomer(null);
                  }}
                  className="min-h-touch w-full"
                >
                  Keep current {draft.priceMode} prices
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
