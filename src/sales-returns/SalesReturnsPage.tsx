import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../design-system";
import { sampleInventoryProducts } from "../inventory/inventoryData";
import { InvoiceSelectorStep } from "./components/InvoiceSelectorStep";
import { ResolutionStep } from "./components/ResolutionStep";
import { ReturnItemsStep } from "./components/ReturnItemsStep";
import { ReturnReceiptView } from "./components/ReturnReceiptView";
import { ReturnReviewStep } from "./components/ReturnReviewStep";
import { ReturnsDashboard } from "./components/ReturnsDashboard";
import {
  applyInvoiceReturnOverlays,
  confirmReturnAtomically,
  loadSalesReturnsStore,
  toDashboardReturnRecords,
  type CompletedSalesReturn,
  type ExchangeItemSelection,
  type SalesReturnsPostingStore,
} from "./resolutionService";
import {
  clearReturnDraft,
  createDraftForInvoice,
  createEmptyReturnDraft,
  hasDraftChanges,
  isInvoiceEligibleForReturn,
  loadReturnDraft,
  saveReturnDraft,
} from "./returnLogic";
import { SAMPLE_RETURNABLE_INVOICES, SAMPLE_SALES_RETURNS } from "./sampleData";
import type {
  ReturnableInvoice,
  ReturnDraft,
  ReturnResolutionOption,
  SalesReturnsAdapters,
  UserRole,
} from "./types";

export interface SalesReturnsPageProps extends SalesReturnsAdapters {
  catalogProducts?: typeof sampleInventoryProducts;
  role?: UserRole;
  onBack?: () => void;
}

type ReturnStep =
  | "dashboard"
  | "select_invoice"
  | "items"
  | "review"
  | "resolution"
  | "success";

const STEP_TITLES: Record<ReturnStep, string> = {
  dashboard: "Sales Returns",
  select_invoice: "Select Invoice",
  items: "Inspect & Return",
  review: "Review Return",
  resolution: "Refund / Exchange",
  success: "Return Confirmed",
};

export function SalesReturnsPage({
  catalogProducts = sampleInventoryProducts,
  role = "owner",
  invoices = SAMPLE_RETURNABLE_INVOICES,
  existingReturns = SAMPLE_SALES_RETURNS,
  preselectedInvoiceId,
  onContinueToResolution,
  onBack,
}: SalesReturnsPageProps) {
  const [postingStore, setPostingStore] = useState<SalesReturnsPostingStore>(
    () => loadSalesReturnsStore(),
  );

  const effectiveInvoices = useMemo(
    () => applyInvoiceReturnOverlays(invoices, postingStore),
    [invoices, postingStore],
  );

  const allReturnRecords = useMemo(
    () => [...toDashboardReturnRecords(postingStore), ...existingReturns],
    [existingReturns, postingStore],
  );

  const [step, setStep] = useState<ReturnStep>(() => {
    if (preselectedInvoiceId) {
      const target = effectiveInvoices.find(
        (i) => i.id === preselectedInvoiceId,
      );
      if (target && isInvoiceEligibleForReturn(target)) return "items";
    }
    return "dashboard";
  });

  const [savedDraft, setSavedDraft] = useState<ReturnDraft | null>(() =>
    loadReturnDraft(),
  );

  const [draft, setDraft] = useState<ReturnDraft>(() => {
    if (preselectedInvoiceId) {
      const target = effectiveInvoices.find(
        (i) => i.id === preselectedInvoiceId,
      );
      if (target && isInvoiceEligibleForReturn(target)) {
        return createDraftForInvoice(target);
      }
    }
    return createEmptyReturnDraft();
  });

  const [completedRecord, setCompletedRecord] =
    useState<CompletedSalesReturn | null>(null);
  const [deduplicated, setDeduplicated] = useState(false);
  const [confirmErrors, setConfirmErrors] = useState<string[]>([]);
  const [isConfirming, setIsConfirming] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const confirmLockRef = useRef(false);

  const activeInvoice = useMemo(
    () =>
      draft.invoiceId
        ? effectiveInvoices.find((i) => i.id === draft.invoiceId)
        : undefined,
    [draft.invoiceId, effectiveInvoices],
  );

  useEffect(() => {
    if (draft.invoiceId && hasDraftChanges(draft) && step !== "success") {
      saveReturnDraft(draft);
      setSavedDraft(draft);
    }
  }, [draft, step]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2400);
  };

  const handleSelectInvoice = (inv: ReturnableInvoice) => {
    setDraft(createDraftForInvoice(inv));
    setConfirmErrors([]);
    setStep("items");
  };

  const handleResumeDraft = () => {
    if (!savedDraft || !savedDraft.invoiceId) return;
    const inv = effectiveInvoices.find((i) => i.id === savedDraft.invoiceId);
    if (!inv || !isInvoiceEligibleForReturn(inv)) {
      clearReturnDraft();
      setSavedDraft(null);
      notify("Saved draft invoice is no longer eligible for return.");
      return;
    }
    setDraft(savedDraft);
    setConfirmErrors([]);
    setStep("items");
  };

  const handleDiscardDraftConfirmed = () => {
    clearReturnDraft();
    setSavedDraft(null);
    setDraft(createEmptyReturnDraft());
    setConfirmErrors([]);
    setDiscardDialogOpen(false);
    setStep("dashboard");
  };

  const handleSaveDraftExplicit = () => {
    if (draft.invoiceId) {
      saveReturnDraft(draft);
      setSavedDraft(draft);
      notify("Return draft saved on this device.");
    }
  };

  const handleConfirmResolution = (payload: {
    resolution: ReturnResolutionOption;
    exchangeItems: ExchangeItemSelection[];
    upiRefundRef: string;
    upiRefundConfirmed: boolean;
  }) => {
    if (!activeInvoice || confirmLockRef.current) return;
    confirmLockRef.current = true;
    setIsConfirming(true);
    setConfirmErrors([]);

    const result = confirmReturnAtomically({
      store: postingStore,
      invoice: activeInvoice,
      draft,
      resolution: payload.resolution,
      exchangeItems: payload.exchangeItems,
      catalogProducts,
      upiRefundRef: payload.upiRefundRef,
      upiRefundConfirmed: payload.upiRefundConfirmed,
      role,
      actorName: role === "owner" ? "Owner" : "Staff",
      operationId: `op-${draft.id}`,
    });

    if (!result.ok) {
      setConfirmErrors(result.errors);
      setIsConfirming(false);
      confirmLockRef.current = false;
      return;
    }

    setPostingStore(result.store);
    setCompletedRecord(result.record);
    setDeduplicated(result.deduplicated);
    clearReturnDraft();
    setSavedDraft(null);
    setDraft(createEmptyReturnDraft());
    setStep("success");
    setIsConfirming(false);
    confirmLockRef.current = false;
  };

  const handleBack = () => {
    if (step === "success") {
      setCompletedRecord(null);
      setStep("dashboard");
      return;
    }
    if (step === "resolution") {
      setConfirmErrors([]);
      setStep("review");
      return;
    }
    if (step === "review") {
      setStep("items");
      return;
    }
    if (step === "items") {
      if (hasDraftChanges(draft)) {
        setDiscardDialogOpen(true);
        return;
      }
      setStep("select_invoice");
      return;
    }
    if (step === "select_invoice") {
      setStep("dashboard");
      return;
    }
    onBack?.();
  };

  return (
    <div
      data-testid="sales-returns-page"
      className="mx-auto flex w-full max-w-5xl flex-col gap-3 py-3 pb-24"
    >
      {/* Compact Header */}
      <header className="no-print flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {(step !== "dashboard" || onBack) && (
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
            <div className="flex items-center gap-2">
              <h1 className="min-w-0 break-words text-[20px] font-bold leading-6 text-fg-primary">
                {STEP_TITLES[step]}
              </h1>
              <StatusBadge variant="warning">DEMO</StatusBadge>
            </div>
            <p className="text-[11px] text-fg-secondary">
              {step === "dashboard"
                ? `${allReturnRecords.length} records · immutable history`
                : step === "select_invoice"
                  ? "Choose an eligible posted invoice"
                  : activeInvoice
                    ? `${activeInvoice.invoiceNumber} · ${activeInvoice.customerName}`
                    : completedRecord
                      ? `${completedRecord.returnRef} · ${completedRecord.invoiceNumber}`
                      : ""}
            </p>
          </div>
        </div>

        {step === "dashboard" && (
          <Button
            type="button"
            variant="primary"
            leadingIcon={<Plus />}
            onClick={() => setStep("select_invoice")}
            className="max-sm:!hidden min-h-touch"
          >
            New Return
          </Button>
        )}
      </header>

      {toast && (
        <p
          role="status"
          className="no-print rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] font-medium text-info-text"
        >
          {toast}
        </p>
      )}

      {step === "dashboard" && (
        <ReturnsDashboard
          records={allReturnRecords}
          savedDraft={savedDraft}
          onNewReturn={() => setStep("select_invoice")}
          onResumeDraft={handleResumeDraft}
          onDiscardDraft={() => {
            clearReturnDraft();
            setSavedDraft(null);
          }}
        />
      )}

      {step === "select_invoice" && (
        <InvoiceSelectorStep
          invoices={effectiveInvoices}
          onSelectInvoice={handleSelectInvoice}
        />
      )}

      {step === "items" && activeInvoice && (
        <ReturnItemsStep
          invoice={activeInvoice}
          draft={draft}
          onChangeDraft={setDraft}
          onSaveDraft={handleSaveDraftExplicit}
          onReview={() => setStep("review")}
        />
      )}

      {step === "review" && activeInvoice && (
        <ReturnReviewStep
          invoice={activeInvoice}
          draft={draft}
          onSelectResolution={(option) =>
            setDraft((prev) => ({
              ...prev,
              preferredResolution: option,
              updatedAt: new Date().toISOString(),
            }))
          }
          onBackToEdit={() => setStep("items")}
          onSaveDraft={handleSaveDraftExplicit}
          onContinueToResolution={(total) => {
            onContinueToResolution?.(draft, total);
            setConfirmErrors([]);
            setStep("resolution");
          }}
        />
      )}

      {step === "resolution" && activeInvoice && (
        <ResolutionStep
          catalogProducts={catalogProducts}
          invoice={activeInvoice}
          draft={draft}
          role={role}
          actorName={role === "owner" ? "Owner" : "Staff"}
          confirmErrors={confirmErrors}
          isConfirming={isConfirming}
          onBack={() => {
            setConfirmErrors([]);
            setStep("review");
          }}
          onConfirm={handleConfirmResolution}
        />
      )}

      {step === "success" && completedRecord && (
        <ReturnReceiptView
          record={completedRecord}
          deduplicated={deduplicated}
          onNewReturn={() => {
            setCompletedRecord(null);
            setStep("select_invoice");
          }}
          onDone={() => {
            setCompletedRecord(null);
            setStep("dashboard");
          }}
        />
      )}

      {/* Discard Confirmation Dialog */}
      {discardDialogOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setDiscardDialogOpen(false)}
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-lg"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Leave return inspection?
              </h3>
              <p className="mt-1.5 text-[13px] text-fg-secondary">
                Your draft is saved on this device, or you can discard it now.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  type="button"
                  variant="primary"
                  className="min-h-touch w-full"
                  onClick={() => {
                    handleSaveDraftExplicit();
                    setDiscardDialogOpen(false);
                    setStep("dashboard");
                  }}
                >
                  Save Draft &amp; Exit
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch w-full"
                  onClick={handleDiscardDraftConfirmed}
                >
                  Discard Draft
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-touch w-full"
                  onClick={() => setDiscardDialogOpen(false)}
                >
                  Keep Editing
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
