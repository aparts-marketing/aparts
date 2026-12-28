import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../design-system";
import { BottomSheet } from "../layout/Overlay";
import type {
  ProductHistoryEntry,
  ProductHistoryFilterState,
} from "./productHistoryTypes";
import { DEFAULT_HISTORY_FILTERS } from "./productHistoryUtils";
import { projectProductDetailsForRole } from "./productDetailsUtils";
import { ProductActivityDetailModal } from "./components/ProductActivityDetailModal";
import { ProductArchiveConfirmModal } from "./components/ProductArchiveConfirmModal";
import { ProductDetailsHeader } from "./components/ProductDetailsHeader";
import {
  ProductDetailsErrorState,
  ProductDetailsLoadingSkeleton,
  ProductDetailsNotFoundState,
} from "./components/ProductDetailsStates";
import { ProductHistorySection } from "./components/ProductHistorySection";
import { ProductImageGallery } from "./components/ProductImageGallery";
import { ProductMetadataCard } from "./components/ProductMetadataCard";
import { ProductMoreActionsSheet } from "./components/ProductMoreActionsSheet";
import { ProductPricingCard } from "./components/ProductPricingCard";
import { ProductQuickActionsCard } from "./components/ProductQuickActionsCard";
import { ProductSpecificationsCard } from "./components/ProductSpecificationsCard";
import { ProductStockCard } from "./components/ProductStockCard";
import type { ProductDetailsScreenProps } from "./types";

/**
 * Complete mobile-first Product Details screen (Phases 09.1 & 09.3).
 *
 * - Mobile (< 1024px): single vertical scrollable layout with sticky header.
 * - Desktop (>= 1024px): clean 2-column layout (gallery + metadata on left;
 *   stock, pricing, specifications, and quick actions on right) with full-width
 *   responsive Product History table below.
 * - Strictly strips owner-only fields (purchase cost, profit margin, internal notes,
 *   purchase price history) for Employee ("admin") accounts before rendering.
 * - Supports browser Back closing the Activity Detail modal while preserving
 *   history filters and scroll position.
 */
export function ProductDetailsScreen({
  record,
  role,
  priceDisplayMode,
  hideFinancialAmounts = false,
  loading = false,
  errorMessage = null,
  requestedSku,
  draftQty = 0,
  onRetry,
  onBack,
  actions,
  historyEntries,
  historyLoading = false,
  historyError = null,
  onRetryHistory,
}: ProductDetailsScreenProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [historyFilters, setHistoryFilters] =
    useState<ProductHistoryFilterState>(() => ({ ...DEFAULT_HISTORY_FILTERS }));
  const [selectedActivity, setSelectedActivity] =
    useState<ProductHistoryEntry | null>(null);
  const pushedActivityStateRef = useRef(false);
  const savedScrollYRef = useRef<number | null>(null);

  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveSubmitting, setArchiveSubmitting] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const archiveLockRef = useRef(false);

  const [placeholderInfo, setPlaceholderInfo] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeSku = record?.product.sku ?? "";
  useEffect(() => {
    setHistoryFilters({ ...DEFAULT_HISTORY_FILTERS });
    setSelectedActivity(null);
    setArchiveModalOpen(false);
    setArchiveError(null);
  }, [activeSku]);

  // Close Activity Detail modal cleanly on browser Back without losing scroll or filters
  useEffect(() => {
    const onPopState = () => {
      if (pushedActivityStateRef.current) {
        pushedActivityStateRef.current = false;
        setSelectedActivity(null);
        const y = savedScrollYRef.current;
        savedScrollYRef.current = null;
        if (typeof y === "number") {
          window.requestAnimationFrame(() => window.scrollTo(0, y));
        }
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2800);
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (actions?.onBack) {
      actions.onBack();
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    }
  };

  const safeRecord = useMemo(
    () => (record ? projectProductDetailsForRole(record, role) : null),
    [record, role],
  );

  if (loading) {
    return <ProductDetailsLoadingSkeleton />;
  }

  if (errorMessage) {
    return (
      <ProductDetailsErrorState
        message={errorMessage}
        onRetry={onRetry}
        onBack={handleBack}
      />
    );
  }

  if (!safeRecord) {
    return (
      <ProductDetailsNotFoundState
        requestedSku={requestedSku}
        onBack={handleBack}
      />
    );
  }

  const showHistorySection =
    Array.isArray(historyEntries) || historyLoading || Boolean(historyError);

  const handleCopySku = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(safeRecord.product.sku);
      }
      showToast(`SKU ${safeRecord.product.sku} copied.`);
    } catch {
      showToast("Could not copy SKU.");
    }
  };

  const openPlaceholder = (title: string, message: string) => {
    setPlaceholderInfo({ title, message });
  };

  const handleOpenActivity = (entry: ProductHistoryEntry) => {
    savedScrollYRef.current =
      typeof window !== "undefined" ? window.scrollY : null;
    setSelectedActivity(entry);
    try {
      window.history.pushState({ pdActivityModal: entry.id }, "");
      pushedActivityStateRef.current = true;
    } catch {
      pushedActivityStateRef.current = false;
    }
  };

  const handleCloseActivity = () => {
    setSelectedActivity(null);
    if (pushedActivityStateRef.current) {
      pushedActivityStateRef.current = false;
      try {
        window.history.back();
        return;
      } catch {
        // Fallback below restores scroll position.
      }
    }
    const y = savedScrollYRef.current;
    savedScrollYRef.current = null;
    if (typeof y === "number") {
      window.requestAnimationFrame(() => window.scrollTo(0, y));
    }
  };

  const handleViewHistory = showHistorySection
    ? () => {
        const el = document.getElementById("pd-history-section");
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    : undefined;

  const canConfirmArchiveRestore =
    role === "owner" &&
    Boolean(
      safeRecord.product.archived
        ? actions?.onConfirmRestore
        : actions?.onConfirmArchive,
    );

  const handleOpenArchiveRestore = canConfirmArchiveRestore
    ? () => {
        setArchiveError(null);
        setArchiveModalOpen(true);
      }
    : undefined;

  const handleConfirmArchiveRestore = async (reason: string) => {
    if (role !== "owner" || archiveLockRef.current) return;
    const handler = safeRecord.product.archived
      ? actions?.onConfirmRestore
      : actions?.onConfirmArchive;
    if (!handler) return;

    archiveLockRef.current = true;
    setArchiveSubmitting(true);
    setArchiveError(null);
    try {
      await handler(safeRecord.product, reason);
      setArchiveModalOpen(false);
    } catch (err) {
      setArchiveError(
        err instanceof Error
          ? err.message
          : "Could not complete this action. Please try again.",
      );
    } finally {
      archiveLockRef.current = false;
      setArchiveSubmitting(false);
    }
  };

  return (
    <div
      data-testid="product-details-screen"
      className="mx-auto flex w-full max-w-5xl flex-col gap-4 overflow-x-clip pb-6"
    >
      <ProductDetailsHeader
        product={safeRecord.product}
        onBack={handleBack}
        onEditClick={() => {
          if (actions?.onEditProduct) {
            actions.onEditProduct(safeRecord.product);
          } else {
            openPlaceholder(
              "Edit Product",
              "Product editing is not available in this read-only preview yet.",
            );
          }
        }}
        onOpenMoreMenu={() => setMoreOpen(true)}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:items-start">
        {/* Left Column: Image Gallery */}
        <div className="flex flex-col gap-4 lg:col-span-5 lg:col-start-1 lg:row-start-1">
          <ProductImageGallery
            productName={safeRecord.product.name}
            sku={safeRecord.product.sku}
            photos={safeRecord.photos}
          />
        </div>

        {/* Right Column: Stock, Pricing, Specs, Quick Actions */}
        <div className="flex flex-col gap-4 lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1">
          <ProductStockCard record={safeRecord} />

          <ProductPricingCard
            record={safeRecord}
            role={role}
            priceDisplayMode={priceDisplayMode}
            hideFinancialAmounts={hideFinancialAmounts}
          />

          <ProductSpecificationsCard record={safeRecord} role={role} />

          <ProductQuickActionsCard
            record={safeRecord}
            role={role}
            draftQty={draftQty}
            actions={actions}
            onViewHistoryClick={handleViewHistory}
            onArchiveRestoreClick={handleOpenArchiveRestore}
            onPlaceholderAction={openPlaceholder}
          />
        </div>

        {/* Single Metadata Card: bottom of details grid on mobile, under gallery on desktop */}
        <div className="lg:col-span-5 lg:col-start-1 lg:row-start-2">
          <ProductMetadataCard record={safeRecord} />
        </div>
      </div>

      {/* Phase 09.3 Full-Width Product History Section */}
      {showHistorySection && (
        <ProductHistorySection
          entries={historyEntries ?? []}
          role={role}
          hideFinancialAmounts={hideFinancialAmounts}
          filters={historyFilters}
          onFiltersChange={setHistoryFilters}
          onSelectEntry={handleOpenActivity}
          loading={historyLoading}
          errorMessage={historyError}
          onRetry={onRetryHistory}
        />
      )}

      {/* More Actions BottomSheet / Dialog */}
      <ProductMoreActionsSheet
        open={moreOpen}
        record={safeRecord}
        role={role}
        actions={actions}
        onClose={() => setMoreOpen(false)}
        onCopySku={() => void handleCopySku()}
        onViewHistoryClick={handleViewHistory}
        onArchiveRestoreClick={handleOpenArchiveRestore}
        onPlaceholderAction={openPlaceholder}
      />

      {/* Activity Details Modal (preserves filters & scroll, supports browser Back) */}
      <ProductActivityDetailModal
        entry={selectedActivity}
        role={role}
        hideFinancialAmounts={hideFinancialAmounts}
        onClose={handleCloseActivity}
        onNavigateOriginal={actions?.onNavigateOriginalTransaction}
      />

      {/* Owner-Only Archive / Restore Confirmation Modal */}
      {role === "owner" && (
        <ProductArchiveConfirmModal
          open={archiveModalOpen}
          record={safeRecord}
          isSubmitting={archiveSubmitting}
          errorMessage={archiveError}
          onCancel={() => {
            if (!archiveSubmitting) {
              setArchiveError(null);
              setArchiveModalOpen(false);
            }
          }}
          onConfirm={(reason) => void handleConfirmArchiveRestore(reason)}
        />
      )}

      {/* Honest Placeholder Explanation Dialog (never simulates transactions) */}
      <BottomSheet
        open={Boolean(placeholderInfo)}
        title={placeholderInfo?.title ?? "Coming soon"}
        onClose={() => setPlaceholderInfo(null)}
      >
        <div
          data-testid="pd-placeholder-dialog"
          className="flex flex-col gap-3 text-[14px]"
        >
          <p className="leading-5 text-fg-secondary">
            {placeholderInfo?.message}
          </p>
          <Button
            variant="primary"
            fullWidth
            onClick={() => setPlaceholderInfo(null)}
          >
            OK
          </Button>
        </div>
      </BottomSheet>

      {/* Transient Copy Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="pd-toast"
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-2 rounded-lg bg-secondary px-4 py-2.5 text-[13px] font-medium text-fg-inverse shadow-md"
        >
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToastMessage(null)}
            className="ds-focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-white/80 hover:bg-white/10"
          >
            <X size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
