import { StrictMode, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { Eye, EyeOff, RotateCcw, X } from "lucide-react";
import { BrandLogo } from "../brand";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import {
  PRICE_DISPLAY_OPTIONS,
  readPriceDisplayMode,
  writePriceDisplayMode,
  type PriceDisplayMode,
} from "../inventory/priceVisibility";
import type { UserRole } from "../more/menuConfig";
import { EditProductScreen } from "./EditProductScreen";
import type { EditProductFormValues } from "./editProductTypes";
import { createProductDetailsPreviewRepository } from "./productDetailsRepository";
import { ProductDetailsScreen } from "./ProductDetailsScreen";

type PreviewViewState = "normal" | "loading" | "error" | "not_found";

const previewRepo = createProductDetailsPreviewRepository();

function readInitialSku(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("sku")?.trim() || "AP-1001";
  } catch {
    return "AP-1001";
  }
}

function ProductDetailsPreviewApp() {
  const [selectedSku, setSelectedSku] = useState<string>(readInitialSku);
  const [mode, setMode] = useState<"details" | "edit">("details");
  const [role, setRole] = useState<UserRole>("owner");
  const [priceDisplayMode, setPriceDisplayMode] = useState<PriceDisplayMode>(
    () => readPriceDisplayMode(),
  );
  const [hideAmounts, setHideAmounts] = useFinancialPrivacy();
  const [viewState, setViewState] = useState<PreviewViewState>("normal");
  const [simulateSaveError, setSimulateSaveError] = useState(false);
  const [repoVersion, setRepoVersion] = useState(0);
  const [backMessage, setBackMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  const allProducts = useMemo(() => {
    void repoVersion;
    return previewRepo.listProducts();
  }, [repoVersion]);

  const record = useMemo(() => {
    void repoVersion;
    return viewState === "not_found"
      ? null
      : previewRepo.getProductBySku(selectedSku);
  }, [selectedSku, viewState, repoVersion]);

  const historyEntries = useMemo(() => {
    void repoVersion;
    if (!record) return [];
    return previewRepo.getHistoryForSku(record.product.sku);
  }, [record, repoVersion]);

  function handleSelectSku(sku: string) {
    setSelectedSku(sku);
    setMode("details");
    setViewState("normal");
    setBackMessage(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("sku", sku);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore restricted history contexts.
    }
  }

  function handleChangePriceMode(nextMode: PriceDisplayMode) {
    setPriceDisplayMode(nextMode);
    writePriceDisplayMode(nextMode);
  }

  function handleSaveEdit(values: EditProductFormValues) {
    const result = previewRepo.saveProductEdit({
      sku: selectedSku,
      values,
      role,
      simulateFailure: simulateSaveError,
    });
    setRepoVersion((v) => v + 1);
    setMode("details");
    showToast(
      result.sessionOnlyPhotosCount > 0
        ? "Product updated successfully (new photos kept for this session)."
        : "Product updated successfully",
    );
  }

  function handleConfirmArchive(_product: unknown, reason: string) {
    previewRepo.archiveProduct({
      sku: selectedSku,
      role,
      reason,
      simulateFailure: simulateSaveError,
    });
    setRepoVersion((v) => v + 1);
    showToast("Product archived. SKU, images, and history preserved.");
  }

  function handleConfirmRestore(_product: unknown, reason: string) {
    previewRepo.restoreProduct({
      sku: selectedSku,
      role,
      reason,
      simulateFailure: simulateSaveError,
    });
    setRepoVersion((v) => v + 1);
    showToast("Product restored to active inventory.");
  }

  function handleResetDemo() {
    previewRepo.resetOverrides();
    setRepoVersion((v) => v + 1);
    setMode("details");
    setSimulateSaveError(false);
    showToast("Sample product and history data restored.");
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-canvas text-fg-primary">
      {/* Preview Shell Header with approved Option 3 APARTS BrandLogo */}
      <header className="border-b border-edge-subtle bg-surface pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-[60px] w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2 md:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo variant="light" width={118} />
            <span className="hidden rounded-full border border-edge-subtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-fg-secondary sm:inline-flex">
              Sample Preview
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Role toggle strictly for previewing Owner vs Employee permissions */}
            <div
              role="group"
              aria-label="Preview role"
              className="inline-flex rounded-md border border-edge-default bg-surface-subtle p-0.5"
            >
              {(
                [
                  ["owner", "Owner"],
                  ["admin", "Employee"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={role === val}
                  data-testid={`preview-role-${val}`}
                  onClick={() => setRole(val)}
                  className={[
                    "ds-focus-ring inline-flex min-h-[36px] items-center rounded px-2.5 text-[12px] font-semibold transition-colors",
                    role === val
                      ? "bg-brand-primary text-fg-inverse shadow-xs"
                      : "text-fg-secondary hover:text-fg-primary",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-label={hideAmounts ? "Show amounts" : "Hide amounts"}
              data-testid="preview-privacy-toggle"
              onClick={() => setHideAmounts((prev) => !prev)}
              className="ds-focus-ring inline-flex h-[40px] w-[40px] items-center justify-center rounded-md border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary"
            >
              {hideAmounts ? (
                <EyeOff size={18} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Eye size={18} strokeWidth={1.9} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              aria-label="Reset sample edits"
              data-testid="preview-reset-edits"
              onClick={handleResetDemo}
              className="ds-focus-ring inline-flex h-[40px] w-[40px] items-center justify-center rounded-md border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary"
            >
              <RotateCcw size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Preview Controls Bar (product switcher, price mode, state simulator) */}
        <div className="border-t border-edge-subtle bg-surface-subtle/70">
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-2 px-4 py-2 text-[12px] md:px-6">
            <label className="flex w-full min-w-0 items-center gap-1.5 sm:w-auto sm:flex-none">
              <span className="shrink-0 font-semibold text-fg-secondary">
                Product:
              </span>
              <select
                data-testid="preview-product-select"
                value={selectedSku}
                onChange={(e) => handleSelectSku(e.target.value)}
                className="min-h-[36px] w-full min-w-0 flex-1 rounded-md border border-edge-default bg-surface px-2 text-[12px] font-medium text-fg-primary sm:w-[230px]"
              >
                {allProducts.map((item) => (
                  <option key={item.product.sku} value={item.product.sku}>
                    {item.product.sku} — {item.product.name}
                    {item.product.archived ? " (Archived)" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5">
              <span className="shrink-0 font-semibold text-fg-secondary">
                Prices:
              </span>
              <select
                data-testid="preview-price-mode-select"
                value={priceDisplayMode}
                onChange={(e) =>
                  handleChangePriceMode(e.target.value as PriceDisplayMode)
                }
                className="min-h-[36px] rounded-md border border-edge-default bg-surface px-2 text-[12px] font-medium text-fg-primary"
              >
                {PRICE_DISPLAY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5">
              <span className="shrink-0 font-semibold text-fg-secondary">
                State:
              </span>
              <select
                data-testid="preview-state-select"
                value={viewState}
                onChange={(e) =>
                  setViewState(e.target.value as PreviewViewState)
                }
                className="min-h-[36px] rounded-md border border-edge-default bg-surface px-2 text-[12px] font-medium text-fg-primary"
              >
                <option value="normal">Normal</option>
                <option value="loading">Loading</option>
                <option value="error">Error</option>
                <option value="not_found">Not Found</option>
              </select>
            </label>

            <label className="flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-warning-border bg-warning-soft/60 px-2.5 text-[11px] font-semibold text-warning-text">
              <input
                type="checkbox"
                data-testid="preview-simulate-save-error"
                checked={simulateSaveError}
                onChange={(e) => setSimulateSaveError(e.target.checked)}
                className="accent-warning-text"
              />
              <span>Simulate save error</span>
            </label>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-6 md:py-5">
        {backMessage && mode === "details" && (
          <div
            role="status"
            data-testid="preview-back-notice"
            className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] font-medium text-info-text"
          >
            <span>{backMessage}</span>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setBackMessage(null)}
              className="ds-focus-ring inline-flex h-7 w-7 items-center justify-center rounded hover:bg-white/60"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        {mode === "edit" && record ? (
          <EditProductScreen
            record={record}
            role={role}
            allCatalogProducts={allProducts.map((r) => r.product)}
            onSave={handleSaveEdit}
            onCancel={() => setMode("details")}
          />
        ) : (
          <ProductDetailsScreen
            record={record}
            role={role}
            priceDisplayMode={priceDisplayMode}
            hideFinancialAmounts={hideAmounts}
            loading={viewState === "loading"}
            errorMessage={
              viewState === "error"
                ? "Could not load product details from local storage. Please try again."
                : null
            }
            requestedSku={
              viewState === "not_found" ? "AP-UNKNOWN" : selectedSku
            }
            historyEntries={historyEntries}
            historyLoading={viewState === "loading"}
            onRetry={() => setViewState("normal")}
            onBack={() =>
              setBackMessage(
                "In the integrated app, Back returns to /inventory while preserving search, filters, sorting, view mode, and scroll position.",
              )
            }
            actions={{
              onEditProduct: () => setMode("edit"),
              onConfirmArchive: handleConfirmArchive,
              onConfirmRestore: handleConfirmRestore,
            }}
          />
        )}
      </main>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="preview-toast"
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-2 rounded-lg bg-secondary px-4 py-2.5 text-[13px] font-medium text-fg-inverse shadow-md"
        >
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setToastMessage(null)}
            className="ds-focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-white/80 hover:bg-white/10"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ProductDetailsPreviewApp />
  </StrictMode>,
);
