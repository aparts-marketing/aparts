import { billingDirectory } from "../integration/accounts";
import { createCustomerRepository } from "../customers/repository/customerRepository";
import { createCustomerLedgerRepository } from "../customers/repository/customerLedgerRepository";
import { ArrowLeft, History, ShoppingCart, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput } from "../design-system";
import {
  INVENTORY_CATEGORIES,
  sampleInventoryProducts,
  type InventoryCategory,
  type InventoryProduct,
} from "../inventory/inventoryData";
import {
  addProductToCart,
  calculateBillingTotals,
  clearBillingDraftStorage,
  createEmptyBillingDraft,
  formatBillingPrice,
  getActiveBillingProducts,
  loadBillingDraft,
  recalculateCartForPriceMode,
  saveBillingDraft,
  searchBillingProducts,
} from "./billingLogic";
import {
  calculateCheckoutSummary,
  clearCheckoutDraftStorage,
  createEmptyCheckoutDraft,
  loadBillingCustomers,
  loadCheckoutDraft,
  saveCheckoutDraft,
  WALK_IN_CUSTOMER,
} from "./checkoutLogic";
import type {
  BillingCheckoutDraft,
  BillingCustomerRecord,
} from "./checkoutTypes";
import { BillingCartPanel } from "./components/BillingCartPanel";
import { BillingProductCard } from "./components/BillingProductCard";
import { BillSuccessView } from "./components/BillSuccessView";
import { CheckoutSummaryView } from "./components/CheckoutSummaryView";
import { InvoicePreviewView } from "./components/InvoicePreviewView";
import { ReviewBillView } from "./components/ReviewBillView";
import {
  applyCustomerBalanceDeltas,
  confirmBillAtomically,
  getStockOverrideMap,
  loadPostingStore,
  type BillingPostingStore,
  type PostedSaleInvoice,
} from "./postingService";
import type {
  BillingDraft,
  BillingIntegrationAdapters,
  BillingPriceMode,
  UserRole,
} from "./types";

export interface BillingPageProps extends BillingIntegrationAdapters {
  role?: UserRole;
  /** Read-only source catalog (defaults to sampleInventoryProducts without mutation). */
  integrated?: boolean;
  products?: readonly InventoryProduct[];
  onBack?: () => void;
  stickyBottomOffsetClass?: string;
}

export function BillingPage({
  role = "owner",
  integrated = false,
  products = sampleInventoryProducts,
  stockBySku,
  onContinueToCheckout,
  onBack,
  stickyBottomOffsetClass = "bottom-0",
}: BillingPageProps) {
  const [draft, setDraft] = useState<BillingDraft>(() => loadBillingDraft());
  const [customers, setCustomers] = useState<BillingCustomerRecord[]>(() =>
    integrated
      ? billingDirectory(
          createCustomerRepository({ integrated: true }).listCustomers(),
          createCustomerLedgerRepository({ integrated: true }).getDataset(),
        )
      : loadBillingCustomers(),
  );
  const [checkout, setCheckout] = useState<BillingCheckoutDraft>(() =>
    loadCheckoutDraft(),
  );
  const [postingStore, setPostingStore] = useState<BillingPostingStore>(() =>
    integrated
      ? { ...loadPostingStore(), stockOverrides: {} }
      : loadPostingStore(),
  );
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<InventoryCategory>("All");
  const [view, setView] = useState<
    "pos" | "checkout" | "review" | "success" | "invoice"
  >("pos");
  const [activeInvoice, setActiveInvoice] = useState<PostedSaleInvoice | null>(
    null,
  );
  const [autoPrintInvoice, setAutoPrintInvoice] = useState(false);
  const [deduplicatedConfirm, setDeduplicatedConfirm] = useState(false);
  const [confirmErrors, setConfirmErrors] = useState<string[]>([]);
  const [isConfirming, setIsConfirming] = useState(false);
  const [recentSalesOpen, setRecentSalesOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<BillingPriceMode | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const actionLockRef = useRef(false);
  const confirmLockRef = useRef(false);

  // Persist drafts on every meaningful change (isolated from posted sales).
  useEffect(() => {
    if (draft.items.length > 0) {
      saveBillingDraft(draft);
    }
  }, [draft]);

  useEffect(() => {
    saveCheckoutDraft(checkout);
  }, [checkout]);

  // Browser unload warning when cart has items.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (draft.items.length > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [draft.items.length]);

  const effectiveStockBySku = useMemo(() => {
    const merged = new Map(stockBySku ? stockBySku.entries() : []);
    for (const [sku, stock] of getStockOverrideMap(postingStore).entries()) {
      merged.set(sku, stock);
    }
    return merged;
  }, [postingStore, stockBySku]);

  const activeProducts = useMemo(
    () => getActiveBillingProducts(products, effectiveStockBySku),
    [effectiveStockBySku, products],
  );

  const productsBySku = useMemo(() => {
    const map = new Map<string, InventoryProduct>();
    for (const p of activeProducts) {
      map.set(p.sku, p);
    }
    return map;
  }, [activeProducts]);

  const filteredProducts = useMemo(
    () => searchBillingProducts(activeProducts, query, category),
    [activeProducts, category, query],
  );

  const qtyBySku = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of draft.items) {
      map.set(item.sku, (map.get(item.sku) ?? 0) + item.quantity);
    }
    return map;
  }, [draft.items]);

  const totals = useMemo(
    () => calculateBillingTotals(draft.items),
    [draft.items],
  );

  const effectiveCustomers = useMemo(
    () => applyCustomerBalanceDeltas(customers, postingStore),
    [customers, postingStore],
  );

  const selectedCustomer = useMemo(
    () =>
      effectiveCustomers.find(
        (c) => c.id === checkout.customerId && !c.archived,
      ) ?? WALK_IN_CUSTOMER,
    [checkout.customerId, effectiveCustomers],
  );

  const checkoutSummary = useMemo(
    () =>
      calculateCheckoutSummary({
        items: draft.items,
        checkout,
        customer: selectedCustomer,
        role,
      }),
    [checkout, draft.items, role, selectedCustomer],
  );

  const handleQuickAdd = useCallback((product: InventoryProduct) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setDraft((prev) => ({
      ...prev,
      items: addProductToCart(prev.items, product, prev.priceMode),
      updatedAt: new Date().toISOString(),
    }));
    window.setTimeout(() => {
      actionLockRef.current = false;
    }, 80);
  }, []);

  const requestPriceModeChange = (nextMode: BillingPriceMode) => {
    if (nextMode === draft.priceMode) return;
    if (draft.items.length > 0) {
      setPendingMode(nextMode);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      priceMode: nextMode,
      updatedAt: new Date().toISOString(),
    }));
  };

  const confirmPriceModeChange = (keepOverrides: boolean) => {
    if (!pendingMode) return;
    setDraft((prev) => ({
      ...prev,
      priceMode: pendingMode,
      items: recalculateCartForPriceMode(prev.items, pendingMode, {
        keepOverrides,
      }),
      updatedAt: new Date().toISOString(),
    }));
    setPendingMode(null);
  };

  const handleSelectCustomer = (
    customer: BillingCustomerRecord,
    applyMode: boolean,
  ) => {
    setCheckout((prev) => ({ ...prev, customerId: customer.id }));
    if (applyMode && customer.type !== draft.priceMode) {
      setDraft((prev) => ({
        ...prev,
        priceMode: customer.type,
        items: recalculateCartForPriceMode(prev.items, customer.type, {
          keepOverrides: false,
        }),
        updatedAt: new Date().toISOString(),
      }));
    }
  };

  const handleClearBillConfirmed = () => {
    clearBillingDraftStorage();
    clearCheckoutDraftStorage();
    setDraft(createEmptyBillingDraft(draft.priceMode));
    setCheckout(createEmptyCheckoutDraft());
    setConfirmErrors([]);
    setClearConfirmOpen(false);
    setMobileCartOpen(false);
    setView("pos");
  };

  const handleNewBill = () => {
    clearBillingDraftStorage();
    clearCheckoutDraftStorage();
    setDraft(createEmptyBillingDraft(draft.priceMode));
    setCheckout(createEmptyCheckoutDraft());
    setActiveInvoice(null);
    setAutoPrintInvoice(false);
    setDeduplicatedConfirm(false);
    setConfirmErrors([]);
    setMobileCartOpen(false);
    setView("pos");
  };

  const handleConfirmBill = () => {
    if (confirmLockRef.current) return;
    confirmLockRef.current = true;
    setIsConfirming(true);
    setConfirmErrors([]);

    const baseCustomer =
      customers.find((c) => c.id === checkout.customerId && !c.archived) ??
      WALK_IN_CUSTOMER;

    const result = confirmBillAtomically({
      store: postingStore,
      draft,
      checkout,
      customer: baseCustomer,
      products: activeProducts,
      role,
      operationId: `op-${draft.id}`,
    });

    if (!result.ok) {
      setConfirmErrors(result.errors);
      setIsConfirming(false);
      confirmLockRef.current = false;
      return;
    }

    // Clear draft ONLY after confirmed atomic commit.
    setPostingStore(result.store);
    setActiveInvoice(result.invoice);
    setDeduplicatedConfirm(result.deduplicated);
    setAutoPrintInvoice(false);
    clearBillingDraftStorage();
    clearCheckoutDraftStorage();
    setDraft(createEmptyBillingDraft(draft.priceMode));
    setCheckout(createEmptyCheckoutDraft());
    setView("success");
    setIsConfirming(false);
    confirmLockRef.current = false;

    onContinueToCheckout?.(draft, totals);
  };

  const handleBack = () => {
    if (view === "invoice") {
      setAutoPrintInvoice(false);
      setView("success");
      return;
    }
    if (view === "review") {
      setConfirmErrors([]);
      setView("checkout");
      return;
    }
    if (view === "checkout") {
      setView("pos");
      return;
    }
    if (draft.items.length > 0 && onBack) {
      setLeaveConfirmOpen(true);
      return;
    }
    onBack?.();
  };

  if (view === "invoice" && activeInvoice) {
    return (
      <InvoicePreviewView
        invoice={activeInvoice}
        autoPrint={autoPrintInvoice}
        onBack={() => {
          setAutoPrintInvoice(false);
          setView("success");
        }}
        onNewBill={handleNewBill}
      />
    );
  }

  if (view === "success" && activeInvoice) {
    return (
      <BillSuccessView
        invoice={activeInvoice}
        deduplicated={deduplicatedConfirm}
        onViewInvoice={() => {
          setAutoPrintInvoice(false);
          setView("invoice");
        }}
        onPrintInvoice={() => {
          setAutoPrintInvoice(true);
          setView("invoice");
        }}
        onNewBill={handleNewBill}
      />
    );
  }

  if (view === "review") {
    return (
      <ReviewBillView
        draft={draft}
        checkout={checkout}
        customer={selectedCustomer}
        summary={checkoutSummary}
        role={role}
        confirmErrors={confirmErrors}
        isConfirming={isConfirming}
        onBackToEdit={() => {
          setConfirmErrors([]);
          setView("checkout");
        }}
        onConfirmEntry={handleConfirmBill}
        stickyBottomOffsetClass={stickyBottomOffsetClass}
      />
    );
  }

  if (view === "checkout") {
    return (
      <CheckoutSummaryView
        draft={draft}
        checkout={checkout}
        customers={effectiveCustomers}
        selectedCustomer={selectedCustomer}
        summary={checkoutSummary}
        role={role}
        onChangeCheckout={setCheckout}
        onSelectCustomer={handleSelectCustomer}
        onCustomersUpdated={(all, created) => {
          setCustomers(integrated ? [...customers, created] : all);
          setCheckout((prev) => ({ ...prev, customerId: created.id }));
        }}
        onBack={() => setView("pos")}
        onReviewBill={() => {
          setConfirmErrors([]);
          setView("review");
        }}
        stickyBottomOffsetClass={stickyBottomOffsetClass}
      />
    );
  }

  return (
    <div
      data-testid="billing-page"
      className={`mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 md:px-6 lg:pb-6 ${
        stickyBottomOffsetClass !== "bottom-0" ? "pb-32" : "pb-28"
      }`}
    >
      {/* New Bill Header */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button
              type="button"
              aria-label="Back"
              onClick={handleBack}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
            >
              <ArrowLeft size={20} strokeWidth={2} />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-[20px] font-bold leading-6 text-fg-primary sm:text-[22px]">
              New Bill
            </h1>
            <p className="text-[12px] text-fg-secondary">
              {totals.itemCount} {totals.itemCount === 1 ? "item" : "items"} ·{" "}
              {totals.totalQuantity} pcs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {postingStore.invoices.length > 0 && (
            <button
              type="button"
              data-testid="billing-recent-sales-button"
              onClick={() => setRecentSalesOpen(true)}
              className="ds-focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
            >
              <History size={14} strokeWidth={2} />
              Sales ({postingStore.invoices.length})
            </button>
          )}
          {/* Retail / Wholesale Price Mode Switch */}
          <div
            role="group"
            aria-label="Billing price mode"
            className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5"
          >
            {(["retail", "wholesale"] as const).map((m) => {
              const active = draft.priceMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={active}
                  data-testid={`price-mode-${m}`}
                  onClick={() => requestPriceModeChange(m)}
                  className={[
                    "ds-focus-ring inline-flex min-h-[38px] items-center rounded-md px-3 text-[12px] font-semibold capitalize transition-colors",
                    active
                      ? "bg-brand-primary text-fg-on-brand shadow-xs"
                      : "text-fg-secondary hover:text-fg-primary",
                  ].join(" ")}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Responsive Layout: 1-col mobile, 2-col desktop (Product Picker | Sticky Cart) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_380px] lg:items-start">
        {/* Left Column: Search, Category Filters, Product List */}
        <div className="flex min-w-0 flex-col gap-3">
          <SearchInput
            placeholder="Search name, SKU, brand, model, spec..."
            value={query}
            onChange={setQuery}
            aria-label="Search products for billing"
            data-testid="billing-search-input"
          />

          <div
            role="group"
            aria-label="Filter by category"
            className="flex gap-1.5 overflow-x-auto pb-1"
          >
            {INVENTORY_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  data-testid={`billing-category-${cat}`}
                  onClick={() => setCategory(cat)}
                  className={[
                    "ds-focus-ring inline-flex min-h-[36px] shrink-0 items-center rounded-full border px-3 text-[12px] font-semibold transition-colors",
                    active
                      ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                      : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                  ].join(" ")}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[12px] text-fg-muted">
            <span>
              {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "product" : "products"}
            </span>
            {draft.items.length > 0 && (
              <button
                type="button"
                onClick={() => setClearConfirmOpen(true)}
                className="ds-focus-ring rounded px-1.5 py-0.5 font-semibold text-error-text hover:bg-error-soft lg:hidden"
              >
                Clear Bill
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center">
              <p className="text-[14px] font-semibold text-fg-primary">
                No matching products
              </p>
              <p className="mt-1 text-[12px] text-fg-secondary">
                Try a different keyword, SKU, or category.
              </p>
            </div>
          ) : (
            <div
              data-testid="billing-product-list"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
            >
              {filteredProducts.map((product) => (
                <BillingProductCard
                  key={product.sku}
                  product={product}
                  priceMode={draft.priceMode}
                  inCartQty={qtyBySku.get(product.sku) ?? 0}
                  onQuickAdd={handleQuickAdd}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Desktop Sticky Cart */}
        <aside className="hidden lg:sticky lg:top-[72px] lg:block">
          <BillingCartPanel
            items={draft.items}
            productsBySku={productsBySku}
            totals={totals}
            priceMode={draft.priceMode}
            role={role}
            onUpdateQty={(lineId, nextQty) =>
              setDraft((prev) => ({
                ...prev,
                items: prev.items.map((it) =>
                  it.lineId === lineId ? { ...it, quantity: nextQty } : it,
                ),
                updatedAt: new Date().toISOString(),
              }))
            }
            onUpdatePrice={(lineId, paise) =>
              setDraft((prev) => ({
                ...prev,
                items: prev.items.map((it) =>
                  it.lineId === lineId
                    ? {
                        ...it,
                        unitPricePaise: paise,
                        isPriceOverridden: true,
                        zeroPriceConfirmed: false,
                      }
                    : it,
                ),
                updatedAt: new Date().toISOString(),
              }))
            }
            onToggleZeroConfirmed={(lineId, confirmed) =>
              setDraft((prev) => ({
                ...prev,
                items: prev.items.map((it) =>
                  it.lineId === lineId
                    ? { ...it, zeroPriceConfirmed: confirmed }
                    : it,
                ),
                updatedAt: new Date().toISOString(),
              }))
            }
            onRemoveItem={(lineId) =>
              setDraft((prev) => ({
                ...prev,
                items: prev.items.filter((it) => it.lineId !== lineId),
                updatedAt: new Date().toISOString(),
              }))
            }
            onClearBill={() => setClearConfirmOpen(true)}
            onOpenCheckout={() => setView("checkout")}
          />
        </aside>
      </div>

      {/* Mobile Sticky Bottom Cart / Checkout Bar */}
      <div
        className={`no-print fixed inset-x-0 z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur lg:hidden ${stickyBottomOffsetClass}`}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-fg-muted">
              {totals.itemCount} {totals.itemCount === 1 ? "item" : "items"} ·{" "}
              {totals.totalQuantity} pcs
            </p>
            <p
              data-testid="mobile-sticky-subtotal"
              className="ds-numeric text-[18px] font-bold text-fg-brand"
            >
              {formatBillingPrice(totals.subtotalPaise)}
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            leadingIcon={<ShoppingCart />}
            data-testid="mobile-view-cart-button"
            onClick={() => setMobileCartOpen(true)}
            className="min-h-touch shrink-0 px-4"
          >
            {totals.itemCount > 0 ? "View Cart / Checkout" : "View Cart"}
          </Button>
        </div>
      </div>

      {/* Mobile Expandable Cart Bottom Sheet */}
      {mobileCartOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setMobileCartOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 lg:hidden"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Bill cart"
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-3">
                <h2 className="text-[16px] font-bold text-fg-primary">
                  Bill Cart ({totals.itemCount})
                </h2>
                <div className="flex items-center gap-1">
                  {draft.items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setClearConfirmOpen(true)}
                      className="ds-focus-ring rounded px-2 py-1 text-[12px] font-semibold text-error-text hover:bg-error-soft"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Close cart"
                    onClick={() => setMobileCartOpen(false)}
                    className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
                  >
                    <X size={20} strokeWidth={1.9} />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                <BillingCartPanel
                  hideHeader
                  items={draft.items}
                  productsBySku={productsBySku}
                  totals={totals}
                  priceMode={draft.priceMode}
                  role={role}
                  onUpdateQty={(lineId, nextQty) =>
                    setDraft((prev) => ({
                      ...prev,
                      items: prev.items.map((it) =>
                        it.lineId === lineId
                          ? { ...it, quantity: nextQty }
                          : it,
                      ),
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  onUpdatePrice={(lineId, paise) =>
                    setDraft((prev) => ({
                      ...prev,
                      items: prev.items.map((it) =>
                        it.lineId === lineId
                          ? {
                              ...it,
                              unitPricePaise: paise,
                              isPriceOverridden: true,
                              zeroPriceConfirmed: false,
                            }
                          : it,
                      ),
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  onToggleZeroConfirmed={(lineId, confirmed) =>
                    setDraft((prev) => ({
                      ...prev,
                      items: prev.items.map((it) =>
                        it.lineId === lineId
                          ? { ...it, zeroPriceConfirmed: confirmed }
                          : it,
                      ),
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  onRemoveItem={(lineId) =>
                    setDraft((prev) => ({
                      ...prev,
                      items: prev.items.filter((it) => it.lineId !== lineId),
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  onClearBill={() => setClearConfirmOpen(true)}
                  onOpenCheckout={() => {
                    setMobileCartOpen(false);
                    setView("checkout");
                  }}
                />
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Price Mode Change Confirmation */}
      {pendingMode &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setPendingMode(null)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-lg"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Switch to {pendingMode === "retail" ? "Retail" : "Wholesale"}{" "}
                prices?
              </h3>
              <p className="mt-1.5 text-[13px] text-fg-secondary">
                Your cart already has {totals.itemCount}{" "}
                {totals.itemCount === 1 ? "item" : "items"}. Recalculate item
                prices for {pendingMode === "retail" ? "Retail" : "Wholesale"}{" "}
                billing?
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  type="button"
                  variant="primary"
                  className="min-h-touch w-full"
                  onClick={() => confirmPriceModeChange(false)}
                >
                  Recalculate All Prices
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch w-full"
                  onClick={() => confirmPriceModeChange(true)}
                >
                  Keep Manual Overrides
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch w-full"
                  onClick={() => setPendingMode(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Clear Bill Confirmation */}
      {clearConfirmOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setClearConfirmOpen(false)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-lg"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Clear current bill?
              </h3>
              <p className="mt-1.5 text-[13px] text-fg-secondary">
                All {totals.itemCount} items will be removed from this draft.
              </p>
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch flex-1"
                  onClick={() => setClearConfirmOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  data-testid="confirm-clear-bill"
                  className="min-h-touch flex-1"
                  onClick={handleClearBillConfirmed}
                >
                  Clear Bill
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Back Navigation Guard */}
      {leaveConfirmOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setLeaveConfirmOpen(false)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-lg"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Leave current bill?
              </h3>
              <p className="mt-1.5 text-[13px] text-fg-secondary">
                Your draft is automatically saved on this device so you can
                resume later.
              </p>
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch flex-1"
                  onClick={() => setLeaveConfirmOpen(false)}
                >
                  Stay
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  className="min-h-touch flex-1"
                  onClick={() => {
                    setLeaveConfirmOpen(false);
                    onBack?.();
                  }}
                >
                  Leave
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Recent Posted DEMO Sales (Reprint without creating duplicate sales) */}
      {recentSalesOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setRecentSalesOpen(false)}
            className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Recent demo sales"
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
            >
              <div className="flex items-center justify-between border-b border-edge-subtle px-4 py-3">
                <h3 className="text-[16px] font-bold text-fg-primary">
                  Demo Sales ({postingStore.invoices.length})
                </h3>
                <button
                  type="button"
                  aria-label="Close sales list"
                  onClick={() => setRecentSalesOpen(false)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
                >
                  <X size={20} strokeWidth={1.9} />
                </button>
              </div>
              <ul className="divide-y divide-edge-subtle overflow-y-auto px-4 py-2">
                {postingStore.invoices.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                  >
                    <div className="min-w-0">
                      <p className="ds-numeric font-bold text-fg-primary">
                        {inv.invoiceNumber}
                      </p>
                      <p className="truncate text-[12px] text-fg-secondary">
                        {inv.customer.name} ·{" "}
                        {formatBillingPrice(inv.grandTotalPaise)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-[38px] shrink-0 px-3 text-[12px]"
                      onClick={() => {
                        setRecentSalesOpen(false);
                        setActiveInvoice(inv);
                        setDeduplicatedConfirm(false);
                        setAutoPrintInvoice(false);
                        setView("invoice");
                      }}
                    >
                      View
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
