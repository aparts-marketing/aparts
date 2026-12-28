import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Lock,
  Plus,
  Save,
  Truck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../design-system";
import { getDefaultSupplierRepository } from "../suppliers/services/supplierRepository";
import type {
  CreateSupplierInput,
  SupplierFinancialSummary,
  SupplierRecord,
  SupplierRepository,
  SupplierViewerRole,
} from "../suppliers/types/supplier";
import { formatSupplierAmount } from "../suppliers/utils/supplierFormatting";
import { CostBreakdownSection } from "./components/CostBreakdownSection";
import { ProductPickerSheet } from "./components/ProductPickerSheet";
import { PurchaseDraftsSheet } from "./components/PurchaseDraftsSheet";
import { PurchaseItemCard } from "./components/PurchaseItemCard";
import { PurchaseReviewView } from "./components/PurchaseReviewView";
import { PurchaseSummaryCard } from "./components/PurchaseSummaryCard";
import { SupplierSelectorSheet } from "./components/SupplierSelectorSheet";
import { buildPurchaseCatalogItems } from "./data/purchaseProductCatalog";
import {
  createEmptyPurchaseDraft,
  getDefaultPurchaseDraftRepository,
} from "./services/purchaseDraftRepository";
import type {
  FreightPayeeType,
  PurchaseCatalogItem,
  PurchaseDraftRecord,
  PurchaseDraftRepository,
  PurchaseLineItem,
  PurchaseValidationErrors,
} from "./types/purchase";
import { getDefaultPurchaseLedgerStore } from "./services/purchaseLedgerStore";
import { calculatePurchaseSummary } from "./utils/purchaseCalculations";
import {
  hasMeaningfulPurchaseDraftContent,
  hasPurchaseValidationErrors,
  validatePurchaseForReview,
} from "./utils/purchaseValidation";

export interface NewPurchasePageProps {
  products?: readonly import("../inventory/inventoryData").InventoryProduct[];
  role?: SupplierViewerRole;
  amountsHidden?: boolean;
  initialSupplierId?: string | null;
  initialSku?: string | null;
  initialDraftId?: string | null;
  supplierRepository?: SupplierRepository;
  draftRepository?: PurchaseDraftRepository;
  onBack: () => void;
  onSupplierCreated?: () => void;
  onPurchaseConfirmed?: (purchaseId: string) => void;
}

function createLineId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `pline-${crypto.randomUUID()}`;
  }
  return `pline-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function paiseToInputString(paise: number | null): string {
  if (paise === null) return "";
  if (paise % 100 === 0) return String(paise / 100);
  return (paise / 100).toFixed(2);
}

export function NewPurchasePage({
  role = "owner",
  amountsHidden = false,
  initialSupplierId = null,
  products,
  initialSku = null,
  initialDraftId = null,
  supplierRepository,
  draftRepository,
  onBack,
  onSupplierCreated,
  onPurchaseConfirmed,
}: NewPurchasePageProps) {
  const isOwner = role === "owner";
  const supRepo = useMemo(
    () => supplierRepository ?? getDefaultSupplierRepository(),
    [supplierRepository],
  );
  const dRepo = useMemo(
    () => draftRepository ?? getDefaultPurchaseDraftRepository(),
    [draftRepository],
  );
  const ledgerStore = useMemo(() => getDefaultPurchaseLedgerStore(), []);

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [financialSummaries, setFinancialSummaries] = useState<
    Record<string, SupplierFinancialSummary>
  >({});
  const [drafts, setDrafts] = useState<PurchaseDraftRecord[]>([]);
  const [extraCatalog, setExtraCatalog] = useState<PurchaseCatalogItem[]>([]);

  const [draft, setDraft] = useState<PurchaseDraftRecord>(() =>
    createEmptyPurchaseDraft({
      supplierId: initialSupplierId ?? "",
    }),
  );
  const [isDirty, setIsDirty] = useState(false);
  const [mode, setMode] = useState<"edit" | "review">("edit");
  const [saving, setSaving] = useState(false);

  const [errors, setErrors] = useState<PurchaseValidationErrors>({
    lineErrors: {},
  });
  const [supplierSheetOpen, setSupplierSheetOpen] = useState(false);
  const [productSheetOpen, setProductSheetOpen] = useState(false);
  const [draftsSheetOpen, setDraftsSheetOpen] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [duplicateLinePrompt, setDuplicateLinePrompt] = useState<{
    product: PurchaseCatalogItem;
    existingLine: PurchaseLineItem;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const submitLockRef = useRef(false);

  const showFeedback = useCallback(
    (kind: "success" | "error", message: string) => {
      setFeedback({ kind, message });
    },
    [],
  );

  // Load suppliers, financial summaries, existing drafts, and optional initialDraftId
  useEffect(() => {
    let active = true;
    const init = async () => {
      const [supList, draftList] = await Promise.all([
        supRepo.listSuppliers(),
        dRepo.listDrafts(),
      ]);
      if (!active) return;
      setSuppliers(supList);
      setDrafts(draftList);

      if (isOwner) {
        const sums = await supRepo.getFinancialSummaries(
          supList.map((s) => s.id),
        );
        if (active) setFinancialSummaries(sums);
      }

      if (initialDraftId) {
        const found = draftList.find((d) => d.id === initialDraftId);
        if (found) {
          setDraft(found);
          setIsDirty(false);
          return;
        }
      }

      if (initialSupplierId) {
        const foundSup = supList.find(
          (s) => s.id === initialSupplierId && !s.archived,
        );
        if (foundSup) {
          setDraft((prev) => ({
            ...prev,
            supplierId: foundSup.id,
            supplierName: foundSup.businessName,
          }));
        }
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [dRepo, initialDraftId, initialSupplierId, isOwner, supRepo]);

  const catalog = useMemo(
    () => buildPurchaseCatalogItems(extraCatalog, isOwner, products),
    [extraCatalog, isOwner, products],
  );

  const alreadyAddedSkus = useMemo(
    () => new Set(draft.items.map((i) => i.productSku.toUpperCase())),
    [draft.items],
  );

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === draft.supplierId),
    [draft.supplierId, suppliers],
  );

  const summary = useMemo(
    () => calculatePurchaseSummary(draft.items, draft.transportation),
    [draft.items, draft.transportation],
  );

  const existingBillKeys = useMemo(() => {
    const posted = ledgerStore.getSupplierBillsAndPayments().bills.map((b) => ({
      id: b.id,
      supplierId: b.supplierId,
      billRef: b.billRef,
      billDate: b.billDate,
    }));
    const otherDrafts = drafts
      .filter((d) => d.id !== draft.id && d.billNumber.trim())
      .map((d) => ({
        id: d.id,
        supplierId: d.supplierId,
        billRef: d.billNumber,
        billDate: d.billDate,
      }));
    return [...posted, ...otherDrafts];
  }, [draft.id, drafts, ledgerStore]);

  const updateDraft = useCallback(
    (updater: (prev: PurchaseDraftRecord) => PurchaseDraftRecord) => {
      setDraft((prev) => updater(prev));
      setIsDirty(true);
    },
    [],
  );

  const handleSelectSupplier = useCallback(
    (sup: SupplierRecord) => {
      updateDraft((prev) => ({
        ...prev,
        supplierId: sup.id,
        supplierName: sup.businessName,
      }));
      setErrors((prev) => ({
        ...prev,
        supplierId: undefined,
        duplicateBill: undefined,
      }));
    },
    [updateDraft],
  );

  const handleCreateSupplierInline = useCallback(
    async (input: CreateSupplierInput) => {
      const created = await supRepo.createSupplier(input);
      setSuppliers((prev) => [created, ...prev]);
      onSupplierCreated?.();
      showFeedback("success", `Added supplier "${created.businessName}".`);
      return created;
    },
    [onSupplierCreated, showFeedback, supRepo],
  );

  const addSingleCatalogProduct = useCallback(
    (product: PurchaseCatalogItem) => {
      const existingSameSku = draft.items.find(
        (i) => i.productSku.toUpperCase() === product.sku.toUpperCase(),
      );
      if (existingSameSku) {
        // Offer to increase quantity instead of silently duplicating or merging different rates.
        setDuplicateLinePrompt({ product, existingLine: existingSameSku });
        return;
      }

      const defaultRate = isOwner
        ? paiseToInputString(product.lastPurchaseRatePaise)
        : "";
      const newLine: PurchaseLineItem = {
        id: createLineId(),
        productSku: product.sku,
        productName: product.name,
        photoIndex: typeof product.photo === "number" ? product.photo : null,
        isPreviewCreatedProduct: product.isPreviewCreated,
        category: product.category,
        quantityInput: "1",
        unitRateInput: defaultRate,
        zeroCostConfirmed: false,
      };
      updateDraft((prev) => ({ ...prev, items: [...prev.items, newLine] }));
      setErrors((prev) => ({ ...prev, items: undefined }));
    },
    [draft.items, isOwner, updateDraft],
  );

  const seededSku = useRef(false);
  useEffect(() => {
    if (!initialSku || initialDraftId || !isOwner || seededSku.current) return;
    const item = catalog.find((p) => p.sku === initialSku);
    if (item) {
      seededSku.current = true;
      addSingleCatalogProduct(item);
    }
  }, [catalog, initialSku, initialDraftId, isOwner, addSingleCatalogProduct]);

  const handleAddProducts = useCallback(
    (picked: PurchaseCatalogItem[]) => {
      if (picked.length === 1) {
        addSingleCatalogProduct(picked[0]!);
        return;
      }
      const added: PurchaseLineItem[] = [];
      let skippedExisting = 0;
      for (const product of picked) {
        if (
          draft.items.some(
            (i) => i.productSku.toUpperCase() === product.sku.toUpperCase(),
          )
        ) {
          skippedExisting += 1;
          continue;
        }
        added.push({
          id: createLineId(),
          productSku: product.sku,
          productName: product.name,
          photoIndex: typeof product.photo === "number" ? product.photo : null,
          isPreviewCreatedProduct: product.isPreviewCreated,
          category: product.category,
          quantityInput: "1",
          unitRateInput: isOwner
            ? paiseToInputString(product.lastPurchaseRatePaise)
            : "",
          zeroCostConfirmed: false,
        });
      }
      if (added.length > 0) {
        updateDraft((prev) => ({ ...prev, items: [...prev.items, ...added] }));
        setErrors((prev) => ({ ...prev, items: undefined }));
      }
      if (skippedExisting > 0) {
        showFeedback(
          "success",
          `Added ${added.length} new product${added.length === 1 ? "" : "s"}. ${skippedExisting} already in bill.`,
        );
      }
    },
    [addSingleCatalogProduct, draft.items, isOwner, showFeedback, updateDraft],
  );

  const handleSaveDraft = useCallback(
    async (statusOverride?: PurchaseDraftRecord["status"]) => {
      if (submitLockRef.current) return null;
      submitLockRef.current = true;
      setSaving(true);
      try {
        const saved = await dRepo.saveDraft({
          ...draft,
          status: statusOverride ?? draft.status,
          supplierName: selectedSupplier?.businessName ?? draft.supplierName,
        });
        setDraft(saved);
        setIsDirty(false);
        const list = await dRepo.listDrafts();
        setDrafts(list);
        showFeedback(
          "success",
          statusOverride === "ready_for_receipt"
            ? "Saved as review-ready draft on this device. Stock and accounts were not updated."
            : "Purchase draft saved on this device.",
        );
        return saved;
      } catch (err) {
        showFeedback(
          "error",
          err instanceof Error ? err.message : "Unable to save draft.",
        );
        return null;
      } finally {
        setSaving(false);
        submitLockRef.current = false;
      }
    },
    [dRepo, draft, selectedSupplier, showFeedback],
  );

  const handleReviewPurchase = () => {
    const nextErrors = validatePurchaseForReview(draft, existingBillKeys, {
      excludeDraftId: draft.id,
    });
    setErrors(nextErrors);
    if (hasPurchaseValidationErrors(nextErrors)) {
      const firstId = nextErrors.supplierId
        ? "section-supplier"
        : nextErrors.billNumber ||
            nextErrors.billDate ||
            nextErrors.duplicateBill
          ? "section-bill"
          : nextErrors.items || Object.keys(nextErrors.lineErrors).length > 0
            ? "section-products"
            : "section-transport";
      document
        .getElementById(firstId)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      showFeedback("error", "Please fix the highlighted fields before review.");
      return;
    }
    setMode("review");
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const handleSaveForReceipt = async () => {
    const saved = await handleSaveDraft("ready_for_receipt");
    if (saved) {
      setMode("edit");
    }
  };

  const handleConfirmPurchase = async () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setSaving(true);
    try {
      const posted = ledgerStore.confirmPurchase({
        draft,
        supplierName: selectedSupplier?.businessName ?? draft.supplierName,
        operationId: `op-po-${draft.id}`,
        actor: "Owner",
      });
      await dRepo.deleteDraft(draft.id);
      setIsDirty(false);
      showFeedback(
        "success",
        `Confirmed purchase ${posted.internalRef}. Payable added; stock unchanged until Goods Receipt.`,
      );
      onPurchaseConfirmed?.(posted.id);
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Unable to confirm purchase.",
      );
      setMode("edit");
    } finally {
      setSaving(false);
      submitLockRef.current = false;
    }
  };

  const handleBackRequest = () => {
    if (mode === "review") {
      setMode("edit");
      return;
    }
    if (isDirty && hasMeaningfulPurchaseDraftContent(draft)) {
      setDiscardDialogOpen(true);
      return;
    }
    onBack();
  };

  const handleResumeDraft = (target: PurchaseDraftRecord) => {
    setDraft(target);
    setIsDirty(false);
    setErrors({ lineErrors: {} });
    setMode("edit");
    showFeedback("success", `Resumed draft ${target.internalRef}.`);
  };

  const handleDeleteDraft = async (id: string) => {
    await dRepo.deleteDraft(id);
    const list = await dRepo.listDrafts();
    setDrafts(list);
    if (draft.id === id) {
      setDraft(createEmptyPurchaseDraft());
      setIsDirty(false);
    }
    showFeedback("success", "Draft discarded.");
  };

  if (!isOwner) {
    return (
      <div
        data-testid="purchase-restricted"
        className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3 px-4 py-12 text-center"
      >
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle text-fg-muted">
          <Lock size={22} strokeWidth={1.9} />
        </span>
        <h1 className="text-[18px] font-bold text-fg-primary">
          Purchase entry is restricted
        </h1>
        <p className="max-w-sm text-[13px] text-fg-secondary">
          Creating purchase bills and viewing purchase costs are restricted to
          the Owner account.
        </p>
        <Button type="button" variant="outline" onClick={onBack}>
          Back to Suppliers
        </Button>
      </div>
    );
  }

  if (mode === "review") {
    return (
      <PurchaseReviewView
        draft={draft}
        supplier={selectedSupplier}
        summary={summary}
        amountsHidden={amountsHidden}
        saving={saving}
        onEdit={() => setMode("edit")}
        onSaveForReceipt={() => void handleSaveForReceipt()}
        onConfirmPurchase={() => void handleConfirmPurchase()}
      />
    );
  }

  const supplierSummary = selectedSupplier
    ? financialSummaries[selectedSupplier.id]
    : undefined;

  return (
    <div
      data-testid="new-purchase-page"
      className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 pb-28 md:px-6 md:py-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label="Back"
            data-testid="purchase-back-button"
            onClick={handleBackRequest}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[20px] font-bold leading-6 text-fg-primary sm:text-[22px]">
              New Purchase
            </h1>
            <p className="truncate text-[11px] text-fg-muted">
              {draft.internalRef}
              {draft.status === "ready_for_receipt"
                ? " · Ready for Receipt"
                : ""}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {drafts.length > 0 && (
            <Button
              type="button"
              variant="outline"
              data-testid="open-drafts-button"
              onClick={() => setDraftsSheetOpen(true)}
              className="min-h-touch px-3"
            >
              Drafts ({drafts.length})
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Save />}
            data-testid="save-draft-button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="min-h-touch px-3"
          >
            <span className="hidden sm:inline">Save Draft</span>
          </Button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          data-testid="purchase-feedback-toast"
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
            <span className="break-words">{feedback.message}</span>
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

      {/* Main Responsive Grid: Single column mobile, 2-col sticky summary desktop */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="flex flex-col gap-4">
          {/* 1. Supplier & Bill Details */}
          <section
            id="section-supplier"
            className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-4"
          >
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Supplier &amp; Bill Details
            </h2>

            {/* Supplier Selector Trigger */}
            <div className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-fg-primary">
                Supplier <span className="text-error-text">*</span>
              </span>
              <button
                type="button"
                data-testid="open-supplier-selector"
                onClick={() => setSupplierSheetOpen(true)}
                className={[
                  "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 rounded-lg border bg-surface px-3 py-2 text-left transition-colors hover:bg-surface-subtle",
                  errors.supplierId
                    ? "border-error-border"
                    : "border-edge-default",
                ].join(" ")}
              >
                <div className="min-w-0">
                  {selectedSupplier ? (
                    <>
                      <p className="truncate text-[14px] font-semibold text-fg-primary">
                        {selectedSupplier.businessName}
                      </p>
                      <p className="truncate text-[12px] text-fg-secondary">
                        {selectedSupplier.location} ·{" "}
                        {selectedSupplier.primaryPhone}
                        {supplierSummary &&
                        supplierSummary.status === "outstanding"
                          ? ` · Due ${formatSupplierAmount(supplierSummary.outstandingPaise, amountsHidden)}`
                          : ""}
                      </p>
                    </>
                  ) : (
                    <span className="text-[14px] text-fg-muted">
                      Select supplier
                    </span>
                  )}
                </div>
                <ChevronRight
                  size={18}
                  className="shrink-0 text-fg-muted"
                  aria-hidden="true"
                />
              </button>
              {errors.supplierId && (
                <p
                  role="alert"
                  className="text-[12px] font-medium text-error-text"
                >
                  {errors.supplierId}
                </p>
              )}
            </div>

            <div
              id="section-bill"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold text-fg-primary">
                  Supplier Bill Number{" "}
                  <span className="text-error-text">*</span>
                </span>
                <input
                  type="text"
                  data-testid="purchase-bill-number-input"
                  placeholder="e.g. INV-101"
                  value={draft.billNumber}
                  onChange={(e) => {
                    updateDraft((prev) => ({
                      ...prev,
                      billNumber: e.target.value,
                    }));
                    setErrors((prev) => ({
                      ...prev,
                      billNumber: undefined,
                      duplicateBill: undefined,
                    }));
                  }}
                  className={[
                    "ds-focus-ring min-h-touch w-full rounded-lg border bg-surface px-3 text-[15px] text-fg-primary",
                    errors.billNumber || errors.duplicateBill
                      ? "border-error-border"
                      : "border-edge-default",
                  ].join(" ")}
                />
                {errors.billNumber && (
                  <p
                    role="alert"
                    className="text-[12px] font-medium text-error-text"
                  >
                    {errors.billNumber}
                  </p>
                )}
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold text-fg-primary">
                  Bill Date <span className="text-error-text">*</span>
                </span>
                <input
                  type="date"
                  data-testid="purchase-bill-date-input"
                  value={draft.billDate}
                  onChange={(e) => {
                    updateDraft((prev) => ({
                      ...prev,
                      billDate: e.target.value,
                    }));
                    setErrors((prev) => ({
                      ...prev,
                      billDate: undefined,
                      duplicateBill: undefined,
                    }));
                  }}
                  className={[
                    "ds-focus-ring min-h-touch w-full rounded-lg border bg-surface px-3 text-[15px] text-fg-primary",
                    errors.billDate || errors.duplicateBill
                      ? "border-error-border"
                      : "border-edge-default",
                  ].join(" ")}
                />
                {errors.billDate && (
                  <p
                    role="alert"
                    className="text-[12px] font-medium text-error-text"
                  >
                    {errors.billDate}
                  </p>
                )}
              </label>
            </div>

            {errors.duplicateBill && (
              <p
                role="alert"
                data-testid="duplicate-bill-error"
                className="inline-flex items-center gap-1.5 rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
              >
                <AlertCircle size={15} strokeWidth={2} className="shrink-0" />
                <span>{errors.duplicateBill}</span>
              </p>
            )}
          </section>

          {/* 2. Purchased Products */}
          <section
            id="section-products"
            className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  Purchased Products ({summary.lineCount})
                </h2>
                {summary.lineCount > 0 && (
                  <p className="text-[12px] text-fg-secondary">
                    {summary.totalPieces} pcs · Subtotal{" "}
                    <strong className="ds-numeric text-fg-primary">
                      {formatSupplierAmount(
                        summary.productSubtotalPaise,
                        amountsHidden,
                      )}
                    </strong>
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="primary"
                leadingIcon={<Plus />}
                data-testid="add-products-button"
                onClick={() => setProductSheetOpen(true)}
                className="min-h-touch"
              >
                Add Products
              </Button>
            </div>

            {errors.items && (
              <p
                role="alert"
                className="text-[12px] font-medium text-error-text"
              >
                {errors.items}
              </p>
            )}

            {draft.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-edge-default bg-surface-subtle/50 px-4 py-8 text-center">
                <p className="text-[14px] font-semibold text-fg-primary">
                  No products added yet
                </p>
                <p className="mt-1 text-[12px] text-fg-secondary">
                  Tap &ldquo;Add Products&rdquo; to select spare parts or create
                  a new item inline.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {draft.items.map((item) => (
                  <PurchaseItemCard
                    key={item.id}
                    item={item}
                    calculated={summary.lines.find((l) => l.lineId === item.id)}
                    error={errors.lineErrors[item.id]}
                    amountsHidden={amountsHidden}
                    onChangeQuantity={(lineId, nextQty) => {
                      updateDraft((prev) => ({
                        ...prev,
                        items: prev.items.map((it) =>
                          it.id === lineId
                            ? { ...it, quantityInput: nextQty }
                            : it,
                        ),
                      }));
                      setErrors((prev) => ({
                        ...prev,
                        lineErrors: {
                          ...prev.lineErrors,
                          [lineId]: {
                            ...prev.lineErrors[lineId],
                            quantity: undefined,
                          },
                        },
                      }));
                    }}
                    onChangeRate={(lineId, nextRate) => {
                      updateDraft((prev) => ({
                        ...prev,
                        items: prev.items.map((it) =>
                          it.id === lineId
                            ? {
                                ...it,
                                unitRateInput: nextRate,
                                zeroCostConfirmed: false,
                              }
                            : it,
                        ),
                      }));
                      setErrors((prev) => ({
                        ...prev,
                        lineErrors: {
                          ...prev.lineErrors,
                          [lineId]: {
                            ...prev.lineErrors[lineId],
                            unitRate: undefined,
                            zeroCost: undefined,
                          },
                        },
                      }));
                    }}
                    onToggleZeroCostConfirmed={(lineId, confirmed) => {
                      updateDraft((prev) => ({
                        ...prev,
                        items: prev.items.map((it) =>
                          it.id === lineId
                            ? { ...it, zeroCostConfirmed: confirmed }
                            : it,
                        ),
                      }));
                      setErrors((prev) => ({
                        ...prev,
                        lineErrors: {
                          ...prev.lineErrors,
                          [lineId]: {
                            ...prev.lineErrors[lineId],
                            zeroCost: undefined,
                          },
                        },
                      }));
                    }}
                    onRemove={(lineId) => {
                      updateDraft((prev) => ({
                        ...prev,
                        items: prev.items.filter((it) => it.id !== lineId),
                      }));
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          {/* 3. Transportation Charges */}
          <section
            id="section-transport"
            className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                <Truck size={14} strokeWidth={2} aria-hidden="true" />
                <span>Transportation Charges</span>
              </h2>
              <span className="text-[11px] text-fg-muted">Optional</span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                [
                  {
                    value: "none",
                    label: "No Transportation Charge",
                    hint: "Supplier payable = Subtotal",
                  },
                  {
                    value: "supplier",
                    label: "Payable to Supplier",
                    hint: "Added to supplier bill due",
                  },
                  {
                    value: "external_carrier",
                    label: "Payable to External Carrier",
                    hint: "Separate carrier obligation",
                  },
                ] as Array<{
                  value: FreightPayeeType;
                  label: string;
                  hint: string;
                }>
              ).map((opt) => {
                const active = draft.transportation.payeeType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    data-testid={`freight-payee-${opt.value}`}
                    onClick={() => {
                      updateDraft((prev) => ({
                        ...prev,
                        transportation: {
                          ...prev.transportation,
                          payeeType: opt.value,
                        },
                      }));
                      setErrors((prev) => ({
                        ...prev,
                        transportationAmount: undefined,
                        carrierName: undefined,
                        carrierPhone: undefined,
                      }));
                    }}
                    className={[
                      "ds-focus-ring flex min-h-touch flex-col items-start gap-0.5 rounded-xl border p-3 text-left transition-colors",
                      active
                        ? "border-brand-primary bg-brand-primary-soft/60"
                        : "border-edge-default bg-surface hover:bg-surface-subtle",
                    ].join(" ")}
                  >
                    <span className="text-[13px] font-semibold text-fg-primary">
                      {opt.label}
                    </span>
                    <span className="text-[11px] text-fg-secondary">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {draft.transportation.payeeType !== "none" && (
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-semibold text-fg-primary">
                    Transportation Amount (₹){" "}
                    <span className="text-error-text">*</span>
                  </span>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 text-[14px] font-semibold text-fg-muted"
                    >
                      ₹
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.00"
                      data-testid="freight-amount-input"
                      value={draft.transportation.amountInput}
                      onChange={(e) => {
                        updateDraft((prev) => ({
                          ...prev,
                          transportation: {
                            ...prev.transportation,
                            amountInput: e.target.value,
                          },
                        }));
                        setErrors((prev) => ({
                          ...prev,
                          transportationAmount: undefined,
                        }));
                      }}
                      className={[
                        "ds-focus-ring ds-numeric min-h-touch w-full rounded-lg border bg-surface pl-7 pr-3 text-[15px] font-semibold text-fg-primary",
                        errors.transportationAmount
                          ? "border-error-border"
                          : "border-edge-default",
                      ].join(" ")}
                    />
                  </div>
                  {errors.transportationAmount && (
                    <p
                      role="alert"
                      className="text-[12px] font-medium text-error-text"
                    >
                      {errors.transportationAmount}
                    </p>
                  )}
                </label>

                {draft.transportation.payeeType === "external_carrier" && (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="text-[13px] font-semibold text-fg-primary">
                        Carrier / Driver Name{" "}
                        <span className="text-error-text">*</span>
                      </span>
                      <input
                        type="text"
                        placeholder="e.g. Demo Auto Driver"
                        data-testid="carrier-name-input"
                        value={draft.transportation.carrierName}
                        onChange={(e) => {
                          updateDraft((prev) => ({
                            ...prev,
                            transportation: {
                              ...prev.transportation,
                              carrierName: e.target.value,
                            },
                          }));
                          setErrors((prev) => ({
                            ...prev,
                            carrierName: undefined,
                          }));
                        }}
                        className={[
                          "ds-focus-ring min-h-touch w-full rounded-lg border bg-surface px-3 text-[15px] text-fg-primary",
                          errors.carrierName
                            ? "border-error-border"
                            : "border-edge-default",
                        ].join(" ")}
                      />
                      {errors.carrierName && (
                        <p
                          role="alert"
                          className="text-[12px] font-medium text-error-text"
                        >
                          {errors.carrierName}
                        </p>
                      )}
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[13px] font-semibold text-fg-primary">
                        Carrier Phone (optional)
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        placeholder="e.g. 90000 12345"
                        value={draft.transportation.carrierPhone}
                        onChange={(e) => {
                          updateDraft((prev) => ({
                            ...prev,
                            transportation: {
                              ...prev.transportation,
                              carrierPhone: e.target.value,
                            },
                          }));
                          setErrors((prev) => ({
                            ...prev,
                            carrierPhone: undefined,
                          }));
                        }}
                        className="ds-focus-ring min-h-touch w-full rounded-lg border border-edge-default bg-surface px-3 text-[15px] text-fg-primary"
                      />
                      {errors.carrierPhone && (
                        <p
                          role="alert"
                          className="text-[12px] font-medium text-error-text"
                        >
                          {errors.carrierPhone}
                        </p>
                      )}
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[13px] font-semibold text-fg-primary">
                        Transport Notes (optional)
                      </span>
                      <input
                        type="text"
                        placeholder="e.g. Paid at bus stand"
                        value={draft.transportation.notes}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            transportation: {
                              ...prev.transportation,
                              notes: e.target.value,
                            },
                          }))
                        }
                        className="ds-focus-ring min-h-touch w-full rounded-lg border border-edge-default bg-surface px-3 text-[15px] text-fg-primary"
                      />
                    </label>
                  </>
                )}

                <div className="sm:col-span-2">
                  <StatusBadge
                    variant={
                      draft.transportation.payeeType === "external_carrier"
                        ? "info"
                        : "warning"
                    }
                  >
                    {draft.transportation.payeeType === "external_carrier"
                      ? "External carrier charge is excluded from supplier dues."
                      : "Transportation charge will be added to supplier payable."}
                  </StatusBadge>
                </div>
              </div>
            )}
          </section>

          {/* Expandable Proportional Landed Cost Breakdown */}
          <CostBreakdownSection
            summary={summary}
            amountsHidden={amountsHidden}
          />

          {/* Mobile Summary Card (desktop shows sticky right-side column) */}
          <div className="lg:hidden">
            <PurchaseSummaryCard
              summary={summary}
              amountsHidden={amountsHidden}
              carrierName={draft.transportation.carrierName}
            />
          </div>

          {/* 5. Notes */}
          <section className="flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-4">
            <label
              htmlFor="purchase-notes"
              className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted"
            >
              Notes (Optional)
            </label>
            <textarea
              id="purchase-notes"
              rows={2}
              placeholder="Carton details, delivery remarks, or reference notes..."
              value={draft.notes}
              onChange={(e) =>
                updateDraft((prev) => ({ ...prev, notes: e.target.value }))
              }
              className="ds-focus-ring w-full rounded-lg border border-edge-default bg-surface px-3 py-2 text-[14px] text-fg-primary"
            />
          </section>
        </div>

        {/* Desktop Sticky Summary Column */}
        <div className="hidden lg:sticky lg:top-[76px] lg:block">
          <PurchaseSummaryCard
            summary={summary}
            amountsHidden={amountsHidden}
            carrierName={draft.transportation.carrierName}
          />
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-[calc(69px+env(safe-area-inset-bottom))] lg:bottom-0 z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-fg-muted">
              Total Purchase
            </p>
            <p
              data-testid="sticky-purchase-total"
              className="ds-numeric text-[18px] font-bold text-fg-brand"
            >
              {formatSupplierAmount(
                summary.totalAcquisitionCostPaise,
                amountsHidden,
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            data-testid="review-purchase-button"
            onClick={handleReviewPurchase}
            className="min-h-touch shrink-0 px-5"
          >
            Review Purchase
          </Button>
        </div>
      </div>

      {/* Sheets & Dialogs */}
      <SupplierSelectorSheet
        open={supplierSheetOpen}
        suppliers={suppliers}
        financialSummaries={financialSummaries}
        selectedSupplierId={draft.supplierId}
        amountsHidden={amountsHidden}
        onSelect={handleSelectSupplier}
        onCreateSupplier={handleCreateSupplierInline}
        onClose={() => setSupplierSheetOpen(false)}
      />

      <ProductPickerSheet
        open={productSheetOpen}
        catalog={catalog}
        alreadyAddedSkus={alreadyAddedSkus}
        showPurchaseRates={isOwner}
        amountsHidden={amountsHidden}
        onAddProducts={handleAddProducts}
        onPreviewProductCreated={(p) => setExtraCatalog((prev) => [p, ...prev])}
        onClose={() => setProductSheetOpen(false)}
      />

      <PurchaseDraftsSheet
        open={draftsSheetOpen}
        drafts={drafts}
        amountsHidden={amountsHidden}
        onResumeDraft={handleResumeDraft}
        onDeleteDraft={(id) => void handleDeleteDraft(id)}
        onStartNew={() => {
          setDraft(createEmptyPurchaseDraft());
          setIsDirty(false);
          setErrors({ lineErrors: {} });
        }}
        onClose={() => setDraftsSheetOpen(false)}
      />

      {/* Duplicate product re-selection prompt */}
      {duplicateLinePrompt &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setDuplicateLinePrompt(null)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-lg"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Product already in bill
              </h3>
              <p className="mt-1.5 text-[13px] text-fg-secondary">
                <strong>{duplicateLinePrompt.product.name}</strong> is already
                listed (Qty {duplicateLinePrompt.existingLine.quantityInput}).
                Increase its quantity by 1 or add as a separate line for a
                different purchase rate?
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  type="button"
                  variant="primary"
                  className="min-h-touch w-full"
                  onClick={() => {
                    const target = duplicateLinePrompt.existingLine;
                    const nextQty =
                      (Number.parseInt(target.quantityInput, 10) || 0) + 1;
                    updateDraft((prev) => ({
                      ...prev,
                      items: prev.items.map((it) =>
                        it.id === target.id
                          ? { ...it, quantityInput: String(nextQty) }
                          : it,
                      ),
                    }));
                    setDuplicateLinePrompt(null);
                  }}
                >
                  Increase Quantity (+1)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch w-full"
                  onClick={() => {
                    const p = duplicateLinePrompt.product;
                    updateDraft((prev) => ({
                      ...prev,
                      items: [
                        ...prev.items,
                        {
                          id: createLineId(),
                          productSku: p.sku,
                          productName: p.name,
                          photoIndex:
                            typeof p.photo === "number" ? p.photo : null,
                          category: p.category,
                          quantityInput: "1",
                          unitRateInput: "",
                          zeroCostConfirmed: false,
                        },
                      ],
                    }));
                    setDuplicateLinePrompt(null);
                  }}
                >
                  Add as Separate Line (Different Rate)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch w-full"
                  onClick={() => setDuplicateLinePrompt(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Unsaved Changes Protection Dialog */}
      {discardDialogOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setDiscardDialogOpen(false)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              data-testid="purchase-discard-dialog"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-lg"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Discard unsaved purchase?
              </h3>
              <p className="mt-1.5 text-[13px] text-fg-secondary">
                Save it as a draft to continue later, or discard your unsaved
                changes.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  type="button"
                  variant="primary"
                  className="min-h-touch w-full"
                  onClick={async () => {
                    const saved = await handleSaveDraft();
                    if (saved) {
                      setDiscardDialogOpen(false);
                      onBack();
                    }
                  }}
                >
                  Save Draft &amp; Leave
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch w-full"
                  onClick={() => setDiscardDialogOpen(false)}
                >
                  Continue Editing
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch w-full text-error-text hover:bg-error-soft"
                  onClick={() => {
                    setDiscardDialogOpen(false);
                    onBack();
                  }}
                >
                  Discard Changes
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
