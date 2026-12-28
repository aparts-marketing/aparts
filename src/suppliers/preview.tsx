import { RotateCcw } from "lucide-react";
import { StrictMode, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { ApartsLogo } from "../brand";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { NewPurchasePage } from "../purchases/NewPurchasePage";
import { PurchasesPage } from "../purchases/components/PurchasesPage";
import { getDefaultPurchaseDraftRepository } from "../purchases/services/purchaseDraftRepository";
import { getDefaultPurchaseLedgerStore } from "../purchases/services/purchaseLedgerStore";
import { SuppliersPage } from "./SuppliersPage";
import { SupplierDetailsPage } from "./components/SupplierDetailsPage";
import { getDefaultSupplierRepository } from "./services/supplierRepository";
import type {
  SupplierDetailsTab,
  SupplierRecord,
  SupplierViewItem,
  SupplierViewerRole,
} from "./types/supplier";

type PreviewRoute =
  | { view: "list" }
  | { view: "purchases" }
  | { view: "details"; supplierId: string; tab: SupplierDetailsTab }
  | {
      view: "new_purchase";
      supplierId: string | null;
      draftId: string | null;
    };

const VALID_TABS = new Set<SupplierDetailsTab>([
  "overview",
  "purchases",
  "payments",
  "ledger",
]);

function parseRouteHash(hash: string): PreviewRoute {
  if (hash.startsWith("#purchases/new")) {
    const queryIdx = hash.indexOf("?");
    const params = new URLSearchParams(
      queryIdx >= 0 ? hash.slice(queryIdx + 1) : "",
    );
    return {
      view: "new_purchase",
      supplierId: params.get("supplier"),
      draftId: params.get("draft"),
    };
  }
  if (hash === "#purchases" || hash.startsWith("#purchases?")) {
    return { view: "purchases" };
  }
  const match = /^#supplier\/([^?]+)(?:\?(.*))?$/.exec(hash);
  if (!match) return { view: "list" };
  const supplierId = decodeURIComponent(match[1]!);
  const params = new URLSearchParams(match[2] ?? "");
  const rawTab = params.get("tab") as SupplierDetailsTab | null;
  const tab: SupplierDetailsTab =
    rawTab && VALID_TABS.has(rawTab) ? rawTab : "overview";
  return { view: "details", supplierId, tab };
}

function buildDetailsHash(supplierId: string, tab: SupplierDetailsTab): string {
  return `#supplier/${encodeURIComponent(supplierId)}?tab=${tab}`;
}

function buildNewPurchaseHash(options?: {
  supplierId?: string | null;
  draftId?: string | null;
}): string {
  const params = new URLSearchParams();
  if (options?.supplierId) params.set("supplier", options.supplierId);
  if (options?.draftId) params.set("draft", options.draftId);
  const qs = params.toString();
  return qs ? `#purchases/new?${qs}` : "#purchases/new";
}

function SuppliersPreviewShell() {
  const [role, setRole] = useState<SupplierViewerRole>("owner");
  const [amountsHidden, setAmountsHidden] = useFinancialPrivacy();
  const [resetKey, setResetKey] = useState(0);
  const [refreshToken, setRefreshToken] = useState(0);
  const [route, setRoute] = useState<PreviewRoute>(() =>
    parseRouteHash(window.location.hash),
  );
  const savedListScrollRef = useRef<number>(0);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseRouteHash(window.location.hash);
      setRoute(next);
      if (next.view === "list") {
        requestAnimationFrame(() => {
          window.scrollTo({
            top: savedListScrollRef.current,
            behavior: "auto",
          });
        });
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const handleOpenDetails = useCallback((item: SupplierViewItem) => {
    savedListScrollRef.current = window.scrollY;
    window.location.hash = buildDetailsHash(item.supplier.id, "overview");
  }, []);

  const handleOpenNewPurchase = useCallback(
    (supplier?: SupplierRecord) => {
      if (route.view === "list") {
        savedListScrollRef.current = window.scrollY;
      }
      window.location.hash = buildNewPurchaseHash({
        supplierId: supplier?.id ?? null,
      });
    },
    [route.view],
  );

  const handleBack = useCallback(() => {
    if (window.location.hash && window.location.hash !== "#") {
      window.history.back();
      window.setTimeout(() => {
        if (
          window.location.hash.startsWith("#supplier/") ||
          window.location.hash.startsWith("#purchases")
        ) {
          window.location.hash = "";
        }
      }, 60);
    } else {
      setRoute({ view: "list" });
    }
  }, []);

  const handleTabChange = useCallback(
    (tab: SupplierDetailsTab) => {
      if (route.view !== "details") return;
      const nextHash = buildDetailsHash(route.supplierId, tab);
      window.history.replaceState(null, "", nextHash);
      setRoute({ view: "details", supplierId: route.supplierId, tab });
    },
    [route],
  );

  const handleReset = () => {
    getDefaultSupplierRepository().resetPreviewData();
    getDefaultPurchaseDraftRepository().resetPreviewDrafts();
    getDefaultPurchaseLedgerStore().resetPreviewTransactions();
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    savedListScrollRef.current = 0;
    setRoute({ view: "list" });
    setResetKey((k) => k + 1);
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-fg-primary">
      {/* Compact isolated preview bar reusing Option 3 APARTS branding */}
      <header className="sticky top-0 z-20 border-b border-edge-subtle bg-surface/95 backdrop-blur">
        <div className="mx-auto flex min-h-[56px] max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 md:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                window.location.hash = "";
              }}
              className="ds-focus-ring inline-flex items-center rounded"
            >
              <ApartsLogo width={116} />
            </button>
            <span className="hidden rounded-full border border-edge-default bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-muted lg:inline-flex">
              Sample Data Preview
            </span>
            {role === "owner" && (
              <nav
                aria-label="Module preview navigation"
                className="flex items-center gap-1"
              >
                <button
                  type="button"
                  data-testid="preview-nav-suppliers"
                  onClick={() => {
                    window.location.hash = "";
                  }}
                  className={[
                    "ds-focus-ring rounded-md px-2 py-1.5 text-[12px] font-semibold transition-colors",
                    route.view === "list" || route.view === "details"
                      ? "bg-brand-primary-soft text-fg-brand"
                      : "text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary",
                  ].join(" ")}
                >
                  Suppliers
                </button>
                <button
                  type="button"
                  data-testid="preview-nav-purchases"
                  onClick={() => {
                    window.location.hash = "#purchases";
                  }}
                  className={[
                    "ds-focus-ring rounded-md px-2 py-1.5 text-[12px] font-semibold transition-colors",
                    route.view === "purchases"
                      ? "bg-brand-primary-soft text-fg-brand"
                      : "text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary",
                  ].join(" ")}
                >
                  Purchases
                </button>
                <button
                  type="button"
                  data-testid="preview-nav-new-purchase"
                  onClick={() => handleOpenNewPurchase()}
                  className={[
                    "ds-focus-ring hidden rounded-md px-2 py-1.5 text-[12px] font-semibold transition-colors sm:inline-flex",
                    route.view === "new_purchase"
                      ? "bg-brand-primary-soft text-fg-brand"
                      : "text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary",
                  ].join(" ")}
                >
                  New Purchase
                </button>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Preview role"
              className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5"
            >
              {(["owner", "employee"] as const).map((r) => {
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    data-testid={`preview-role-${r}`}
                    aria-pressed={active}
                    onClick={() => setRole(r)}
                    className={[
                      "ds-focus-ring inline-flex min-h-[34px] items-center rounded-md px-2.5 text-[12px] font-semibold capitalize transition-colors",
                      active
                        ? "bg-surface text-fg-primary shadow-xs"
                        : "text-fg-secondary hover:text-fg-primary",
                    ].join(" ")}
                  >
                    {r}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset sample preview data"
              data-testid="preview-reset-button"
              className="ds-focus-ring inline-flex h-[38px] items-center gap-1 rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary"
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </header>

      <main className="pb-10">
        {/* Keep SuppliersPage mounted while viewing details/purchases so search, filters, sort & tab survive Back */}
        <div className={route.view !== "list" ? "hidden" : undefined}>
          <SuppliersPage
            key={resetKey}
            role={role}
            amountsHidden={amountsHidden}
            onToggleAmountsHidden={() => setAmountsHidden((prev) => !prev)}
            onSelectSupplier={handleOpenDetails}
            onNewPurchase={
              role === "owner" ? () => handleOpenNewPurchase() : undefined
            }
            refreshToken={refreshToken}
          />
        </div>

        {route.view === "purchases" && (
          <PurchasesPage
            key={`${resetKey}-purchases`}
            role={role}
            amountsHidden={amountsHidden}
            onNewPurchase={() => handleOpenNewPurchase()}
            onResumeDraft={(draftId) => {
              window.location.hash = buildNewPurchaseHash({ draftId });
            }}
            onViewSupplier={(supplierId) => {
              window.location.hash = buildDetailsHash(supplierId, "overview");
            }}
            onViewLedger={(supplierId) => {
              window.location.hash = buildDetailsHash(supplierId, "ledger");
            }}
            onDataChanged={() => setRefreshToken((n) => n + 1)}
          />
        )}

        {route.view === "details" && (
          <SupplierDetailsPage
            key={`${resetKey}-${route.supplierId}-${refreshToken}`}
            supplierId={route.supplierId}
            activeTab={route.tab}
            onTabChange={handleTabChange}
            onBack={handleBack}
            role={role}
            amountsHidden={amountsHidden}
            onToggleAmountsHidden={() => setAmountsHidden((prev) => !prev)}
            onSupplierMutated={() => setRefreshToken((n) => n + 1)}
            onNewPurchase={
              role === "owner" ? (sup) => handleOpenNewPurchase(sup) : undefined
            }
          />
        )}

        {route.view === "new_purchase" && (
          <NewPurchasePage
            key={`${resetKey}-po-${route.supplierId ?? ""}-${route.draftId ?? ""}`}
            role={role}
            amountsHidden={amountsHidden}
            initialSupplierId={route.supplierId}
            initialDraftId={route.draftId}
            onBack={handleBack}
            onSupplierCreated={() => setRefreshToken((n) => n + 1)}
            onPurchaseConfirmed={() => {
              setRefreshToken((n) => n + 1);
              window.location.hash = "#purchases";
            }}
          />
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SuppliersPreviewShell />
  </StrictMode>,
);
