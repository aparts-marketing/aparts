import { Check, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput, StatusBadge } from "../../design-system";
import { formatBillingPrice } from "../billingLogic";
import type { BillingCustomerRecord } from "../checkoutTypes";
import { saveQuickAddBillingCustomer } from "../checkoutLogic";
import type { UserRole } from "../types";

export interface CustomerSelectorSheetProps {
  open: boolean;
  customers: readonly BillingCustomerRecord[];
  selectedCustomerId: string;
  role: UserRole;
  onSelect: (customer: BillingCustomerRecord) => void;
  onCustomerCreated: (
    all: BillingCustomerRecord[],
    created: BillingCustomerRecord,
  ) => void;
  onClose: () => void;
}

export function CustomerSelectorSheet({
  open,
  customers,
  selectedCustomerId,
  role,
  onSelect,
  onCustomerCreated,
  onClose,
}: CustomerSelectorSheetProps) {
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newType, setNewType] = useState<"retail" | "wholesale">("retail");
  const [addErr, setAddErr] = useState<string | null>(null);

  const activeCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = query.replace(/\D/g, "");
    return customers.filter((c) => {
      if (c.archived) return false;
      if (!q && digits.length < 2) return true;
      const nameHit = c.name.toLowerCase().includes(q);
      const phoneHit =
        digits.length >= 2 && c.phone.replace(/\D/g, "").includes(digits);
      return nameHit || phoneHit;
    });
  }, [customers, query]);

  if (!open || typeof document === "undefined") return null;

  const handleQuickAdd = () => {
    const res = saveQuickAddBillingCustomer(customers, {
      name: newName,
      phone: newPhone,
      location: newLocation,
      type: newType,
    });
    if (!res.ok) {
      setAddErr(res.error);
      return;
    }
    setAdding(false);
    setNewName("");
    setNewPhone("");
    setNewLocation("");
    setAddErr(null);
    onCustomerCreated(res.all, res.customer);
    onClose();
  };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="customer-selector-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-edge-subtle px-4 py-3">
          <h2 className="text-[16px] font-bold text-fg-primary">
            {adding ? "Quick Add Customer" : "Select Customer"}
          </h2>
          <button
            type="button"
            aria-label="Close customer selector"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        {adding ? (
          <div className="flex flex-col gap-3 p-4">
            {addErr && (
              <p
                role="alert"
                className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
              >
                {addErr}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {(["retail", "wholesale"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={newType === t}
                  onClick={() => setNewType(t)}
                  className={[
                    "ds-focus-ring min-h-[40px] rounded-lg border text-[12px] font-semibold capitalize",
                    newType === t
                      ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                      : "border-edge-default text-fg-secondary",
                  ].join(" ")}
                >
                  {t}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder={
                newType === "wholesale" ? "Shop / Customer name *" : "Customer name *"
              }
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="ds-focus-ring min-h-touch rounded-lg border border-edge-default px-3 text-[14px]"
            />
            <input
              type="tel"
              placeholder={
                newType === "wholesale" ? "Phone number *" : "Phone (optional)"
              }
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              className="ds-focus-ring min-h-touch rounded-lg border border-edge-default px-3 text-[14px]"
            />
            <input
              type="text"
              placeholder={
                newType === "wholesale" ? "Location *" : "Location (optional)"
              }
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              className="ds-focus-ring min-h-touch rounded-lg border border-edge-default px-3 text-[14px]"
            />
            <p className="text-[11px] text-fg-muted">
              Saved in isolated billing preview storage only.
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdding(false)}
                className="min-h-touch flex-1"
              >
                Back
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleQuickAdd}
                className="min-h-touch flex-1"
              >
                Save Customer
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2 border-b border-edge-subtle px-4 py-3">
              <SearchInput
                placeholder="Search customer name or phone..."
                value={query}
                onChange={setQuery}
              />
              <Button
                type="button"
                variant="outline"
                leadingIcon={<Plus />}
                onClick={() => setAdding(true)}
                className="min-h-touch w-full justify-center"
              >
                Quick Add Customer
              </Button>
            </div>
            <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2">
              {activeCustomers.map((c) => {
                const selected = c.id === selectedCustomerId;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(c);
                        onClose();
                      }}
                      className={[
                        "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left",
                        selected
                          ? "border border-brand-primary bg-brand-primary-soft/60"
                          : "border border-transparent hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[13px] font-semibold text-fg-primary">
                            {c.name}
                          </span>
                          <StatusBadge
                            variant={
                              c.type === "wholesale" ? "info" : "neutral"
                            }
                          >
                            {c.type === "wholesale" ? "Wholesale" : "Retail"}
                          </StatusBadge>
                        </div>
                        <p className="text-[11px] text-fg-secondary">
                          {c.phone ? `${c.phone} · ` : ""}
                          {c.location}
                        </p>
                        {role === "owner" &&
                          !c.isWalkIn &&
                          c.outstandingPaise > 0 && (
                            <p className="ds-numeric text-[11px] font-semibold text-warning-text">
                              Outstanding:{" "}
                              {formatBillingPrice(c.outstandingPaise)}
                            </p>
                          )}
                      </div>
                      {selected && (
                        <Check
                          size={16}
                          strokeWidth={2.5}
                          className="shrink-0 text-fg-brand"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
