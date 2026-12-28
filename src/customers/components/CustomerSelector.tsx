import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../../design-system";
import { BottomSheet } from "../../layout";
import { matchesCustomerQuery } from "../services/customerSearchService";
import type {
  CustomerFormValues,
  CustomerRecord,
  CustomerType,
  CustomerUserRole,
  CustomerViewItem,
} from "../types/customerTypes";
import { formatIndianPhoneDisplay } from "../utils/phoneValidation";
import { CustomerForm } from "./CustomerForm";
import { CustomerHighlightText } from "./CustomerHighlightText";
import { CustomerSearch } from "./CustomerSearch";
import { CustomerTypeBadge } from "./CustomerTypeBadge";

export interface CustomerSelectorProps {
  open: boolean;
  role: CustomerUserRole;
  /** All customer view items (archived are automatically excluded from normal selection). */
  items: readonly CustomerViewItem[];
  allCustomers: readonly CustomerRecord[];
  selectedAccountId?: string | null;
  defaultCreateType?: CustomerType;
  onSelect: (customer: CustomerRecord) => void;
  onCreateCustomer: (values: CustomerFormValues) => CustomerRecord;
  onClose: () => void;
}

/**
 * Reusable Customer Selector prepared for future Billing integration.
 * Allows searching active customers, selecting one, or creating a new customer
 * inline without losing surrounding caller state (such as bill line items).
 */
export function CustomerSelector({
  open,
  role,
  items,
  allCustomers,
  selectedAccountId,
  defaultCreateType = "wholesale",
  onSelect,
  onCreateCustomer,
  onClose,
}: CustomerSelectorProps) {
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const selectable = useMemo(() => {
    const active = items.filter((item) => item.customer.status === "active");
    if (!query.trim()) return active;
    return active.filter((item) => matchesCustomerQuery(item, query));
  }, [items, query]);

  void role;

  return (
    <>
      <BottomSheet
        open={open && !createOpen}
        title="Select Customer"
        onClose={onClose}
      >
        <div
          data-testid="customer-selector-sheet"
          className="flex max-h-[70dvh] flex-col gap-3"
        >
          <CustomerSearch
            value={query}
            onChange={setQuery}
            placeholder="Search active customers"
          />

          <Button
            variant="outline"
            fullWidth
            data-testid="selector-create-customer"
            leadingIcon={<Plus aria-hidden="true" />}
            onClick={() => setCreateOpen(true)}
          >
            Add New Customer
          </Button>

          <ul className="flex max-h-[45dvh] flex-col divide-y divide-edge-subtle overflow-y-auto rounded-lg border border-edge-subtle bg-surface">
            {selectable.length === 0 ? (
              <li className="px-4 py-6 text-center text-[13px] text-fg-muted">
                No matching active customers.
              </li>
            ) : (
              selectable.map((item) => {
                const c = item.customer;
                const isSelected = c.accountId === selectedAccountId;
                return (
                  <li key={c.accountId}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(c);
                        onClose();
                      }}
                      className={[
                        "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left",
                        isSelected
                          ? "bg-brand-primary-soft/70 text-fg-brand"
                          : "hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-fg-primary">
                          <CustomerHighlightText
                            text={item.displayName}
                            query={query}
                          />
                        </p>
                        <p className="ds-numeric truncate text-[12px] text-fg-muted">
                          {[
                            c.location,
                            c.primaryPhone
                              ? formatIndianPhoneDisplay(c.primaryPhone)
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ") || c.reference}
                        </p>
                      </div>
                      <CustomerTypeBadge type={c.customerType} />
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </BottomSheet>

      <CustomerForm
        open={createOpen}
        mode="create"
        defaultType={defaultCreateType}
        existingCustomers={allCustomers}
        onClose={() => setCreateOpen(false)}
        onSave={onCreateCustomer}
        onCreated={(created) => {
          onSelect(created);
          setCreateOpen(false);
          onClose();
        }}
      />
    </>
  );
}
