import {
  AlertCircle,
  CheckCircle2,
  MoreVertical,
  RefreshCw,
  SearchX,
  SlidersHorizontal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, SearchInput, StatusBadge } from "../design-system/components";
import { MASKED_AMOUNT, formatINRPaise } from "../home/CurrencyFormatter";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { CancelInvoiceModal } from "./CancelInvoiceModal";
import { InvoiceActionMenu } from "./InvoiceActionMenu";
import { InvoiceDetailsPage } from "./InvoiceDetailsPage";
import { InvoicePrintView } from "./InvoicePrintView";
import { PaymentReceiptSheet } from "./PaymentReceiptSheet";
import { ReceivePaymentModal } from "./ReceivePaymentModal";
import { SalesDashboard } from "./SalesDashboard";
import { SalesFilterSheet } from "./SalesFilterSheet";
import {
  loadSalesInvoices,
  loadSalesOverlay,
  saveSalesOverlay,
} from "./salesRepositoryAdapter";
import {
  applyOverlayToInvoices,
  computeSalesSummary,
  countInvoiceItems,
  filterAndSortInvoices,
  formatDateTimeIST,
  formatInvoiceShareText,
  formatTimeIST,
  groupInvoicesByDate,
  recordInvoicePaymentAtomic,
} from "./salesRules";
import {
  DEFAULT_SALES_FILTERS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  RETURN_STATUS_LABELS,
  type InvoicePaymentEntry,
  type InvoicePaymentStatus,
  type PostedInvoiceRecord,
  type ReceiveInvoicePaymentInput,
  type SalesActionCallbacks,
  type SalesDataSourceKind,
  type SalesDatePreset,
  type SalesFilterState,
  type SalesPermissionRole,
  type SalesPreviewOverlayState,
  type SalesRepositoryAdapter,
} from "./types";

function paymentBadgeVariant(
  status: InvoicePaymentStatus,
): "success" | "warning" | "error" | "neutral" {
  switch (status) {
    case "paid":
      return "success";
    case "partial":
      return "warning";
    case "unpaid":
      return "error";
    default:
      return "neutral";
  }
}

export interface SalesAppProps {
  role?: SalesPermissionRole;
  actorName?: string;
  adapter?: SalesRepositoryAdapter;
  initialDatePreset?: SalesDatePreset;
  callbacks?: SalesActionCallbacks;
  onDataSourceChange?: (source: SalesDataSourceKind) => void;
  refreshSignal?: number;
}

export function SalesApp({
  role = "owner",
  actorName = role === "owner"
    ? "Shop Owner"
    : role === "employee"
      ? "Shop Staff"
      : "Viewer",
  adapter,
  initialDatePreset = "all",
  callbacks,
  onDataSourceChange,
  refreshSignal = 0,
}: SalesAppProps) {
  const [baseInvoices, setBaseInvoices] = useState<PostedInvoiceRecord[]>([]);
  const [overlay, setOverlay] = useState<SalesPreviewOverlayState>(() =>
    loadSalesOverlay(),
  );
  const [, setSource] = useState<SalesDataSourceKind>("sample");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<SalesFilterState>({
    ...DEFAULT_SALES_FILTERS,
    datePreset: initialDatePreset,
  });
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    null,
  );
  const [menuInvoiceId, setMenuInvoiceId] = useState<string | null>(null);
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [cancelInvoiceId, setCancelInvoiceId] = useState<string | null>(null);
  const [printInvoiceId, setPrintInvoiceId] = useState<string | null>(null);
  const [receiptState, setReceiptState] = useState<{
    invoiceId: string;
    payment: InvoicePaymentEntry;
  } | null>(null);

  const [hiddenAmounts, setHiddenAmounts] = useFinancialPrivacy();
  const [toast, setToast] = useState<string | null>(null);
  const savedScrollYRef = useRef(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await loadSalesInvoices(adapter);
    setSource(res.source);
    onDataSourceChange?.(res.source);
    if (res.error) {
      setError(res.error);
      setBaseInvoices([]);
    } else {
      setBaseInvoices(res.invoices);
    }
    setOverlay(loadSalesOverlay());
    setLoading(false);
  }, [adapter, onDataSourceChange]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshSignal]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Effective invoices merge isolated overlay payments non-destructively onto snapshots.
  const invoices = useMemo(
    () => applyOverlayToInvoices(baseInvoices, overlay),
    [baseInvoices, overlay],
  );

  const handleReceivePayment = useCallback(
    (input: ReceiveInvoicePaymentInput) => {
      const res = recordInvoicePaymentAtomic(baseInvoices, overlay, input);
      if (!res.ok) return { ok: false as const, error: res.error };
      if (!res.duplicate) {
        const saved = saveSalesOverlay(res.overlay);
        if (!saved.ok) {
          return {
            ok: false as const,
            error: saved.error ?? "Unable to save payment locally.",
          };
        }
        setOverlay(res.overlay);
        callbacks?.onPaymentReceived?.(res.updatedInvoice, res.payment);
      }
      setToast(`Receipt ${res.payment.receiptRef ?? ""} recorded.`);
      return {
        ok: true as const,
        payment: res.payment,
        updatedInvoice: res.updatedInvoice,
      };
    },
    [baseInvoices, callbacks, overlay],
  );

  const staffOptions = useMemo(
    () => Array.from(new Set(invoices.map((i) => i.recordedBy))).sort(),
    [invoices],
  );

  const filtered = useMemo(
    () => filterAndSortInvoices(invoices, filters),
    [filters, invoices],
  );

  const metrics = useMemo(() => computeSalesSummary(filtered), [filtered]);
  const grouped = useMemo(() => groupInvoicesByDate(filtered), [filtered]);

  const findById = (id: string | null) =>
    id ? (invoices.find((i) => i.id === id) ?? null) : null;

  const selectedInvoice = findById(selectedInvoiceId);
  const menuInvoice = findById(menuInvoiceId);
  const payInvoice = findById(payInvoiceId);
  const cancelInvoice = findById(cancelInvoiceId);
  const printInvoice = findById(printInvoiceId);
  const receiptInvoice = findById(receiptState?.invoiceId ?? null);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.datePreset !== "all") n += 1;
    if (filters.staff !== "all") n += 1;
    if (filters.paymentMethod !== "all") n += 1;
    if (filters.paymentStatus !== "all") n += 1;
    if (filters.returnStatus !== "all") n += 1;
    if (filters.priceMode !== "all") n += 1;
    if (filters.minAmountRupees || filters.maxAmountRupees) n += 1;
    if (filters.sortOrder !== "newest") n += 1;
    return n;
  }, [filters]);

  const openInvoice = (id: string) => {
    savedScrollYRef.current = window.scrollY;
    setSelectedInvoiceId(id);
    window.scrollTo({ top: 0 });
  };

  const closeInvoice = () => {
    setSelectedInvoiceId(null);
    requestAnimationFrame(() => {
      window.scrollTo({ top: savedScrollYRef.current });
    });
  };

  const shareInvoice = async (inv: PostedInvoiceRecord) => {
    const text = formatInvoiceShareText(inv);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: `Invoice ${inv.invoiceNumber} — ${inv.shopName || "APARTS Marketing"}`,
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        setToast("Invoice summary copied.");
      }
    } catch {
      // cancelled
    }
  };

  const showMoney = (paise: number) =>
    hiddenAmounts ? MASKED_AMOUNT : formatINRPaise(paise);

  if (selectedInvoice) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <InvoiceDetailsPage
          invoice={selectedInvoice}
          role={role}
          actorName={actorName}
          hidden={hiddenAmounts}
          callbacks={callbacks}
          onReceivePayment={handleReceivePayment}
          onBack={closeInvoice}
          onNotify={setToast}
        />
        {toast && (
          <div
            role="status"
            className="fixed bottom-20 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full bg-brand-navy px-4 py-2 text-[13px] font-semibold text-white shadow-lg md:bottom-5"
          >
            <CheckCircle2 size={15} />
            <span>{toast}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-2.5 pb-10">
      {error ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-2 rounded-lg border border-error-border bg-error-soft p-4 text-[13px] text-error-text"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <Button
            variant="outline"
            leadingIcon={<RefreshCw />}
            onClick={() => void loadData()}
          >
            Retry
          </Button>
        </div>
      ) : loading ? (
        <div className="flex flex-col gap-2.5" aria-busy="true">
          <div className="h-[100px] animate-pulse rounded-lg bg-bg-subtle" />
          <div className="h-[44px] animate-pulse rounded-lg bg-bg-subtle" />
          <div className="h-[76px] animate-pulse rounded-lg bg-bg-subtle" />
          <div className="h-[76px] animate-pulse rounded-lg bg-bg-subtle" />
        </div>
      ) : (
        <>
          <SalesDashboard
            metrics={metrics}
            datePreset={filters.datePreset}
            role={role}
            hidden={hiddenAmounts}
            onToggleHidden={() => setHiddenAmounts((v) => !v)}
          />

          {/* Compact single-row Search + Filter button (sticky) */}
          <div className="sticky top-[54px] z-20 -mx-3 flex items-center gap-2 border-b border-edge-subtle bg-canvas/95 px-3 py-2 backdrop-blur md:mx-0 md:rounded-lg md:border md:bg-surface">
            <div className="min-w-0 flex-1">
              <SearchInput
                value={filters.query}
                onChange={(q) => setFilters((f) => ({ ...f, query: q }))}
                placeholder="Search invoice, customer or SKU..."
              />
            </div>
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              aria-label={
                activeFilterCount > 0
                  ? `Filters (${activeFilterCount} active)`
                  : "Filters"
              }
              className={[
                "ds-focus-ring inline-flex min-h-touch shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 text-[13px] font-semibold",
                activeFilterCount > 0
                  ? "border-brand-primary bg-brand-primary/10 text-fg-brand"
                  : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
              ].join(" ")}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="ds-numeric inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-edge-subtle bg-surface px-4 py-8 text-center">
              <SearchX size={22} className="text-fg-muted" />
              <p className="text-[14px] font-semibold text-fg-primary">
                No sales invoices found
              </p>
              <Button
                variant="outline"
                onClick={() =>
                  setFilters({ ...DEFAULT_SALES_FILTERS, datePreset: "all" })
                }
              >
                Clear All Filters
              </Button>
            </div>
          ) : (
            <>
              {/* Mobile: Compact date-grouped rows (4-5+ visible on 390x844) */}
              <div className="flex flex-col gap-2.5 md:hidden">
                {grouped.map((group) => (
                  <div key={group.key} className="flex flex-col gap-1">
                    <h3 className="px-0.5 text-[11px] font-bold uppercase tracking-[0.04em] text-fg-muted">
                      {group.label}
                    </h3>
                    <ul className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
                      {group.items.map((inv) => {
                        const qtyCount = countInvoiceItems(inv);
                        return (
                          <li key={inv.id} className="flex items-stretch">
                            <button
                              type="button"
                              onClick={() => openInvoice(inv.id)}
                              className="ds-focus-ring flex min-h-[72px] min-w-0 flex-1 items-center justify-between gap-2 py-2 pl-3 pr-1 text-left active:bg-surface-subtle"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[14px] font-semibold leading-snug text-fg-primary">
                                  {inv.customerName}
                                </p>
                                <p className="mt-0.5 truncate text-[12px] leading-snug text-fg-muted">
                                  <span className="ds-numeric font-medium text-fg-secondary">
                                    {inv.invoiceNumber}
                                  </span>{" "}
                                  · {qtyCount} pc{qtyCount === 1 ? "" : "s"} ·{" "}
                                  {PAYMENT_METHOD_LABELS[inv.paymentMethod]} ·{" "}
                                  <span className="ds-numeric">
                                    {formatTimeIST(inv.timestamp)}
                                  </span>
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                  <span
                                    className={[
                                      "rounded px-1.5 py-0.2 text-[10px] font-semibold",
                                      inv.paymentStatus === "paid"
                                        ? "bg-success-soft text-success-text"
                                        : inv.paymentStatus === "partial"
                                          ? "bg-warning-soft text-warning-text"
                                          : inv.paymentStatus === "unpaid"
                                            ? "bg-error-soft text-error-text"
                                            : "bg-bg-subtle text-fg-muted",
                                    ].join(" ")}
                                  >
                                    {PAYMENT_STATUS_LABELS[inv.paymentStatus]}
                                  </span>
                                  {inv.returnStatus !== "none" && (
                                    <span className="rounded bg-info-soft px-1.5 py-0.2 text-[10px] font-semibold text-info-text">
                                      {RETURN_STATUS_LABELS[inv.returnStatus]}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="shrink-0 text-right">
                                <p className="ds-numeric text-[14px] font-bold leading-tight text-fg-primary">
                                  {showMoney(inv.grandTotalPaise)}
                                </p>
                                {inv.remainingBalancePaise > 0 &&
                                  inv.paymentStatus !== "cancelled" && (
                                    <p className="ds-numeric mt-0.5 text-[11px] font-semibold text-error-text">
                                      Due {showMoney(inv.remainingBalancePaise)}
                                    </p>
                                  )}
                              </div>
                            </button>

                            <button
                              type="button"
                              aria-label={`Actions for ${inv.invoiceNumber}`}
                              onClick={() => setMenuInvoiceId(inv.id)}
                              className="ds-focus-ring flex w-[40px] shrink-0 items-center justify-center text-fg-muted hover:bg-surface-subtle hover:text-fg-primary"
                            >
                              <MoreVertical size={17} aria-hidden="true" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Desktop: Responsive table preserved */}
              <div className="hidden overflow-x-auto rounded-lg border border-edge-subtle bg-surface shadow-xs md:block">
                <table className="w-full min-w-[820px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
                      <th className="w-[100px] px-3 py-3">Invoice</th>
                      <th className="px-3 py-3">Customer</th>
                      <th className="w-[150px] px-3 py-3">Date &amp; Time</th>
                      <th className="w-[65px] px-2 py-3 text-right">Items</th>
                      <th className="w-[85px] px-3 py-3">Method</th>
                      <th className="w-[175px] px-3 py-3">Status</th>
                      <th className="w-[115px] px-3 py-3 text-right">Total</th>
                      <th className="w-[105px] px-3 py-3 text-right">
                        Balance
                      </th>
                      <th className="w-[48px] px-2 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge-subtle text-[13px]">
                    {filtered.map((inv) => {
                      const qtyCount = countInvoiceItems(inv);
                      return (
                        <tr
                          key={inv.id}
                          onClick={() => openInvoice(inv.id)}
                          className="cursor-pointer hover:bg-surface-subtle/70"
                        >
                          <td className="ds-numeric px-3 py-2.5 font-bold text-fg-primary">
                            {inv.invoiceNumber}
                            <p className="text-[11px] font-normal capitalize text-fg-muted">
                              {inv.priceMode}
                            </p>
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="truncate font-semibold text-fg-primary">
                              {inv.customerName}
                            </p>
                            {inv.customerPhone && (
                              <p className="ds-numeric text-[11px] text-fg-muted">
                                {inv.customerPhone}
                              </p>
                            )}
                          </td>
                          <td className="ds-numeric px-3 py-2.5 text-[12px] text-fg-secondary">
                            {formatDateTimeIST(inv.timestamp)}
                          </td>
                          <td className="ds-numeric px-2 py-2.5 text-right text-fg-primary">
                            {qtyCount}
                          </td>
                          <td className="px-3 py-2.5 text-fg-secondary">
                            {PAYMENT_METHOD_LABELS[inv.paymentMethod]}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              <StatusBadge
                                variant={paymentBadgeVariant(inv.paymentStatus)}
                                dot
                              >
                                {PAYMENT_STATUS_LABELS[inv.paymentStatus]}
                              </StatusBadge>
                              {inv.returnStatus !== "none" && (
                                <StatusBadge variant="info">
                                  {RETURN_STATUS_LABELS[inv.returnStatus]}
                                </StatusBadge>
                              )}
                            </div>
                          </td>
                          <td className="ds-numeric px-3 py-2.5 text-right font-bold text-fg-primary">
                            {showMoney(inv.grandTotalPaise)}
                          </td>
                          <td
                            className={`ds-numeric px-3 py-2.5 text-right font-semibold ${inv.remainingBalancePaise > 0 ? "text-error-text" : "text-fg-muted"}`}
                          >
                            {showMoney(inv.remainingBalancePaise)}
                          </td>
                          <td
                            className="px-1 py-2 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              aria-label={`Actions for ${inv.invoiceNumber}`}
                              onClick={() => setMenuInvoiceId(inv.id)}
                              className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
                            >
                              <MoreVertical size={16} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* Sheets & Modals */}
      <SalesFilterSheet
        open={filterOpen}
        filters={filters}
        staffOptions={staffOptions}
        onClose={() => setFilterOpen(false)}
        onApply={setFilters}
      />

      <InvoiceActionMenu
        invoice={menuInvoice}
        role={role}
        hasCustomerCallback={Boolean(callbacks?.onViewCustomer)}
        hasReturnCallback={Boolean(callbacks?.onSalesReturn)}
        hasAtomicCancel={Boolean(callbacks?.onExecuteAtomicCancel)}
        onClose={() => setMenuInvoiceId(null)}
        onView={() => menuInvoice && openInvoice(menuInvoice.id)}
        onPrint={() => menuInvoice && setPrintInvoiceId(menuInvoice.id)}
        onDownloadPdf={() => {
          setToast("Choose 'Save as PDF' in print dialog.");
          if (menuInvoice) setPrintInvoiceId(menuInvoice.id);
        }}
        onShare={() => menuInvoice && void shareInvoice(menuInvoice)}
        onReceivePayment={() => menuInvoice && setPayInvoiceId(menuInvoice.id)}
        onViewCustomer={() => {
          if (!menuInvoice) return;
          if (callbacks?.onViewCustomer) {
            callbacks.onViewCustomer(
              menuInvoice.customerId ?? null,
              menuInvoice.customerName,
            );
          } else {
            setToast("View Customer link ready for Phase 14.");
          }
        }}
        onStartReturn={() => {
          if (!menuInvoice) return;
          if (callbacks?.onSalesReturn) {
            callbacks.onSalesReturn(menuInvoice);
          } else {
            setToast("Sales Return handoff ready for Phase 15.");
          }
        }}
        onCancelReview={() => menuInvoice && setCancelInvoiceId(menuInvoice.id)}
      />

      <ReceivePaymentModal
        invoice={payInvoice}
        role={role}
        actorName={actorName}
        onClose={() => setPayInvoiceId(null)}
        onSubmit={(input) => {
          const res = handleReceivePayment(input);
          if (res.ok) {
            setReceiptState({
              invoiceId: input.invoiceId,
              payment: res.payment,
            });
          }
          return res;
        }}
      />

      <PaymentReceiptSheet
        invoice={receiptInvoice}
        payment={receiptState?.payment ?? null}
        onClose={() => setReceiptState(null)}
        onNotify={setToast}
      />

      <CancelInvoiceModal
        invoice={cancelInvoice}
        role={role}
        actorName={actorName}
        onExecuteAtomicCancel={callbacks?.onExecuteAtomicCancel}
        onClose={() => setCancelInvoiceId(null)}
        onNotify={setToast}
      />

      <InvoicePrintView
        invoice={printInvoice}
        onClose={() => setPrintInvoiceId(null)}
        onNotify={setToast}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full bg-brand-navy px-4 py-2 text-[13px] font-semibold text-white shadow-lg"
        >
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
