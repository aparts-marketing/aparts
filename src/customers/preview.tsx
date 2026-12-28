import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { Eye, EyeOff, RotateCcw } from "lucide-react";
import { BrandLogo } from "../brand";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { CustomersPage } from "./CustomersPage";
import { createCustomerLedgerRepository } from "./repository/customerLedgerRepository";
import { createCustomerRepository } from "./repository/customerRepository";
import type { CustomerUserRole } from "./types/customerTypes";

const previewRepo = createCustomerRepository();
const previewLedgerRepo = createCustomerLedgerRepository();

function CustomersPreviewApp() {
  const [role, setRole] = useState<CustomerUserRole>("owner");
  const [hideAmounts, setHideAmounts] = useFinancialPrivacy();
  const [repoVersion, setRepoVersion] = useState(0);

  function handleReset() {
    previewRepo.resetDemoData();
    previewLedgerRepo.resetAddedEntries();
    setRepoVersion((v) => v + 1);
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-canvas text-fg-primary">
      {/* Isolated Preview Header matching APARTS branding */}
      <header className="sticky top-0 z-20 border-b border-edge-subtle bg-surface pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-[60px] w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 md:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo variant="light" width={118} />
            <span className="hidden rounded-full border border-edge-subtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-fg-secondary sm:inline-flex">
              Sample Preview
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Role switcher strictly for testing Owner vs Employee permissions */}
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

            {role === "owner" && (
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
            )}

            <button
              type="button"
              aria-label="Reset sample customers"
              data-testid="preview-reset-demo"
              onClick={handleReset}
              className="ds-focus-ring inline-flex h-[40px] w-[40px] items-center justify-center rounded-md border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary"
            >
              <RotateCcw size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-6 md:py-5">
        <CustomersPage
          key={repoVersion}
          role={role}
          hideFinancialAmounts={hideAmounts}
          repository={previewRepo}
          ledgerRepository={previewLedgerRepo}
        />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CustomersPreviewApp />
  </StrictMode>,
);
