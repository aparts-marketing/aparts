import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  RotateCcw,
  StickyNote,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import { RecordSupplierPaymentSheet } from "../../purchases/components/RecordSupplierPaymentSheet";
import { getDefaultPurchaseLedgerStore } from "../../purchases/services/purchaseLedgerStore";
import {
  getDefaultSupplierRepository,
  SupplierRepositoryError,
} from "../services/supplierRepository";
import type {
  DerivedPurchaseBill,
  SupplierDetailsTab,
  SupplierPaymentRecord,
  SupplierPurchaseBill,
  SupplierRecord,
  SupplierRepository,
  SupplierViewItem,
  SupplierViewerRole,
} from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";
import {
  computeDerivedPurchaseBill,
  computeSupplierFinancialSummaryFromTransactions,
  getFrequentlyPurchasedProducts,
  getOutstandingBillsBreakdown,
} from "../utils/supplierLedger";
import { OutstandingBillsSheet } from "./OutstandingBillsSheet";
import { PaymentDetailsSheet } from "./PaymentDetailsSheet";
import { PurchaseBillDetailsSheet } from "./PurchaseBillDetailsSheet";
import { SupplierArchiveDialog } from "./SupplierArchiveDialog";
import { SupplierAvatar } from "./SupplierAvatar";
import { SupplierFormModal } from "./SupplierFormModal";
import { SupplierLedgerTab } from "./SupplierLedgerTab";
import { SupplierOverviewTab } from "./SupplierOverviewTab";
import { SupplierPaymentsTab } from "./SupplierPaymentsTab";
import { SupplierPurchasesTab } from "./SupplierPurchasesTab";

export interface SupplierDetailsPageProps {
  supplierId: string;
  activeTab: SupplierDetailsTab;
  onTabChange: (tab: SupplierDetailsTab) => void;
  onBack: () => void;
  role?: SupplierViewerRole;
  amountsHidden?: boolean;
  onToggleAmountsHidden?: () => void;
  repository?: SupplierRepository;
  onSupplierMutated?: () => void;
  onNewPurchase?: (supplier: SupplierRecord) => void;
}

const TABS: readonly { value: SupplierDetailsTab; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "purchases", label: "Purchases" },
  { value: "payments", label: "Payments" },
  { value: "ledger", label: "Ledger" },
];

export function SupplierDetailsPage({
  supplierId,
  activeTab,
  onTabChange,
  onBack,
  role = "owner",
  amountsHidden = false,
  onToggleAmountsHidden,
  repository,
  onSupplierMutated,
  onNewPurchase,
}: SupplierDetailsPageProps) {
  const repo = useMemo(
    () => repository ?? getDefaultSupplierRepository(),
    [repository],
  );
  const isOwner = role === "owner";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [allSuppliers, setAllSuppliers] = useState<SupplierRecord[]>([]);
  const [supplier, setSupplier] = useState<SupplierRecord | null>(null);
  const [bills, setBills] = useState<SupplierPurchaseBill[]>([]);
  const [payments, setPayments] = useState<SupplierPaymentRecord[]>([]);

  const [infoExpanded, setInfoExpanded] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [outstandingOpen, setOutstandingOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState<DerivedPurchaseBill | null>(
    null,
  );
  const [selectedPayment, setSelectedPayment] =
    useState<SupplierPaymentRecord | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const showFeedback = useCallback(
    (kind: "success" | "error", message: string) => {
      setFeedback({ kind, message });
    },
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await repo.listSuppliers();
      setAllSuppliers(list);
      const found = list.find((s) => s.id === supplierId) ?? null;
      setSupplier(found);
      if (found && isOwner && repo.getSupplierTransactions) {
        const bundle = await repo.getSupplierTransactions(found.id);
        setBills(bundle.bills);
        setPayments(bundle.payments);
      } else {
        setBills([]);
        setPayments([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load supplier details.",
      );
    } finally {
      setLoading(false);
    }
  }, [isOwner, repo, supplierId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const financials = useMemo(() => {
    if (!isOwner || !supplier) return undefined;
    return computeSupplierFinancialSummaryFromTransactions(
      supplier.id,
      bills,
      payments,
    );
  }, [bills, isOwner, payments, supplier]);

  const derivedBills = useMemo(() => {
    if (!isOwner) return [];
    return bills
      .map((b) => computeDerivedPurchaseBill(b, payments))
      .sort((a, b) => {
        const cmp = b.bill.billDate.localeCompare(a.bill.billDate);
        if (cmp !== 0) return cmp;
        return b.bill.id.localeCompare(a.bill.id);
      });
  }, [bills, isOwner, payments]);

  const derivedBillsById = useMemo(() => {
    const map = new Map<string, DerivedPurchaseBill>();
    for (const d of derivedBills) {
      map.set(d.bill.id, d);
    }
    return map;
  }, [derivedBills]);

  const sortedPayments = useMemo(() => {
    if (!isOwner) return [];
    return [...payments].sort((a, b) => {
      const cmp = b.paymentDate.localeCompare(a.paymentDate);
      if (cmp !== 0) return cmp;
      return b.id.localeCompare(a.id);
    });
  }, [isOwner, payments]);

  const outstandingRows = useMemo(() => {
    if (!isOwner || !supplier) return [];
    return getOutstandingBillsBreakdown(supplier.id, bills, payments);
  }, [bills, isOwner, payments, supplier]);

  const frequentProducts = useMemo(() => {
    if (!isOwner || !supplier) return [];
    return getFrequentlyPurchasedProducts(supplier.id, bills, 5);
  }, [bills, isOwner, supplier]);

  const viewItem: SupplierViewItem | null = supplier
    ? { supplier, financials }
    : null;

  const handleCopyPhone = async (phone: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(phone);
      }
      showFeedback("success", `Copied ${phone}.`);
    } catch {
      showFeedback("error", "Unable to copy phone number.");
    }
  };

  if (loading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading supplier details"
        className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 md:px-6"
      >
        <div className="h-14 animate-pulse rounded-xl border border-edge-subtle bg-surface" />
        <div className="h-28 animate-pulse rounded-xl border border-edge-subtle bg-surface" />
        <div className="h-56 animate-pulse rounded-xl border border-edge-subtle bg-surface" />
      </div>
    );
  }

  if (error || !supplier || !viewItem) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3 px-4 py-12 text-center">
        <AlertCircle size={28} className="text-error-text" aria-hidden="true" />
        <h1 className="text-[18px] font-bold text-fg-primary">
          {error ? "Could not load supplier" : "Supplier not found"}
        </h1>
        <p className="text-[13px] text-fg-secondary">
          {error ?? "This supplier record may no longer be available."}
        </p>
        <Button type="button" variant="outline" onClick={onBack}>
          Back to Suppliers
        </Button>
      </div>
    );
  }

  const fullAddressParts = [
    supplier.address,
    supplier.location,
    supplier.district && supplier.district !== supplier.location
      ? supplier.district
      : undefined,
    supplier.state,
    supplier.pinCode,
  ].filter(Boolean);

  return (
    <div
      data-testid="supplier-details-page"
      className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 md:px-6 md:py-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <button
            type="button"
            aria-label="Back to suppliers"
            data-testid="supplier-details-back"
            onClick={onBack}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
          >
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="min-w-0 break-words text-[20px] font-bold leading-6 tracking-[-0.02em] text-fg-primary sm:text-[22px]">
                {supplier.businessName}
              </h1>
              {supplier.archived ? (
                <StatusBadge variant="neutral">Archived</StatusBadge>
              ) : (
                <StatusBadge variant="info">Active</StatusBadge>
              )}
            </div>
            <p className="mt-0.5 text-[12px] leading-4 text-fg-secondary">
              {supplier.location} · Since{" "}
              {formatSupplierDate(supplier.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isOwner && onNewPurchase && !supplier.archived && (
            <Button
              type="button"
              variant="primary"
              data-testid="supplier-details-new-purchase"
              onClick={() => onNewPurchase(supplier)}
              className="min-h-touch px-3"
            >
              <span className="hidden sm:inline">New Purchase</span>
              <span className="sm:hidden">Buy</span>
            </Button>
          )}
          {isOwner && (
            <Button
              type="button"
              variant="outline"
              leadingIcon={<Pencil />}
              data-testid="supplier-details-edit"
              onClick={() => setEditOpen(true)}
              className="min-h-touch px-3"
            >
              <span className="hidden sm:inline">Edit</span>
            </Button>
          )}
          <button
            type="button"
            aria-label="More supplier actions"
            data-testid="supplier-details-more"
            onClick={() => setMoreOpen(true)}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle"
          >
            <MoreVertical size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={[
            "flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-[13px] font-medium",
            feedback.kind === "error"
              ? "border-error-border bg-error-soft text-error-text"
              : "border-success-border bg-success-soft text-success-text",
          ].join(" ")}
        >
          <div className="flex min-w-0 items-center gap-2">
            {feedback.kind === "error" ? (
              <AlertCircle size={16} strokeWidth={2.2} className="shrink-0" />
            ) : (
              <CheckCircle2 size={16} strokeWidth={2.2} className="shrink-0" />
            )}
            <span className="truncate">{feedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setFeedback(null)}
            className="ds-focus-ring inline-flex h-7 w-7 shrink-0 items-center justify-center rounded hover:bg-black/5"
          >
            <X size={14} strokeWidth={2.2} />
          </button>
        </div>
      )}

      {/* Supplier Information (collapsible on mobile) */}
      <section className="rounded-xl border border-edge-subtle bg-surface">
        <button
          type="button"
          aria-expanded={infoExpanded}
          onClick={() => setInfoExpanded((prev) => !prev)}
          className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-4 py-3 text-left md:hidden"
        >
          <div className="flex min-w-0 items-center gap-3">
            <SupplierAvatar
              id={supplier.id}
              businessName={supplier.businessName}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-fg-primary">
                {supplier.contactPerson || supplier.businessName}
              </p>
              <p className="ds-numeric truncate text-[12px] text-fg-secondary">
                {supplier.primaryPhone}
              </p>
            </div>
          </div>
          {infoExpanded ? (
            <ChevronUp size={18} className="shrink-0 text-fg-muted" />
          ) : (
            <ChevronDown size={18} className="shrink-0 text-fg-muted" />
          )}
        </button>

        <div
          className={[
            "grid grid-cols-1 gap-3 border-t border-edge-subtle px-4 py-3.5 text-[13px] md:grid md:grid-cols-3 md:border-t-0",
            infoExpanded ? "grid" : "hidden",
          ].join(" ")}
        >
          <div className="flex items-start gap-2.5">
            <UserRound
              size={16}
              className="mt-0.5 shrink-0 text-fg-muted"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-fg-muted">
                Business &amp; Contact
              </p>
              <p className="break-words font-semibold text-fg-primary">
                {supplier.businessName}
              </p>
              {supplier.contactPerson && (
                <p className="text-fg-secondary">{supplier.contactPerson}</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Phone
              size={16}
              className="mt-0.5 shrink-0 text-fg-muted"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-fg-muted">Phone</p>
              <p className="ds-numeric font-medium text-fg-primary">
                {supplier.primaryPhone}
              </p>
              {supplier.alternativePhone && (
                <p className="ds-numeric text-[12px] text-fg-secondary">
                  Alt: {supplier.alternativePhone}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin
              size={16}
              className="mt-0.5 shrink-0 text-fg-muted"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-fg-muted">
                Location &amp; Address
              </p>
              <p className="break-words text-fg-primary">
                {fullAddressParts.join(", ")}
              </p>
            </div>
          </div>

          {supplier.email && (
            <div className="flex items-start gap-2.5">
              <Mail
                size={16}
                className="mt-0.5 shrink-0 text-fg-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-fg-muted">Email</p>
                <p className="break-all text-fg-primary">{supplier.email}</p>
              </div>
            </div>
          )}

          {supplier.notes && (
            <div className="flex items-start gap-2.5 md:col-span-2">
              <StickyNote
                size={16}
                className="mt-0.5 shrink-0 text-fg-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-fg-muted">Notes</p>
                <p className="whitespace-pre-line text-fg-secondary">
                  {supplier.notes}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Financial Summary + Tabs (STRICTLY OWNER-ONLY) */}
      {isOwner && financials ? (
        <>
          <section
            data-testid="supplier-financial-summary"
            className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <h2 className="whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  Financial Summary
                </h2>
                {financials.status === "no_history" ? (
                  <StatusBadge variant="neutral">No Transactions</StatusBadge>
                ) : financials.status === "credit" ? (
                  <StatusBadge variant="info" dot>
                    Supplier Credit
                  </StatusBadge>
                ) : financials.status === "outstanding" ? (
                  <StatusBadge variant="warning" dot>
                    Outstanding Due
                  </StatusBadge>
                ) : (
                  <StatusBadge variant="success" dot>
                    Fully Settled
                  </StatusBadge>
                )}
              </div>

              {onToggleAmountsHidden && (
                <button
                  type="button"
                  onClick={onToggleAmountsHidden}
                  aria-label={amountsHidden ? "Show amounts" : "Hide amounts"}
                  className="ds-focus-ring inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle"
                >
                  {amountsHidden ? (
                    <Eye size={14} strokeWidth={2} />
                  ) : (
                    <EyeOff size={14} strokeWidth={2} />
                  )}
                  <span className="hidden sm:inline">
                    {amountsHidden ? "Show" : "Hide"}
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <div>
                <p className="text-[11px] font-medium text-fg-muted">
                  Total Purchases
                </p>
                <p
                  data-testid="summary-total-purchases"
                  className="ds-numeric mt-0.5 text-[16px] font-bold text-fg-primary"
                >
                  {formatSupplierAmount(
                    financials.totalPurchasedPaise,
                    amountsHidden,
                  )}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-fg-muted">
                  Total Paid
                </p>
                <p
                  data-testid="summary-total-paid"
                  className="ds-numeric mt-0.5 text-[16px] font-bold text-success-text"
                >
                  {formatSupplierAmount(
                    financials.totalPaidPaise,
                    amountsHidden,
                  )}
                </p>
              </div>

              <button
                type="button"
                data-testid="summary-outstanding-button"
                onClick={() => setOutstandingOpen(true)}
                className="ds-focus-ring col-span-2 flex items-center justify-between gap-2 rounded-lg border border-edge-default bg-surface-subtle px-3 py-2 text-left transition-colors hover:border-brand-primary-border sm:col-span-1"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-fg-muted">
                    {financials.status === "credit"
                      ? "Supplier Credit"
                      : "Outstanding"}
                  </p>
                  <p
                    data-testid="summary-outstanding-amount"
                    className={[
                      "ds-numeric text-[16px] font-bold",
                      financials.status === "credit"
                        ? "text-info-text"
                        : financials.outstandingPaise > 0
                          ? "text-warning-text"
                          : "text-success-text",
                    ].join(" ")}
                  >
                    {financials.status === "credit"
                      ? formatSupplierAmount(
                          financials.creditPaise,
                          amountsHidden,
                        )
                      : formatSupplierAmount(
                          financials.outstandingPaise,
                          amountsHidden,
                        )}
                  </p>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={2}
                  className="shrink-0 text-fg-muted"
                  aria-hidden="true"
                />
              </button>

              <div>
                <p className="text-[11px] font-medium text-fg-muted">
                  Last Purchase
                </p>
                <p className="mt-0.5 text-[13px] font-semibold text-fg-primary">
                  {formatSupplierDate(financials.lastPurchaseDate)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-fg-muted">
                  Last Payment
                </p>
                <p className="mt-0.5 text-[13px] font-semibold text-fg-primary">
                  {formatSupplierDate(financials.lastPaymentDate)}
                </p>
              </div>
            </div>

            {outstandingRows.length > 0 && (
              <div className="flex justify-end border-t border-edge-subtle pt-2.5">
                <Button
                  type="button"
                  variant="primary"
                  leadingIcon={<Wallet />}
                  data-testid="supplier-details-record-payment"
                  onClick={() => setPaymentOpen(true)}
                  className="min-h-[40px] w-full sm:w-auto"
                >
                  Record Payment
                </Button>
              </div>
            )}
          </section>

          {/* Compact Responsive 4-Tab Bar */}
          <nav
            role="tablist"
            aria-label="Supplier details sections"
            className="grid grid-cols-4 gap-1 rounded-xl border border-edge-subtle bg-surface p-1"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`supplier-tab-${tab.value}`}
                  onClick={() => onTabChange(tab.value)}
                  className={[
                    "ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-lg px-1.5 text-[12px] font-semibold transition-colors sm:px-3 sm:text-[13px]",
                    active
                      ? "bg-brand-primary text-fg-on-brand shadow-xs"
                      : "text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary",
                  ].join(" ")}
                >
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Panel */}
          <div role="tabpanel">
            {activeTab === "overview" && (
              <SupplierOverviewTab
                recentPurchases={derivedBills}
                recentPayments={sortedPayments}
                pendingBills={outstandingRows}
                frequentProducts={frequentProducts}
                amountsHidden={amountsHidden}
                onNavigateTab={onTabChange}
                onSelectBill={(d) => setSelectedBill(d)}
                onSelectPayment={(p) => setSelectedPayment(p)}
                onOpenOutstandingBreakdown={() => setOutstandingOpen(true)}
              />
            )}

            {activeTab === "purchases" && (
              <SupplierPurchasesTab
                derivedBills={derivedBills}
                amountsHidden={amountsHidden}
                onSelectBill={(d) => setSelectedBill(d)}
              />
            )}

            {activeTab === "payments" && (
              <SupplierPaymentsTab
                payments={sortedPayments}
                derivedBillsById={derivedBillsById}
                amountsHidden={amountsHidden}
                onSelectPayment={(p) => setSelectedPayment(p)}
              />
            )}

            {activeTab === "ledger" && (
              <SupplierLedgerTab
                supplierId={supplier.id}
                bills={bills}
                payments={payments}
                derivedBillsById={derivedBillsById}
                amountsHidden={amountsHidden}
                onSelectBill={(d) => setSelectedBill(d)}
                onSelectPayment={(p) => setSelectedPayment(p)}
              />
            )}
          </div>
        </>
      ) : (
        <section
          data-testid="supplier-financial-restricted"
          className="flex flex-col items-center gap-2 rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center"
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-subtle text-fg-muted">
            <Lock size={20} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <h2 className="text-[15px] font-semibold text-fg-primary">
            Financial details are restricted
          </h2>
          <p className="max-w-sm text-[13px] text-fg-secondary">
            Purchase history, payment records, outstanding balances, and ledger
            details are visible to the Owner account only.
          </p>
        </section>
      )}

      {/* More Actions Menu Sheet */}
      {moreOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setMoreOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 sm:items-center sm:p-4"
          >
            <div
              role="menu"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-t-2xl border border-edge-subtle bg-surface pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-2xl sm:pb-2"
            >
              <div className="border-b border-edge-subtle px-4 py-3">
                <p className="truncate text-[14px] font-semibold text-fg-primary">
                  {supplier.businessName}
                </p>
                <p className="truncate text-[12px] text-fg-muted">
                  {supplier.location}
                </p>
              </div>
              <div className="flex flex-col p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    void handleCopyPhone(supplier.primaryPhone);
                  }}
                  className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-medium text-fg-primary hover:bg-surface-subtle"
                >
                  <Copy
                    size={17}
                    strokeWidth={1.9}
                    className="text-fg-secondary"
                  />
                  <span>Copy Phone Number</span>
                </button>
                {isOwner && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreOpen(false);
                        setEditOpen(true);
                      }}
                      className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-medium text-fg-primary hover:bg-surface-subtle"
                    >
                      <Pencil
                        size={17}
                        strokeWidth={1.9}
                        className="text-fg-secondary"
                      />
                      <span>Edit Supplier</span>
                    </button>
                    <div className="my-1 border-t border-edge-subtle" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreOpen(false);
                        setArchiveDialogOpen(true);
                      }}
                      className={[
                        "ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-semibold",
                        supplier.archived
                          ? "text-fg-brand hover:bg-brand-primary-soft/60"
                          : "text-error-text hover:bg-error-soft",
                      ].join(" ")}
                    >
                      {supplier.archived ? (
                        <>
                          <RotateCcw size={17} strokeWidth={2} />
                          <span>Restore Supplier</span>
                        </>
                      ) : (
                        <>
                          <Archive size={17} strokeWidth={2} />
                          <span>Archive Supplier</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Detail Sheets (Owner-only) */}
      {isOwner && (
        <>
          <OutstandingBillsSheet
            open={outstandingOpen}
            supplier={supplier}
            rows={outstandingRows}
            amountsHidden={amountsHidden}
            onSelectBill={(d) => {
              setOutstandingOpen(false);
              setSelectedBill(d);
            }}
            onClose={() => setOutstandingOpen(false)}
          />

          <PurchaseBillDetailsSheet
            open={Boolean(selectedBill)}
            supplier={supplier}
            derived={selectedBill}
            amountsHidden={amountsHidden}
            onSelectPayment={(p) => {
              setSelectedBill(null);
              setSelectedPayment(p);
            }}
            onClose={() => setSelectedBill(null)}
          />

          <PaymentDetailsSheet
            open={Boolean(selectedPayment)}
            supplier={supplier}
            payment={selectedPayment}
            derivedBillsById={derivedBillsById}
            amountsHidden={amountsHidden}
            onSelectBill={(d) => {
              setSelectedPayment(null);
              setSelectedBill(d);
            }}
            onClose={() => setSelectedPayment(null)}
          />

          <RecordSupplierPaymentSheet
            open={paymentOpen}
            supplierId={supplier.id}
            supplierName={supplier.businessName}
            outstandingBills={outstandingRows.map((r) => ({
              purchaseId: r.derived.bill.id,
              billRef: r.derived.bill.billRef,
              billDate: r.derived.bill.billDate,
              balancePaise: r.derived.balanceDuePaise,
            }))}
            amountsHidden={amountsHidden}
            onConfirm={async (params) => {
              const rec =
                getDefaultPurchaseLedgerStore().recordSupplierPayment(params);
              showFeedback(
                "success",
                `Posted supplier payment (${rec.reference}). Balances & ledger updated.`,
              );
              await loadData();
              onSupplierMutated?.();
            }}
            onClose={() => setPaymentOpen(false)}
          />
        </>
      )}

      {/* Edit & Archive Dialogs */}
      <SupplierFormModal
        open={editOpen}
        mode="edit"
        editingSupplier={supplier}
        existingSuppliers={allSuppliers}
        onCreate={async () => {
          throw new SupplierRepositoryError(
            "VALIDATION",
            "Create is disabled in edit mode.",
          );
        }}
        onUpdate={async (input) => {
          const updated = await repo.updateSupplier(input);
          setSupplier(updated);
          setAllSuppliers((prev) =>
            prev.map((s) => (s.id === updated.id ? updated : s)),
          );
          showFeedback("success", "Supplier details updated.");
          onSupplierMutated?.();
          return updated;
        }}
        onClose={() => setEditOpen(false)}
      />

      <SupplierArchiveDialog
        open={archiveDialogOpen}
        mode={supplier.archived ? "restore" : "archive"}
        item={viewItem}
        role={role}
        amountsHidden={amountsHidden}
        onCancel={() => setArchiveDialogOpen(false)}
        onConfirm={() => {
          setArchiveDialogOpen(false);
          const run = supplier.archived
            ? repo.restoreSupplier(supplier.id)
            : repo.archiveSupplier(supplier.id);
          void run
            .then((updated) => {
              setSupplier(updated);
              setAllSuppliers((prev) =>
                prev.map((s) => (s.id === updated.id ? updated : s)),
              );
              showFeedback(
                "success",
                updated.archived ? "Supplier archived." : "Supplier restored.",
              );
              onSupplierMutated?.();
            })
            .catch((err) => {
              showFeedback(
                "error",
                err instanceof Error ? err.message : "Action failed.",
              );
            });
        }}
      />
    </div>
  );
}
