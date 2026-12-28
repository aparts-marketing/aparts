import { ArrowUpDown, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, SearchInput } from "../../design-system";
import type {
  DerivedPurchaseBill,
  PurchasePaymentStatus,
} from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";
import { PurchasePaymentBadge } from "./PurchaseBillDetailsSheet";

export interface SupplierPurchasesTabProps {
  derivedBills: readonly DerivedPurchaseBill[];
  amountsHidden: boolean;
  onSelectBill: (derived: DerivedPurchaseBill) => void;
}

export function SupplierPurchasesTab({
  derivedBills,
  amountsHidden,
  onSelectBill,
}: SupplierPurchasesTabProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | PurchasePaymentStatus
  >("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortOrder, setSortOrder] = useState<"latest" | "oldest">("latest");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = derivedBills.filter((d) => {
      if (statusFilter !== "all" && d.paymentStatus !== statusFilter) {
        return false;
      }
      if (fromDate && d.bill.billDate < fromDate) return false;
      if (toDate && d.bill.billDate > toDate) return false;
      if (q) {
        const hitBill = d.bill.billRef.toLowerCase().includes(q);
        const hitProduct = d.bill.lines.some(
          (l) =>
            l.name.toLowerCase().includes(q) || l.sku.toLowerCase().includes(q),
        );
        if (!hitBill && !hitProduct) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const cmp = a.bill.billDate.localeCompare(b.bill.billDate);
      if (cmp !== 0) return sortOrder === "latest" ? -cmp : cmp;
      return sortOrder === "latest"
        ? b.bill.id.localeCompare(a.bill.id)
        : a.bill.id.localeCompare(b.bill.id);
    });
  }, [derivedBills, fromDate, query, sortOrder, statusFilter, toDate]);

  const hasFilters =
    query.trim() !== "" ||
    statusFilter !== "all" ||
    fromDate !== "" ||
    toDate !== "";

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("all");
    setFromDate("");
    setToDate("");
  };

  if (derivedBills.length === 0) {
    return (
      <div
        data-testid="supplier-purchases-empty"
        className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center"
      >
        <p className="text-[15px] font-semibold text-fg-primary">
          No purchase bills yet
        </p>
        <p className="mt-1 text-[13px] text-fg-secondary">
          Recorded purchase bills from this supplier will appear here.
        </p>
      </div>
    );
  }

  return (
    <div data-testid="supplier-purchases-tab" className="flex flex-col gap-3">
      {/* Search & Controls */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <SearchInput
              placeholder="Search bill no. or product..."
              value={query}
              onChange={setQuery}
              aria-label="Search purchase bills"
              data-testid="purchases-search-input"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<ArrowUpDown />}
            data-testid="purchases-sort-toggle"
            onClick={() =>
              setSortOrder((prev) => (prev === "latest" ? "oldest" : "latest"))
            }
            className="min-h-touch shrink-0 px-3"
          >
            {sortOrder === "latest" ? "Latest" : "Oldest"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: "all", label: "All" },
              { value: "paid", label: "Paid" },
              { value: "partial", label: "Partially Paid" },
              { value: "unpaid", label: "Unpaid" },
            ] as const
          ).map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                data-testid={`purchases-status-${opt.value}`}
                onClick={() => setStatusFilter(opt.value)}
                className={[
                  "ds-focus-ring inline-flex min-h-[36px] items-center rounded-full border px-3 text-[12px] font-semibold transition-colors",
                  active
                    ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                    : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                ].join(" ")}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
            <span>From Date</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
            <span>To Date</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between gap-2 pt-0.5 text-[12px]">
            <span className="text-fg-secondary">
              Showing {filtered.length} of {derivedBills.length} bills
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="ds-focus-ring rounded px-1.5 py-1 font-semibold text-fg-brand hover:underline"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Purchase List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-8 text-center">
          <p className="text-[14px] font-semibold text-fg-primary">
            No matching purchase bills
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="ds-focus-ring mt-2 inline-flex min-h-touch items-center rounded-md px-3 text-[13px] font-semibold text-fg-brand hover:underline"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {filtered.map((derived) => (
            <li key={derived.bill.id}>
              <button
                type="button"
                data-testid={`purchase-bill-card-${derived.bill.id}`}
                onClick={() => onSelectBill(derived)}
                className="ds-focus-ring flex w-full flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5 text-left transition-colors hover:border-edge-default"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-fg-primary">
                      Bill #{derived.bill.billRef}
                    </p>
                    <p className="mt-0.5 text-[12px] text-fg-secondary">
                      {formatSupplierDate(derived.bill.billDate)} ·{" "}
                      {derived.itemCount}{" "}
                      {derived.itemCount === 1 ? "product" : "products"} ·{" "}
                      {derived.totalReceivedQty} pcs
                    </p>
                  </div>
                  <PurchasePaymentBadge
                    status={derived.paymentStatus}
                    isOverdue={derived.isOverdue}
                  />
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-edge-subtle pt-2.5 text-[12px] sm:grid-cols-4">
                  <div>
                    <p className="text-fg-muted">Products</p>
                    <p className="ds-numeric font-medium text-fg-primary">
                      {formatSupplierAmount(
                        derived.productSubtotalPaise,
                        amountsHidden,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-fg-muted">Supplier Freight</p>
                    <p className="ds-numeric font-medium text-fg-primary">
                      {derived.supplierFreightPaise > 0
                        ? formatSupplierAmount(
                            derived.supplierFreightPaise,
                            amountsHidden,
                          )
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-fg-muted">Supplier Payable</p>
                    <p className="ds-numeric font-bold text-fg-primary">
                      {formatSupplierAmount(
                        derived.supplierPayablePaise,
                        amountsHidden,
                      )}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-fg-muted">Paid / Due</p>
                    <p className="ds-numeric font-semibold">
                      <span className="text-success-text">
                        {formatSupplierAmount(derived.paidPaise, amountsHidden)}
                      </span>
                      <span className="text-fg-muted"> / </span>
                      <span
                        className={
                          derived.balanceDuePaise > 0
                            ? "text-warning-text"
                            : "text-fg-secondary"
                        }
                      >
                        {formatSupplierAmount(
                          derived.balanceDuePaise,
                          amountsHidden,
                        )}
                      </span>
                    </p>
                  </div>
                </div>

                {derived.externalFreightPaise > 0 && (
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-info-text">
                    <Truck size={13} strokeWidth={2} aria-hidden="true" />
                    <span>
                      External transport{" "}
                      {formatSupplierAmount(
                        derived.externalFreightPaise,
                        amountsHidden,
                      )}{" "}
                      (excluded from payable)
                    </span>
                  </p>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
