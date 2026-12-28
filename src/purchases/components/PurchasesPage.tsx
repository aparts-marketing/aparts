import { AlertCircle, CheckCircle2, Lock, Plus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, SearchInput, StatusBadge } from "../../design-system";
import type {
  SupplierRecord,
  SupplierRepository,
  SupplierViewerRole,
} from "../../suppliers/types/supplier";
import { getDefaultSupplierRepository } from "../../suppliers/services/supplierRepository";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../../suppliers/utils/supplierFormatting";
import { getDefaultPurchaseDraftRepository } from "../services/purchaseDraftRepository";
import { getDefaultPurchaseLedgerStore } from "../services/purchaseLedgerStore";
import type { DerivedPhase11Purchase } from "../types/phase114";
import type { PurchaseDraftRecord } from "../types/purchase";
import { calculatePurchaseSummary } from "../utils/purchaseCalculations";
import { GoodsReceiptSheet } from "./GoodsReceiptSheet";
import {
  PaymentStatusBadge,
  PostedPurchaseDetailsModal,
  ReceiptStatusBadge,
} from "./PostedPurchaseDetailsModal";
import { RecordCarrierPaymentSheet } from "./RecordCarrierPaymentSheet";
import { RecordSupplierPaymentSheet } from "./RecordSupplierPaymentSheet";

type PurchasesTab =
  "all" | "drafts" | "pending_receipt" | "outstanding" | "completed";

export interface PurchasesPageProps {
  role?: SupplierViewerRole;
  amountsHidden?: boolean;
  supplierRepository?: SupplierRepository;
  onNewPurchase: () => void;
  onResumeDraft: (draftId: string) => void;
  onViewSupplier: (supplierId: string) => void;
  onViewLedger: (supplierId: string) => void;
  onDataChanged?: () => void;
}

export function PurchasesPage({
  role = "owner",
  amountsHidden = false,
  supplierRepository,
  onNewPurchase,
  onResumeDraft,
  onViewSupplier,
  onViewLedger,
  onDataChanged,
}: PurchasesPageProps) {
  const isOwner = role === "owner";
  const store = useMemo(() => getDefaultPurchaseLedgerStore(), []);
  const draftRepo = useMemo(() => getDefaultPurchaseDraftRepository(), []);
  const supRepo = useMemo(
    () => supplierRepository ?? getDefaultSupplierRepository(),
    [supplierRepository],
  );

  const [tick, setTick] = useState(0);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [drafts, setDrafts] = useState<PurchaseDraftRecord[]>([]);
  const [tab, setTab] = useState<PurchasesTab>("all");
  const [query, setQuery] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [receiptFilter, setReceiptFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"latest" | "oldest" | "highest_due">(
    "latest",
  );

  const [selectedDetails, setSelectedDetails] =
    useState<DerivedPhase11Purchase | null>(null);
  const [receivingTarget, setReceivingTarget] =
    useState<DerivedPhase11Purchase | null>(null);
  const [supPaymentTarget, setSupPaymentTarget] = useState<{
    supplierId: string;
    supplierName: string;
    preselectedPurchaseId?: string | null;
  } | null>(null);
  const [carrierPaymentTarget, setCarrierPaymentTarget] =
    useState<DerivedPhase11Purchase | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const refresh = useCallback(async () => {
    const [supList, draftList] = await Promise.all([
      supRepo.listSuppliers(),
      draftRepo.listDrafts(),
    ]);
    setSuppliers(supList);
    setDrafts(draftList);
    setTick((t) => t + 1);
  }, [draftRepo, supRepo]);

  useEffect(() => {
    void refresh();
    const unsub = store.subscribe(() => setTick((t) => t + 1));
    return () => {
      unsub();
    };
  }, [refresh, store]);

  const allDerived = useMemo(
    () => store.getDerivedPurchases(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, tick],
  );
  const inventoryBySku = useMemo(
    () => store.getState().inventoryBySku,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, tick],
  );

  // Keep open details modal synced with live store state!
  const activeDetails = useMemo(
    () =>
      selectedDetails
        ? (allDerived.find(
            (d) => d.purchase.id === selectedDetails.purchase.id,
          ) ?? null)
        : null,
    [allDerived, selectedDetails],
  );

  const summary = useMemo(() => {
    const totalPurchasesPaise = allDerived.reduce(
      (s, d) => s + d.purchase.totalAcquisitionCostPaise,
      0,
    );
    const outstandingPayablesPaise = allDerived.reduce(
      (s, d) => s + d.totalOutstandingPaise,
      0,
    );
    const pendingReceiptsCount = allDerived.filter(
      (d) => d.documentStatus === "posted" && d.receiptStatus !== "received",
    ).length;
    return {
      totalPurchasesPaise,
      outstandingPayablesPaise,
      pendingReceiptsCount,
      draftsCount: drafts.length,
    };
  }, [allDerived, drafts.length]);

  const filteredPurchases = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allDerived.filter((d) => {
      if (tab === "pending_receipt" && d.receiptStatus === "received")
        return false;
      if (tab === "outstanding" && d.totalOutstandingPaise <= 0) return false;
      if (
        tab === "completed" &&
        !(d.receiptStatus === "received" && d.totalOutstandingPaise === 0)
      )
        return false;
      if (supplierFilter && d.purchase.supplierId !== supplierFilter)
        return false;
      if (paymentFilter !== "all" && d.paymentStatus !== paymentFilter)
        return false;
      if (receiptFilter !== "all" && d.receiptStatus !== receiptFilter)
        return false;
      if (q) {
        const hitSup = d.purchase.supplierNameSnapshot
          .toLowerCase()
          .includes(q);
        const hitBill = d.purchase.billRef.toLowerCase().includes(q);
        const hitRef = d.purchase.internalRef.toLowerCase().includes(q);
        const hitProd = d.purchase.lines.some(
          (l) =>
            l.productName.toLowerCase().includes(q) ||
            l.productSku.toLowerCase().includes(q),
        );
        if (!hitSup && !hitBill && !hitRef && !hitProd) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "oldest") {
        return a.purchase.billDate.localeCompare(b.purchase.billDate);
      }
      if (sortBy === "highest_due") {
        return b.totalOutstandingPaise - a.totalOutstandingPaise;
      }
      return b.purchase.billDate.localeCompare(a.purchase.billDate);
    });
  }, [
    allDerived,
    paymentFilter,
    query,
    receiptFilter,
    sortBy,
    supplierFilter,
    tab,
  ]);

  const supOutstandingCandidates = useMemo(() => {
    if (!supPaymentTarget) return [];
    return allDerived
      .filter(
        (d) =>
          d.purchase.supplierId === supPaymentTarget.supplierId &&
          d.supplierBalancePaise > 0,
      )
      .map((d) => ({
        purchaseId: d.purchase.id,
        billRef: d.purchase.billRef,
        billDate: d.purchase.billDate,
        balancePaise: d.supplierBalancePaise,
      }));
  }, [allDerived, supPaymentTarget]);

  if (!isOwner) {
    return (
      <div
        data-testid="purchases-restricted"
        className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3 px-4 py-12 text-center"
      >
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle text-fg-muted">
          <Lock size={22} strokeWidth={1.9} />
        </span>
        <h1 className="text-[18px] font-bold text-fg-primary">
          Purchases are restricted
        </h1>
        <p className="max-w-sm text-[13px] text-fg-secondary">
          Purchase management, goods receipt costs, and supplier/carrier
          payments are restricted to the Owner account.
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="purchases-management-page"
      className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 md:px-6 md:py-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold leading-7 text-fg-primary">
            Purchases
          </h1>
          <p className="text-[13px] text-fg-secondary">
            Bills, goods receipts, and payable obligations.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          leadingIcon={<Plus />}
          data-testid="purchases-new-button"
          onClick={onNewPurchase}
          className="min-h-touch"
        >
          New Purchase
        </Button>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          data-testid="purchases-feedback-toast"
          className={[
            "flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-[13px] font-medium",
            feedback.kind === "error"
              ? "border-error-border bg-error-soft text-error-text"
              : "border-success-border bg-success-soft text-success-text",
          ].join(" ")}
        >
          <div className="flex items-center gap-2">
            {feedback.kind === "error" ? (
              <AlertCircle size={16} />
            ) : (
              <CheckCircle2 size={16} />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setFeedback(null)}
            className="ds-focus-ring rounded p-1"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-edge-subtle bg-surface p-3">
          <p className="text-[11px] font-medium text-fg-muted">
            Total Purchases
          </p>
          <p className="ds-numeric mt-0.5 text-[16px] font-bold text-fg-primary">
            {formatSupplierAmount(summary.totalPurchasesPaise, amountsHidden)}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3">
          <p className="text-[11px] font-medium text-fg-muted">
            Outstanding Payables
          </p>
          <p className="ds-numeric mt-0.5 text-[16px] font-bold text-warning-text">
            {formatSupplierAmount(
              summary.outstandingPayablesPaise,
              amountsHidden,
            )}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3">
          <p className="text-[11px] font-medium text-fg-muted">
            Pending Receipts
          </p>
          <p className="ds-numeric mt-0.5 text-[16px] font-bold text-info-text">
            {summary.pendingReceiptsCount}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3">
          <p className="text-[11px] font-medium text-fg-muted">
            Purchase Drafts
          </p>
          <p className="ds-numeric mt-0.5 text-[16px] font-bold text-fg-primary">
            {summary.draftsCount}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-edge-subtle bg-surface p-1.5">
        {(
          [
            { value: "all", label: "All Purchases" },
            { value: "drafts", label: `Drafts (${drafts.length})` },
            {
              value: "pending_receipt",
              label: `Pending Receipt (${summary.pendingReceiptsCount})`,
            },
            { value: "outstanding", label: "Outstanding" },
            { value: "completed", label: "Completed" },
          ] as const
        ).map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={tab === t.value}
            data-testid={`purchases-tab-${t.value}`}
            onClick={() => setTab(t.value)}
            className={[
              "ds-focus-ring min-h-[38px] rounded-lg px-3 text-[12px] font-semibold transition-colors",
              tab === t.value
                ? "bg-brand-primary text-fg-on-brand"
                : "text-fg-secondary hover:bg-surface-subtle",
            ].join(" ")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "drafts" ? (
        drafts.length === 0 ? (
          <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center">
            <p className="text-[14px] font-semibold text-fg-primary">
              No saved purchase drafts
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {drafts.map((d) => {
              const s = calculatePurchaseSummary(d.items, d.transportation);
              return (
                <li
                  key={d.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-[14px] font-semibold text-fg-primary">
                        {d.supplierName || "Supplier not selected"}
                      </p>
                      <StatusBadge
                        variant={
                          d.status === "ready_for_receipt" ? "info" : "neutral"
                        }
                      >
                        {d.status === "ready_for_receipt"
                          ? "Ready for Review"
                          : "Draft"}
                      </StatusBadge>
                    </div>
                    <p className="mt-0.5 text-[12px] text-fg-secondary">
                      Bill #{d.billNumber || "—"} · {d.items.length} products ·{" "}
                      {formatSupplierAmount(
                        s.totalAcquisitionCostPaise,
                        amountsHidden,
                      )}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onResumeDraft(d.id)}
                    className="min-h-touch shrink-0 px-3"
                  >
                    Open
                  </Button>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <>
          {/* Search & Filters */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3">
            <SearchInput
              placeholder="Search supplier, bill no., or product..."
              value={query}
              onChange={setQuery}
              data-testid="purchases-list-search"
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                aria-label="Filter by supplier"
                value={supplierFilter}
                onChange={(e) => setSupplierFilter(e.target.value)}
                className="ds-focus-ring min-h-[38px] rounded-md border border-edge-default bg-surface px-2 text-[12px]"
              >
                <option value="">All Suppliers</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.businessName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by payment status"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="ds-focus-ring min-h-[38px] rounded-md border border-edge-default bg-surface px-2 text-[12px]"
              >
                <option value="all">All Payment</option>
                <option value="unpaid">Unpaid</option>
                <option value="partial">Partially Paid</option>
                <option value="paid">Paid</option>
              </select>
              <select
                aria-label="Filter by receipt status"
                value={receiptFilter}
                onChange={(e) => setReceiptFilter(e.target.value)}
                className="ds-focus-ring min-h-[38px] rounded-md border border-edge-default bg-surface px-2 text-[12px]"
              >
                <option value="all">All Receipt</option>
                <option value="not_received">Not Received</option>
                <option value="partial">Partially Received</option>
                <option value="received">Fully Received</option>
              </select>
              <select
                aria-label="Sort purchases"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as "latest" | "oldest" | "highest_due",
                  )
                }
                className="ds-focus-ring min-h-[38px] rounded-md border border-edge-default bg-surface px-2 text-[12px]"
              >
                <option value="latest">Latest Date</option>
                <option value="oldest">Oldest Date</option>
                <option value="highest_due">Highest Due</option>
              </select>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="flex flex-col gap-2.5 md:hidden">
            {filteredPurchases.map((d) => (
              <button
                key={d.purchase.id}
                type="button"
                data-testid={`purchase-mgmt-card-${d.purchase.id}`}
                onClick={() => setSelectedDetails(d)}
                className="ds-focus-ring flex w-full flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-3.5 text-left"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold text-fg-primary">
                      {d.purchase.supplierNameSnapshot}
                    </p>
                    <p className="text-[12px] text-fg-secondary">
                      Bill #{d.purchase.billRef} ·{" "}
                      {formatSupplierDate(d.purchase.billDate)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="ds-numeric text-[14px] font-bold text-fg-primary">
                      {formatSupplierAmount(
                        d.purchase.totalAcquisitionCostPaise,
                        amountsHidden,
                      )}
                    </p>
                    {d.totalOutstandingPaise > 0 && (
                      <p className="ds-numeric text-[11px] font-semibold text-warning-text">
                        Due{" "}
                        {formatSupplierAmount(
                          d.totalOutstandingPaise,
                          amountsHidden,
                        )}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 border-t border-edge-subtle pt-2">
                  <ReceiptStatusBadge status={d.receiptStatus} />
                  <PaymentStatusBadge status={d.paymentStatus} />
                  {d.carrierBalancePaise > 0 && (
                    <StatusBadge variant="info">
                      Carrier due{" "}
                      {formatSupplierAmount(
                        d.carrierBalancePaise,
                        amountsHidden,
                      )}
                    </StatusBadge>
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-edge-subtle bg-surface md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-edge-subtle bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                    <th className="py-3 pl-4 pr-3">Supplier / Bill</th>
                    <th className="px-3 py-3">Date</th>
                    <th className="px-3 py-3">Receipt</th>
                    <th className="px-3 py-3">Payment</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="py-3 pl-3 pr-4 text-right">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-edge-subtle">
                  {filteredPurchases.map((d) => (
                    <tr
                      key={d.purchase.id}
                      data-testid={`purchase-mgmt-row-${d.purchase.id}`}
                      onClick={() => setSelectedDetails(d)}
                      className="cursor-pointer transition-colors hover:bg-surface-subtle/70"
                    >
                      <td className="py-3 pl-4 pr-3">
                        <p className="font-semibold text-fg-primary">
                          {d.purchase.supplierNameSnapshot}
                        </p>
                        <p className="text-[11px] text-fg-muted">
                          Bill #{d.purchase.billRef} · {d.purchase.lines.length}{" "}
                          items
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-fg-secondary">
                        {formatSupplierDate(d.purchase.billDate)}
                      </td>
                      <td className="px-3 py-3">
                        <ReceiptStatusBadge status={d.receiptStatus} />
                      </td>
                      <td className="px-3 py-3">
                        <PaymentStatusBadge status={d.paymentStatus} />
                      </td>
                      <td className="ds-numeric whitespace-nowrap px-3 py-3 text-right font-semibold text-fg-primary">
                        {formatSupplierAmount(
                          d.purchase.totalAcquisitionCostPaise,
                          amountsHidden,
                        )}
                      </td>
                      <td className="ds-numeric whitespace-nowrap py-3 pl-3 pr-4 text-right font-bold text-warning-text">
                        {formatSupplierAmount(
                          d.totalOutstandingPaise,
                          amountsHidden,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Modals & Sheets */}
      <PostedPurchaseDetailsModal
        open={Boolean(activeDetails)}
        derived={activeDetails}
        amountsHidden={amountsHidden}
        onReceiveGoods={(d) => setReceivingTarget(d)}
        onRecordSupplierPayment={(d) =>
          setSupPaymentTarget({
            supplierId: d.purchase.supplierId,
            supplierName: d.purchase.supplierNameSnapshot,
            preselectedPurchaseId: d.purchase.id,
          })
        }
        onRecordCarrierPayment={(d) => setCarrierPaymentTarget(d)}
        onViewSupplier={onViewSupplier}
        onViewLedger={onViewLedger}
        onClose={() => setSelectedDetails(null)}
      />

      <GoodsReceiptSheet
        open={Boolean(receivingTarget)}
        derived={receivingTarget}
        inventoryBySku={inventoryBySku}
        onConfirm={async (params) => {
          const rec = store.receiveGoods(params);
          setFeedback({
            kind: "success",
            message: `Received goods (${rec.receiptRef}). Simulated stock & weighted average cost updated.`,
          });
          setTick((t) => t + 1);
          onDataChanged?.();
        }}
        onClose={() => setReceivingTarget(null)}
      />

      <RecordSupplierPaymentSheet
        open={Boolean(supPaymentTarget)}
        supplierId={supPaymentTarget?.supplierId ?? ""}
        supplierName={supPaymentTarget?.supplierName ?? ""}
        outstandingBills={supOutstandingCandidates}
        preselectedPurchaseId={supPaymentTarget?.preselectedPurchaseId}
        amountsHidden={amountsHidden}
        onConfirm={async (params) => {
          const rec = store.recordSupplierPayment(params);
          setFeedback({
            kind: "success",
            message: `Posted supplier payment (${rec.reference}). Ledger and balances updated.`,
          });
          setTick((t) => t + 1);
          onDataChanged?.();
        }}
        onClose={() => setSupPaymentTarget(null)}
      />

      <RecordCarrierPaymentSheet
        open={Boolean(carrierPaymentTarget)}
        derived={carrierPaymentTarget}
        amountsHidden={amountsHidden}
        onConfirm={async (params) => {
          const rec = store.recordCarrierPayment(params);
          setFeedback({
            kind: "success",
            message: `Recorded carrier payment (${rec.reference}). Supplier outstanding unchanged.`,
          });
          setTick((t) => t + 1);
          onDataChanged?.();
        }}
        onClose={() => setCarrierPaymentTarget(null)}
      />
    </div>
  );
}
