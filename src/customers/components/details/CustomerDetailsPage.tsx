import {
  ArrowLeft,
  ChevronDown,
  Copy,
  Mail,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  PlusCircle,
  StickyNote,
  User,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../../../design-system";
import { BottomSheet } from "../../../layout";
import type { AddOpeningBalanceInput } from "../../repository/customerLedgerRepository";
import { computeCustomerDetailsFinancials } from "../../services/customerLedgerEngine";
import type {
  CustomerBillView,
  CustomerDetailsTab,
  CustomerOpeningBalanceRecord,
  CustomerReceiptRecord,
  LedgerDataset,
  OutstandingDebtItem,
} from "../../types/customerLedgerTypes";
import type {
  CustomerRecord,
  CustomerUserRole,
} from "../../types/customerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  getCustomerDisplayName,
} from "../../utils/customerFormatters";
import { formatIndianPhoneDisplay } from "../../utils/phoneValidation";
import { CustomerTypeBadge } from "../CustomerTypeBadge";
import { ReceiptDetailsSheet } from "../payments/ReceiptDetailsSheet";
import { AddOpeningBalanceSheet } from "./AddOpeningBalanceSheet";
import { BillDetailsSheet } from "./BillDetailsSheet";
import { CustomerBillsTab } from "./CustomerBillsTab";
import { CustomerFinancialSummaryCard } from "./CustomerFinancialSummaryCard";
import { CustomerLedgerTab } from "./CustomerLedgerTab";
import { CustomerOverviewTab } from "./CustomerOverviewTab";
import { CustomerPaymentsTab } from "./CustomerPaymentsTab";
import { CustomerProductsTab } from "./CustomerProductsTab";
import { OutstandingBreakdownSheet } from "./OutstandingBreakdownSheet";

export interface CustomerDetailsPageProps {
  customer: CustomerRecord;
  role: CustomerUserRole;
  ledgerDataset: LedgerDataset;
  hideAmounts?: boolean;
  initialTab?: CustomerDetailsTab;
  onTabChange?: (tab: CustomerDetailsTab) => void;
  onBack: () => void;
  onEdit: (customer: CustomerRecord) => void;
  onOpenMoreActions: (customer: CustomerRecord) => void;
  onCopyPhone: (phone: string) => void;
  onAddOpeningBalance: (input: AddOpeningBalanceInput) => void;
  onReceivePayment?: (options?: { billId?: string | null }) => void;
}

const OWNER_TABS: readonly { id: CustomerDetailsTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "bills", label: "Bills" },
  { id: "payments", label: "Payments" },
  { id: "ledger", label: "Ledger" },
  { id: "products", label: "Products" },
];

/**
 * Full Customer Details page (supports internal preview navigation).
 *
 * - Header: Back, Customer/Shop Name, Edit, More actions.
 * - Collapsible secondary contact info on mobile.
 * - Owner-only Financial Summary, 5 responsive tabs, Opening Balance,
 *   Bills, Payments, Ledger, Outstanding Breakdown, Payment Collection,
 *   Receipt Details, and Product History.
 * - Employee ("admin") sees ONLY non-financial contact details — zero
 *   financial data, tabs, opening balances, or credit totals enter the DOM.
 */
export function CustomerDetailsPage({
  customer,
  role,
  ledgerDataset,
  hideAmounts = false,
  initialTab = "overview",
  onTabChange,
  onBack,
  onEdit,
  onOpenMoreActions,
  onCopyPhone,
  onAddOpeningBalance,
  onReceivePayment,
}: CustomerDetailsPageProps) {
  const isOwner = role === "owner";
  const displayName = getCustomerDisplayName(customer);

  const [activeTab, setActiveTab] = useState<CustomerDetailsTab>(initialTab);
  const [contactExpanded, setContactExpanded] = useState(false);
  const [obSheetOpen, setObSheetOpen] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState<CustomerBillView | null>(
    null,
  );
  const [selectedReceipt, setSelectedReceipt] =
    useState<CustomerReceiptRecord | null>(null);
  const [ledgerReceipt, setLedgerReceipt] =
    useState<CustomerReceiptRecord | null>(null);
  const [selectedOpening, setSelectedOpening] =
    useState<CustomerOpeningBalanceRecord | null>(null);

  const financials = useMemo(
    () =>
      isOwner
        ? computeCustomerDetailsFinancials(customer.accountId, ledgerDataset)
        : null,
    [isOwner, customer.accountId, ledgerDataset],
  );

  const fallbackCustomerSnapshot = useMemo(
    () => ({
      displayName,
      reference: customer.reference,
      phone: customer.primaryPhone,
      location: customer.location,
    }),
    [displayName, customer.reference, customer.primaryPhone, customer.location],
  );

  function switchTab(tab: CustomerDetailsTab) {
    setActiveTab(tab);
    onTabChange?.(tab);
  }

  function handleSelectDebtItem(item: OutstandingDebtItem) {
    if (!financials) return;
    setBreakdownOpen(false);
    if (item.targetType === "bill") {
      const found = financials.bills.find((b) => b.id === item.targetId);
      if (found) setSelectedBill(found);
      return;
    }
    const foundOb = financials.openingBalances.find(
      (ob) => ob.id === item.targetId,
    );
    if (foundOb) setSelectedOpening(foundOb);
  }

  function handleOpenLinkedBill(billId: string) {
    if (!financials) return;
    const found = financials.bills.find((b) => b.id === billId);
    if (found) {
      setSelectedReceipt(null);
      setLedgerReceipt(null);
      setSelectedBill(found);
    }
  }

  function handleOpenReceiptById(receiptId: string) {
    if (!financials) return;
    const found = financials.receipts.find((r) => r.id === receiptId);
    if (found) setLedgerReceipt(found);
  }

  const fullAddress = [
    customer.address,
    customer.location,
    customer.district,
    customer.state,
    customer.pinCode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div
      data-testid="customer-details-page"
      className="mx-auto flex w-full max-w-5xl flex-col gap-3.5"
    >
      {/* Header */}
      <div className="sticky top-[60px] z-[15] -mx-4 border-b border-edge-subtle bg-canvas/95 px-2 py-2 backdrop-blur-sm md:-mx-6 md:px-4 lg:rounded-lg lg:border lg:bg-surface lg:mx-0 lg:top-[72px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              aria-label="Back to customers"
              data-testid="details-back-button"
              onClick={onBack}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-primary hover:bg-bg-subtle"
            >
              <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1
                data-testid="details-customer-name"
                className="truncate text-[17px] font-bold leading-5 text-fg-primary sm:text-[19px]"
              >
                {displayName}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="ds-numeric text-[11px] font-medium text-fg-muted">
                  {customer.reference}
                </span>
                <CustomerTypeBadge type={customer.customerType} />
                {customer.status === "archived" && (
                  <span className="rounded-full border border-neutral-border bg-neutral-soft px-2 py-0.5 text-[10px] font-semibold text-neutral-text">
                    Archived
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label="Edit customer"
              data-testid="details-edit-button"
              onClick={() => onEdit(customer)}
              className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md border border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle"
            >
              <Pencil size={17} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="More customer actions"
              data-testid="details-more-actions"
              onClick={() => onOpenMoreActions(customer)}
              className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary"
            >
              <MoreVertical size={19} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Customer Contact Info Card (secondary fields collapsible on mobile) */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-3.5 text-[13px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {customer.primaryPhone && (
              <span className="ds-numeric inline-flex items-center gap-1.5 font-medium text-fg-primary">
                <Phone size={14} className="text-fg-muted" aria-hidden="true" />
                {formatIndianPhoneDisplay(customer.primaryPhone)}
                <button
                  type="button"
                  aria-label="Copy phone number"
                  onClick={() => onCopyPhone(customer.primaryPhone)}
                  className="ds-focus-ring inline-flex h-7 w-7 items-center justify-center rounded text-fg-brand hover:bg-brand-primary-soft/60"
                >
                  <Copy size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            {customer.location && (
              <span className="inline-flex items-center gap-1.5 text-fg-secondary">
                <MapPin
                  size={14}
                  className="text-fg-muted"
                  aria-hidden="true"
                />
                {customer.location}
              </span>
            )}
          </div>

          <button
            type="button"
            aria-expanded={contactExpanded}
            data-testid="details-toggle-contact"
            onClick={() => setContactExpanded((v) => !v)}
            className="ds-focus-ring inline-flex min-h-[36px] items-center gap-1 rounded-md px-2 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft/50 lg:hidden"
          >
            <span>{contactExpanded ? "Hide Info" : "More Info"}</span>
            <ChevronDown
              size={14}
              className={
                contactExpanded
                  ? "rotate-180 transition-transform"
                  : "transition-transform"
              }
              aria-hidden="true"
            />
          </button>
        </div>

        <dl
          className={[
            "mt-3 grid grid-cols-1 gap-2.5 border-t border-edge-subtle pt-3 sm:grid-cols-2 lg:grid",
            contactExpanded ? "grid" : "hidden lg:grid",
          ].join(" ")}
        >
          {customer.shopName && (
            <div>
              <dt className="text-[11px] text-fg-muted">Shop Name</dt>
              <dd className="font-medium text-fg-primary">
                {customer.shopName}
              </dd>
            </div>
          )}
          {customer.contactPerson && (
            <div className="flex items-start gap-1.5">
              <User
                size={13}
                className="mt-0.5 text-fg-muted"
                aria-hidden="true"
              />
              <div>
                <dt className="text-[11px] text-fg-muted">Contact Person</dt>
                <dd className="font-medium text-fg-primary">
                  {customer.contactPerson}
                </dd>
              </div>
            </div>
          )}
          {customer.alternativePhone && (
            <div>
              <dt className="text-[11px] text-fg-muted">Alternative Phone</dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                {formatIndianPhoneDisplay(customer.alternativePhone)}
              </dd>
            </div>
          )}
          {fullAddress && (
            <div>
              <dt className="text-[11px] text-fg-muted">Address</dt>
              <dd className="break-words font-medium text-fg-primary">
                {fullAddress}
              </dd>
            </div>
          )}
          {customer.email && (
            <div className="flex items-start gap-1.5">
              <Mail
                size={13}
                className="mt-0.5 text-fg-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-[11px] text-fg-muted">Email</dt>
                <dd className="break-all font-medium text-fg-primary">
                  {customer.email}
                </dd>
              </div>
            </div>
          )}
          <div>
            <dt className="text-[11px] text-fg-muted">Registered</dt>
            <dd className="ds-numeric font-medium text-fg-primary">
              {formatCustomerDate(customer.createdAt)}
            </dd>
          </div>
          {customer.notes && (
            <div className="sm:col-span-2 flex items-start gap-1.5">
              <StickyNote
                size={13}
                className="mt-0.5 text-fg-muted"
                aria-hidden="true"
              />
              <div>
                <dt className="text-[11px] text-fg-muted">Notes</dt>
                <dd className="text-fg-secondary">{customer.notes}</dd>
              </div>
            </div>
          )}
        </dl>
      </section>

      {/* Owner-only Financial Section & 5 Tabs */}
      {isOwner && financials ? (
        <>
          <CustomerFinancialSummaryCard
            financials={financials}
            hideAmounts={hideAmounts}
            onOpenOutstandingBreakdown={() => setBreakdownOpen(true)}
            onReceivePayment={
              financials.outstandingPaise > 0 && onReceivePayment
                ? () => onReceivePayment()
                : undefined
            }
          />

          {/* Responsive Horizontally Scrollable Tab Bar */}
          <div
            role="tablist"
            aria-label="Customer details sections"
            className="flex gap-1 overflow-x-auto border-b border-edge-default pb-px"
          >
            {OWNER_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`details-tab-${tab.id}`}
                  onClick={() => switchTab(tab.id)}
                  className={[
                    "ds-focus-ring inline-flex min-h-touch shrink-0 items-center border-b-2 px-4 text-[13px] font-semibold transition-colors whitespace-nowrap",
                    selected
                      ? "border-brand-primary text-fg-brand"
                      : "border-transparent text-fg-secondary hover:text-fg-primary",
                  ].join(" ")}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Active Tab Content */}
          {activeTab === "overview" && (
            <CustomerOverviewTab
              financials={financials}
              hideAmounts={hideAmounts}
              onSwitchTab={switchTab}
              onOpenBill={setSelectedBill}
              onOpenReceipt={(r) => {
                setSelectedReceipt(r);
                switchTab("payments");
              }}
              onAddOpeningBalance={() => setObSheetOpen(true)}
            />
          )}

          {activeTab === "bills" && (
            <CustomerBillsTab
              bills={financials.bills}
              historicalReferenceBills={financials.historicalReferenceBills}
              hideAmounts={hideAmounts}
              onSelectBill={setSelectedBill}
            />
          )}

          {activeTab === "payments" && (
            <CustomerPaymentsTab
              receipts={financials.receipts}
              selectedReceipt={selectedReceipt}
              fallbackCustomer={fallbackCustomerSnapshot}
              hideAmounts={hideAmounts}
              onSelectReceipt={setSelectedReceipt}
              onCloseReceipt={() => setSelectedReceipt(null)}
              onOpenLinkedBill={handleOpenLinkedBill}
            />
          )}

          {activeTab === "ledger" && (
            <CustomerLedgerTab
              entries={financials.ledgerEntries}
              hideAmounts={hideAmounts}
              onOpenReceiptById={handleOpenReceiptById}
              onReceivePayment={
                financials.outstandingPaise > 0 && onReceivePayment
                  ? () => onReceivePayment()
                  : undefined
              }
            />
          )}

          {activeTab === "products" && (
            <CustomerProductsTab
              products={financials.productHistory}
              hideAmounts={hideAmounts}
            />
          )}

          {/* Modals / Bottom Sheets */}
          <AddOpeningBalanceSheet
            open={obSheetOpen}
            accountId={customer.accountId}
            customerName={displayName}
            customerReference={customer.reference}
            dataset={ledgerDataset}
            onClose={() => setObSheetOpen(false)}
            onSubmitOpeningBalance={onAddOpeningBalance}
          />

          <BillDetailsSheet
            bill={selectedBill}
            open={Boolean(selectedBill)}
            hideAmounts={hideAmounts}
            onClose={() => setSelectedBill(null)}
            onReceivePaymentForBill={
              onReceivePayment
                ? (bill) => onReceivePayment({ billId: bill.id })
                : undefined
            }
          />

          <OutstandingBreakdownSheet
            open={breakdownOpen}
            financials={financials}
            hideAmounts={hideAmounts}
            onClose={() => setBreakdownOpen(false)}
            onSelectDebtItem={handleSelectDebtItem}
            onReceivePayment={
              financials.outstandingPaise > 0 && onReceivePayment
                ? () => onReceivePayment()
                : undefined
            }
          />

          <ReceiptDetailsSheet
            receipt={ledgerReceipt}
            fallbackCustomer={fallbackCustomerSnapshot}
            open={Boolean(ledgerReceipt)}
            hideAmounts={hideAmounts}
            onClose={() => setLedgerReceipt(null)}
            onOpenLinkedBill={handleOpenLinkedBill}
          />

          <BottomSheet
            open={Boolean(selectedOpening)}
            title={
              selectedOpening
                ? `Opening Balance ${selectedOpening.reference}`
                : "Opening Balance"
            }
            onClose={() => setSelectedOpening(null)}
          >
            {selectedOpening && (
              <div className="flex flex-col gap-2.5 text-[13px]">
                <p className="ds-numeric text-[20px] font-bold text-fg-primary">
                  {hideAmounts
                    ? "₹••••"
                    : formatCustomerRupees(selectedOpening.amountPaise)}
                </p>
                <p className="ds-numeric text-fg-secondary">
                  Balance As Of: {selectedOpening.asOfDate}
                </p>
                {selectedOpening.customReference && (
                  <p className="text-fg-secondary">
                    Reference: {selectedOpening.customReference}
                  </p>
                )}
                {selectedOpening.notes && (
                  <p className="rounded-md bg-surface-subtle px-3 py-2 text-fg-secondary">
                    {selectedOpening.notes}
                  </p>
                )}
                <p className="text-[12px] text-fg-muted">
                  Opening balances are read-only once posted and remain separate
                  from sales revenue.
                </p>
              </div>
            )}
          </BottomSheet>

          {/* Compact footer shortcut when no opening balance yet on other tabs */}
          {!financials.hasOpeningBalance && activeTab === "ledger" && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                leadingIcon={<PlusCircle aria-hidden="true" />}
                onClick={() => setObSheetOpen(true)}
              >
                Add Opening Balance
              </Button>
            </div>
          )}
        </>
      ) : (
        <div
          data-testid="employee-restricted-notice"
          className="rounded-lg border border-edge-subtle bg-surface-subtle px-4 py-6 text-center text-[13px] text-fg-secondary"
        >
          Financial summaries, opening balances, bills, payments, and ledger
          details are restricted to the shop owner.
        </div>
      )}
    </div>
  );
}
