import { Check, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput, StatusBadge } from "../../design-system";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import { formatSupplierAmount } from "../../suppliers/utils/supplierFormatting";
import { searchPurchaseCatalog } from "../data/purchaseProductCatalog";
import type { PurchaseCatalogItem } from "../types/purchase";
import { InlineNewProductModal } from "./InlineNewProductModal";

export interface ProductPickerSheetProps {
  open: boolean;
  catalog: readonly PurchaseCatalogItem[];
  alreadyAddedSkus: ReadonlySet<string>;
  showPurchaseRates: boolean;
  amountsHidden: boolean;
  onAddProducts: (products: PurchaseCatalogItem[]) => void;
  onPreviewProductCreated: (product: PurchaseCatalogItem) => void;
  onClose: () => void;
}

/**
 * Fast multi-select searchable product picker reusing APARTS `ProductSearchEngine`.
 * Supports inline "+ Create New Product" via an isolated preview adapter.
 */
export function ProductPickerSheet({
  open,
  catalog,
  alreadyAddedSkus,
  showPurchaseRates,
  amountsHidden,
  onAddProducts,
  onPreviewProductCreated,
  onClose,
}: ProductPickerSheetProps) {
  const [query, setQuery] = useState("");
  const [selectedSkus, setSelectedSkus] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedSkus([]);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !createOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [createOpen, onClose, open]);

  const results = useMemo(
    () => searchPurchaseCatalog(catalog, query),
    [catalog, query],
  );

  if (!open || typeof document === "undefined") return null;

  const toggleSku = (sku: string) => {
    setSelectedSkus((prev) =>
      prev.includes(sku) ? prev.filter((s) => s !== sku) : [...prev, sku],
    );
  };

  const handleConfirm = () => {
    const picked = selectedSkus
      .map((sku) => catalog.find((p) => p.sku === sku))
      .filter((p): p is PurchaseCatalogItem => Boolean(p));
    if (picked.length > 0) {
      onAddProducts(picked);
    }
    onClose();
  };

  return createPortal(
    <>
      <div
        role="presentation"
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="purchase-product-picker-title"
          data-testid="product-picker-sheet"
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg sm:rounded-2xl"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-3">
            <h2
              id="purchase-product-picker-title"
              className="text-[16px] font-bold text-fg-primary"
            >
              Add Products
            </h2>
            <button
              type="button"
              aria-label="Close product picker"
              onClick={onClose}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
            >
              <X size={20} strokeWidth={1.9} />
            </button>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 border-b border-edge-subtle px-4 py-3">
            <SearchInput
              placeholder="Search name, SKU, brand, model, category..."
              value={query}
              onChange={setQuery}
              aria-label="Search products to purchase"
              data-testid="product-picker-search"
            />
            <Button
              type="button"
              variant="outline"
              leadingIcon={<Plus />}
              data-testid="inline-create-product-button"
              onClick={() => setCreateOpen(true)}
              className="min-h-touch w-full justify-center"
            >
              Create New Product
            </Button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 py-2">
            {results.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-fg-secondary">
                No matching products found. Use &ldquo;Create New Product&rdquo;
                above to add it.
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {results.map((item) => {
                  const isSelected = selectedSkus.includes(item.sku);
                  const alreadyAdded = alreadyAddedSkus.has(
                    item.sku.toUpperCase(),
                  );
                  return (
                    <li key={item.sku}>
                      <button
                        type="button"
                        data-testid={`picker-product-${item.sku}`}
                        aria-pressed={isSelected}
                        onClick={() => toggleSku(item.sku)}
                        className={[
                          "ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                          isSelected
                            ? "border border-brand-primary bg-brand-primary-soft/60"
                            : "border border-transparent hover:bg-surface-subtle",
                        ].join(" ")}
                      >
                        <ProductThumbnail photo={item.photo} size={48} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="min-w-0 break-words text-[13px] font-semibold text-fg-primary">
                              {item.name}
                            </p>
                            {alreadyAdded && (
                              <StatusBadge variant="info">In Bill</StatusBadge>
                            )}
                            {item.isPreviewCreated && (
                              <StatusBadge variant="neutral">New</StatusBadge>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-fg-muted">
                            {item.sku} · {item.category} · {item.stockSummary}
                          </p>
                          {showPurchaseRates &&
                            item.lastPurchaseRatePaise !== null && (
                              <p className="ds-numeric mt-0.5 text-[11px] font-semibold text-fg-secondary">
                                Last rate:{" "}
                                {formatSupplierAmount(
                                  item.lastPurchaseRatePaise,
                                  amountsHidden,
                                )}
                              </p>
                            )}
                        </div>
                        <span
                          className={[
                            "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                            isSelected
                              ? "border-brand-primary bg-brand-primary text-fg-on-brand"
                              : "border-edge-default bg-surface text-transparent",
                          ].join(" ")}
                          aria-hidden="true"
                        >
                          <Check size={14} strokeWidth={2.8} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5 border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="min-h-touch flex-1"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              data-testid="product-picker-confirm"
              disabled={selectedSkus.length === 0}
              onClick={handleConfirm}
              className="min-h-touch flex-1"
            >
              {selectedSkus.length > 0
                ? `Add ${selectedSkus.length} ${selectedSkus.length === 1 ? "Product" : "Products"}`
                : "Select Products"}
            </Button>
          </div>
        </div>
      </div>

      <InlineNewProductModal
        open={createOpen}
        existingCatalog={catalog}
        onProductCreated={(created) => {
          onPreviewProductCreated(created);
          onAddProducts([created]);
          setCreateOpen(false);
          onClose();
        }}
        onClose={() => setCreateOpen(false)}
      />
    </>,
    document.body,
  );
}
