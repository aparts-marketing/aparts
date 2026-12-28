import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import {
  MANUAL_STOCK_LEVELS,
  type ManualStockLevel,
} from "../home/stockAlerts";
import {
  computeAdjustmentPreview,
  formatTrackedStockShort,
} from "./stockRules";
import { createOperationId } from "./storage";
import {
  ADJUSTMENT_REASONS,
  ADJUSTMENT_TYPE_LABELS,
  type AdjustmentType,
  type StockAdjustmentInput,
  type StockManagedProduct,
  type StockPermissionRole,
} from "./types";

export interface StockAdjustmentModalProps {
  open: boolean;
  products: readonly StockManagedProduct[];
  initialSku?: string | null;
  role: StockPermissionRole;
  actorName: string;
  onClose: () => void;
  onSubmit: (input: StockAdjustmentInput) => { ok: boolean; error?: string };
}

export function StockAdjustmentModal({
  open,
  products,
  initialSku,
  role,
  actorName,
  onClose,
  onSubmit,
}: StockAdjustmentModalProps) {
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [query, setQuery] = useState("");
  const [selectedSku, setSelectedSku] = useState<string>("");
  const [adjType, setAdjType] = useState<AdjustmentType>("add");
  const [qtyInput, setQtyInput] = useState("");
  const [manualLevel, setManualLevel] = useState<ManualStockLevel>("Medium");
  const [reason, setReason] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [confirmNegative, setConfirmNegative] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef<string>(createOperationId("adj"));

  useEffect(() => {
    if (!open) return;
    setStep("edit");
    setQuery("");
    const preset = initialSku
      ? products.find((p) => p.sku.toLowerCase() === initialSku.toLowerCase())
      : undefined;
    const sku = preset?.sku ?? "";
    setSelectedSku(sku);
    if (preset?.stock.mode === "manual") {
      setAdjType("set_manual");
      setManualLevel(preset.stock.level ?? "Medium");
    } else {
      setAdjType("add");
    }
    setQtyInput("");
    setReason("");
    setNotes("");
    setConfirmNegative(false);
    setError(null);
    setSubmitting(false);
    opIdRef.current = createOperationId("adj");
  }, [initialSku, open, products]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, open]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.sku === selectedSku) ?? null,
    [products, selectedSku],
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => !p.archived)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [products, query]);

  const preview = useMemo(() => {
    if (!selectedProduct) return null;
    return computeAdjustmentPreview(
      selectedProduct,
      adjType,
      qtyInput,
      manualLevel,
    );
  }, [adjType, manualLevel, qtyInput, selectedProduct]);

  const handleSelectProduct = (product: StockManagedProduct) => {
    setSelectedSku(product.sku);
    setError(null);
    setConfirmNegative(false);
    if (product.stock.mode === "manual") {
      setAdjType("set_manual");
      setManualLevel(product.stock.level ?? "Medium");
    } else {
      setAdjType("add");
    }
    setQtyInput("");
  };

  const handleReview = () => {
    if (!selectedProduct) {
      setError("Select a product first.");
      return;
    }
    if (!reason.trim()) {
      setError("Select an adjustment reason.");
      return;
    }
    if (!preview?.ok) {
      setError(preview?.error ?? "Enter valid adjustment details.");
      return;
    }
    if (preview.requiresNegativeConfirm && !confirmNegative) {
      setError("Acknowledge negative stock warning before continuing.");
      return;
    }
    setError(null);
    setStep("review");
  };

  const handleConfirm = () => {
    if (submitting || !selectedProduct) return;
    setSubmitting(true);
    const res = onSubmit({
      operationId: opIdRef.current,
      sku: selectedProduct.sku,
      type: adjType,
      quantityInput: qtyInput,
      manualLevel: adjType === "set_manual" ? manualLevel : undefined,
      reason,
      notes,
      confirmNegative,
      actor: actorName,
      actorRole: role,
    });
    if (!res.ok) {
      setError(res.error ?? "Unable to save adjustment.");
      setSubmitting(false);
      setStep("edit");
      return;
    }
    setSubmitting(false);
    onClose();
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New Stock Adjustment"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] [@media(max-height:480px)]:max-h-dvh w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        <div className="flex min-h-[56px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {step === "review" && (
              <button
                type="button"
                aria-label="Back to edit"
                onClick={() => setStep("edit")}
                className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-secondary hover:bg-bg-subtle"
              >
                <ArrowLeft size={19} aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-bold text-fg-primary">
                {step === "edit" ? "New Stock Adjustment" : "Review Adjustment"}
              </h2>
              <p className="text-[12px] text-fg-muted">
                {step === "edit"
                  ? "Search product and record movement"
                  : "Verify before/after stock before saving"}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-py-3 px-4 py-4">
          {error && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium text-error-text"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === "edit" ? (
            <div className="flex flex-col gap-4">
              {/* Product Search & Selector */}
              {!selectedProduct ? (
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-fg-primary">
                    Select Product <span className="text-error-solid">*</span>
                  </label>
                  <div className="relative">
                    <Search
                      size={16}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted"
                    />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search by product name or SKU"
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface py-2 pr-3 pl-9 text-[15px] text-fg-primary placeholder:text-fg-muted"
                    />
                  </div>
                  <ul className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle">
                    {filteredProducts.length === 0 ? (
                      <li className="px-3 py-6 text-center text-[13px] text-fg-muted">
                        No matching products found.
                      </li>
                    ) : (
                      filteredProducts.map((p) => (
                        <li key={p.sku}>
                          <button
                            type="button"
                            onClick={() => handleSelectProduct(p)}
                            className="ds-focus-ring flex min-h-[60px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-subtle active:bg-bg-subtle"
                          >
                            <ProductThumbnail photo={p.photo} size={48} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[14px] font-semibold text-fg-primary">
                                {p.name}
                              </p>
                              <p className="ds-numeric text-[12px] text-fg-muted">
                                {p.sku} ·{" "}
                                {formatTrackedStockShort(p.stock, p.unit)}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              ) : (
                <>
                  {/* Selected product card */}
                  <div className="flex items-center gap-3 rounded-lg border border-edge-subtle bg-surface-subtle/60 p-3">
                    <ProductThumbnail photo={selectedProduct.photo} size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-fg-primary">
                        {selectedProduct.name}
                      </p>
                      <p className="ds-numeric text-[12px] text-fg-muted">
                        {selectedProduct.sku} · Current:{" "}
                        <strong className="text-fg-primary">
                          {formatTrackedStockShort(
                            selectedProduct.stock,
                            selectedProduct.unit,
                          )}
                        </strong>
                        {selectedProduct.damagedQty > 0 &&
                          ` · ${selectedProduct.damagedQty} damaged`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSku("")}
                      className="ds-focus-ring min-h-touch rounded-md px-2.5 text-[13px] font-semibold text-fg-brand hover:bg-brand-primary-soft"
                    >
                      Change
                    </button>
                  </div>

                  {/* Adjustment Mode */}
                  {selectedProduct.stock.mode === "counted" ? (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[13px] font-semibold text-fg-primary">
                          Adjustment Type
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              { id: "add", label: "Add Stock" },
                              { id: "remove", label: "Remove" },
                              { id: "set_count", label: "Set Count" },
                            ] as const
                          ).map((tab) => {
                            const active = adjType === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => {
                                  setAdjType(tab.id);
                                  setConfirmNegative(false);
                                  setError(null);
                                }}
                                className={[
                                  "ds-focus-ring min-h-touch rounded-md border px-2 text-[13px] font-semibold transition-colors",
                                  active
                                    ? "border-brand-primary bg-brand-primary text-fg-inverse"
                                    : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                                ].join(" ")}
                              >
                                {tab.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="adj-qty-input"
                          className="text-[13px] font-semibold text-fg-primary"
                        >
                          {adjType === "set_count"
                            ? `Physical Count (${selectedProduct.unit})`
                            : `Quantity (${selectedProduct.unit})`}{" "}
                          <span className="text-error-solid">*</span>
                        </label>
                        <input
                          id="adj-qty-input"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={qtyInput}
                          placeholder={
                            adjType === "set_count"
                              ? "Enter counted quantity"
                              : "Enter whole number"
                          }
                          onChange={(e) => {
                            setQtyInput(e.target.value);
                            setConfirmNegative(false);
                            setError(null);
                          }}
                          className="ds-focus-ring ds-numeric min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[16px] text-fg-primary placeholder:text-fg-muted"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <span className="text-[13px] font-semibold text-fg-primary">
                        Manual Stock Level{" "}
                        <span className="text-error-solid">*</span>
                      </span>
                      <p className="text-[12px] text-fg-muted">
                        This product uses manual tracking. Quantities are never
                        estimated.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {MANUAL_STOCK_LEVELS.map((lvl) => {
                          const active = manualLevel === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setManualLevel(lvl);
                                setError(null);
                              }}
                              className={[
                                "ds-focus-ring min-h-touch rounded-full border px-3.5 text-[13px] font-semibold",
                                active
                                  ? "border-brand-primary bg-brand-primary text-fg-inverse"
                                  : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                              ].join(" ")}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Live Before / After Preview */}
                  {preview?.ok && preview.afterStock && (
                    <div
                      className={[
                        "flex items-center justify-between gap-2 rounded-lg border p-3",
                        preview.requiresNegativeConfirm
                          ? "border-warning-border bg-warning-soft/70"
                          : "border-edge-subtle bg-surface-subtle",
                      ].join(" ")}
                    >
                      <div>
                        <p className="text-[11px] font-medium text-fg-muted">
                          Before
                        </p>
                        <p className="ds-numeric text-[15px] font-bold text-fg-primary">
                          {formatTrackedStockShort(
                            preview.beforeStock,
                            selectedProduct.unit,
                          )}
                        </p>
                      </div>
                      <ArrowRight size={18} className="text-fg-muted" />
                      <div className="text-right">
                        <p className="text-[11px] font-medium text-fg-muted">
                          After
                        </p>
                        <p
                          className={[
                            "ds-numeric text-[15px] font-bold",
                            preview.requiresNegativeConfirm
                              ? "text-error-text"
                              : "text-brand-primary",
                          ].join(" ")}
                        >
                          {formatTrackedStockShort(
                            preview.afterStock,
                            selectedProduct.unit,
                          )}
                        </p>
                      </div>
                    </div>
                  )}

                  {preview?.requiresNegativeConfirm && (
                    <label className="flex min-h-touch cursor-pointer items-start gap-2.5 rounded-lg border border-error-border bg-error-soft p-3 text-[13px] text-error-text">
                      <input
                        type="checkbox"
                        checked={confirmNegative}
                        onChange={(e) => setConfirmNegative(e.target.checked)}
                        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--ds-error-solid)]"
                      />
                      <span>
                        Result is <strong>negative stock</strong>. Value will be
                        preserved for Review Required (never clamped to 0).
                      </span>
                    </label>
                  )}

                  {/* Reason (Mandatory) */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="adj-reason-select"
                      className="text-[13px] font-semibold text-fg-primary"
                    >
                      Reason <span className="text-error-solid">*</span>
                    </label>
                    <select
                      id="adj-reason-select"
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value);
                        setError(null);
                      }}
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[15px] text-fg-primary"
                    >
                      <option value="">Select reason</option>
                      {ADJUSTMENT_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Notes (Optional) */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="adj-notes-input"
                      className="text-[13px] font-semibold text-fg-primary"
                    >
                      Notes{" "}
                      <span className="font-normal text-fg-muted">
                        (Optional)
                      </span>
                    </label>
                    <textarea
                      id="adj-notes-input"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Add optional verification details"
                      className="ds-focus-ring w-full resize-y rounded-md border border-edge-default bg-surface px-3 py-2 text-[15px] text-fg-primary placeholder:text-fg-muted"
                    />
                  </div>
                </>
              )}
            </div>
          ) : (
            selectedProduct &&
            preview?.afterStock && (
              <div className="flex flex-col gap-3 rounded-lg border border-edge-subtle bg-surface-subtle/50 p-4">
                <div className="flex items-center gap-3">
                  <ProductThumbnail photo={selectedProduct.photo} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-fg-primary">
                      {selectedProduct.name}
                    </p>
                    <p className="ds-numeric text-[12px] text-fg-muted">
                      {selectedProduct.sku} · {ADJUSTMENT_TYPE_LABELS[adjType]}
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-3 border-t border-edge-subtle pt-3 text-[13px]">
                  <div>
                    <dt className="text-fg-muted">Before</dt>
                    <dd className="ds-numeric font-bold text-fg-primary">
                      {formatTrackedStockShort(
                        preview.beforeStock,
                        selectedProduct.unit,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-fg-muted">After</dt>
                    <dd className="ds-numeric font-bold text-brand-primary">
                      {formatTrackedStockShort(
                        preview.afterStock,
                        selectedProduct.unit,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-fg-muted">Reason</dt>
                    <dd className="font-semibold text-fg-primary">{reason}</dd>
                  </div>
                  <div>
                    <dt className="text-fg-muted">By</dt>
                    <dd className="font-semibold text-fg-primary">
                      {actorName}
                    </dd>
                  </div>
                  {notes.trim() && (
                    <div className="col-span-2">
                      <dt className="text-fg-muted">Notes</dt>
                      <dd className="text-fg-primary">{notes.trim()}</dd>
                    </div>
                  )}
                </dl>
                {preview.requiresNegativeConfirm && (
                  <p className="flex items-center gap-1.5 rounded bg-error-soft px-2.5 py-1.5 text-[12px] font-medium text-error-text">
                    <AlertTriangle size={14} />
                    Negative stock preserved for Review Required.
                  </p>
                )}
              </div>
            )
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {step === "edit" ? (
            <Button variant="primary" onClick={handleReview}>
              Review
            </Button>
          ) : (
            <Button
              variant="primary"
              leadingIcon={<CheckCircle2 />}
              disabled={submitting}
              onClick={handleConfirm}
            >
              {submitting ? "Saving..." : "Confirm Adjustment"}
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
