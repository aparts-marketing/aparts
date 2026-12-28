import { useMemo, useState } from "react";
import { SearchInput } from "../../../design-system";
import { BottomSheet } from "../../../layout";
import type { CustomerProductHistoryEntry } from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";
import { CustomerPartThumb } from "./CustomerPartThumb";

export interface CustomerProductsTabProps {
  products: readonly CustomerProductHistoryEntry[];
  hideAmounts?: boolean;
}

type ProductSortMode = "recent" | "frequent" | "quantity" | "name";

/**
 * Customer Product Purchase History tab.
 * Shows historical selling price snapshots (NEVER purchase costs or current
 * catalog prices), excludes cancelled bills, and reflects net returned qty.
 */
export function CustomerProductsTab({
  products,
  hideAmounts = false,
}: CustomerProductsTabProps) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<ProductSortMode>("recent");
  const [selected, setSelected] = useState<CustomerProductHistoryEntry | null>(
    null,
  );

  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!q) return true;
      return (
        p.productName.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.brand ?? "").toLowerCase().includes(q) ||
        (p.model ?? "").toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case "frequent":
          return (
            b.purchaseCount - a.purchaseCount || b.netQuantity - a.netQuantity
          );
        case "quantity":
          return b.netQuantity - a.netQuantity;
        case "name":
          return a.productName.localeCompare(b.productName);
        case "recent":
        default:
          return Date.parse(b.lastPurchaseAt) - Date.parse(a.lastPurchaseAt);
      }
    });
    return list;
  }, [products, query, sortBy]);

  return (
    <div data-testid="customer-products-tab" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-lg border border-edge-subtle bg-surface p-3 sm:flex-row">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search name, SKU, brand or model"
          className="min-w-0 flex-1"
        />
        <select
          aria-label="Sort purchased products"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as ProductSortMode)}
          className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] font-medium text-fg-primary sm:w-52"
        >
          <option value="recent">Recently Purchased</option>
          <option value="frequent">Most Frequently Purchased</option>
          <option value="quantity">Highest Quantity</option>
          <option value="name">Product Name</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-8 text-center text-[13px] text-fg-secondary">
          No purchased products match your search.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((p) => (
            <li key={p.sku}>
              <button
                type="button"
                data-testid={`product-history-${p.sku}`}
                onClick={() => setSelected(p)}
                className="ds-focus-ring flex w-full items-start gap-3 rounded-lg border border-edge-subtle bg-surface p-3 text-left transition-colors hover:border-edge-default"
              >
                <CustomerPartThumb
                  photoIndex={p.photoIndex}
                  alt={p.productName}
                  size={44}
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[14px] font-semibold text-fg-primary">
                    {p.productName}
                  </p>
                  <p className="ds-numeric text-[11px] text-fg-muted">
                    {[p.sku, p.brand, p.model].filter(Boolean).join(" · ")}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-fg-secondary">
                    <span className="ds-numeric">
                      Qty:{" "}
                      <strong className="text-fg-primary">
                        {p.netQuantity} pcs
                      </strong>
                      {p.returnedQuantity > 0
                        ? ` (${p.returnedQuantity} returned)`
                        : ""}
                    </span>
                    <span className="ds-numeric">
                      Purchases:{" "}
                      <strong className="text-fg-primary">
                        {p.purchaseCount}
                      </strong>
                    </span>
                    <span className="ds-numeric">
                      Last: {formatCustomerDate(p.lastPurchaseAt)} ·{" "}
                      <strong className="text-fg-primary">
                        {money(p.lastUnitPricePaise)}
                      </strong>
                    </span>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Individual Product Purchase History Sheet */}
      <BottomSheet
        open={Boolean(selected)}
        title={selected ? selected.productName : "Product History"}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="flex flex-col gap-3 text-[13px]">
            <p className="ds-numeric text-[12px] text-fg-muted">
              {[selected.sku, selected.brand, selected.model]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <ul className="flex flex-col divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
              {selected.purchases.map((entry, idx) => (
                <li
                  key={`${entry.billId}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                >
                  <div>
                    <p className="ds-numeric font-medium text-fg-primary">
                      {formatCustomerDate(entry.soldAt)} — {entry.quantity}{" "}
                      {entry.quantity === 1 ? "pc" : "pcs"}
                    </p>
                    <p className="ds-numeric text-[11px] text-fg-muted">
                      {entry.billNumber}
                      {entry.returnedQuantity > 0
                        ? ` · ${entry.returnedQuantity} returned`
                        : ""}
                    </p>
                  </div>
                  <span className="ds-numeric font-semibold text-fg-primary">
                    {money(entry.unitPricePaise)} each
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
