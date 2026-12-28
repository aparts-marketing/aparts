import {
  ArrowUpDown,
  Banknote,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button } from "../design-system";
import {
  CollectionsPage,
  DEFAULT_COLLECTIONS_FILTERS,
  type CollectionsFilterState,
} from "./components/collections/CollectionsPage";
import { CustomerActionMenu } from "./components/CustomerActionMenu";
import { CustomerArchiveDialog } from "./components/CustomerArchiveDialog";
import { CustomerCard } from "./components/CustomerCard";
import { CustomerDetailsPage } from "./components/details/CustomerDetailsPage";
import { CustomerEmptyState } from "./components/CustomerEmptyState";
import { CustomerFilterSortSheet } from "./components/CustomerFilterSortSheet";
import { CustomerForm } from "./components/CustomerForm";
import { CustomerQuickView } from "./components/CustomerQuickView";
import { CustomerSearch } from "./components/CustomerSearch";
import { CustomerSummaryStrip } from "./components/CustomerSummaryStrip";
import { CustomerTable } from "./components/CustomerTable";
import {
  DEFAULT_OUTSTANDING_FILTERS,
  OutstandingPage,
  type OutstandingFilterState,
} from "./components/outstanding/OutstandingPage";
import { ReceiptDetailsSheet } from "./components/payments/ReceiptDetailsSheet";
import { ReceivePaymentSheet } from "./components/payments/ReceivePaymentSheet";
import { useCustomers } from "./hooks/useCustomers";
import type { CustomerLedgerRepository } from "./repository/customerLedgerRepository";
import type { CustomerRepository } from "./repository/customerRepository";
import { computeDebtAgingReport } from "./services/customerAgingService";
import { computeCollectionsSummary } from "./services/customerCollectionsService";
import { computeCustomerDetailsFinancials } from "./services/customerLedgerEngine";
import { reconcileCustomerAccounts } from "./services/customerReconciliationService";
import type {
  CustomerDetailsFinancials,
  CustomerDetailsTab,
  CustomerReceiptRecord,
} from "./types/customerLedgerTypes";
import type {
  CustomerRecord,
  CustomerUserRole,
  CustomerViewItem,
} from "./types/customerTypes";

export type CustomerModuleSection = "customers" | "outstanding" | "collections";

export interface CustomersPageProps {
  role?: CustomerUserRole;
  initialSection?: CustomerModuleSection;
  navigation?: {
    section: CustomerModuleSection;
    accountId: string | null;
    changeSection: (section: CustomerModuleSection) => void;
    openDetails: (accountId: string) => void;
    closeDetails: () => void;
  };
  hideFinancialAmounts?: boolean;
  repository?: CustomerRepository;
  ledgerRepository?: CustomerLedgerRepository;
}

/**
 * Responsive Customer Management module with 3 owner-only primary sections:
 * Customers, Outstanding, and Collections (employees see only non-financial Customers).
 *
 * - Preserves independent search, filters, selected tabs, and scroll positions
 *   across section switches and Customer Details navigation.
 * - Derives Directory, Details, Ledger, Outstanding, Aging, Collections, and
 *   Reconciliation from the exact same LedgerDataset.
 */
export function CustomersPage({
  role = "owner",
  initialSection = "customers",
  navigation,
  hideFinancialAmounts = false,
  repository,
  ledgerRepository,
}: CustomersPageProps) {
  const isOwner = role === "owner";
  const vm = useCustomers({ role, repository, ledgerRepository });

  const [activeSection, setActiveSection] =
    useState<CustomerModuleSection>(initialSection);
  const [outstandingFilters, setOutstandingFilters] =
    useState<OutstandingFilterState>(DEFAULT_OUTSTANDING_FILTERS);
  const [collectionsFilters, setCollectionsFilters] =
    useState<CollectionsFilterState>(DEFAULT_COLLECTIONS_FILTERS);
  const scrollBySectionRef = useRef<Record<CustomerModuleSection, number>>({
    customers: 0,
    outstanding: 0,
    collections: 0,
  });

  const [previewAccountId, setPreviewAccountId] = useState<string | null>(null);
  const detailsAccountId = navigation ? navigation.accountId : previewAccountId;
  const [detailsTabByAccount, setDetailsTabByAccount] = useState<
    Record<string, CustomerDetailsTab>
  >({});
  const savedDirectoryScrollRef = useRef<number>(0);

  const [formState, setFormState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    customer: CustomerRecord | null;
  }>({ open: false, mode: "create", customer: null });

  const [quickViewItem, setQuickViewItem] = useState<CustomerViewItem | null>(
    null,
  );
  const [actionItem, setActionItem] = useState<CustomerViewItem | null>(null);
  const [archiveItem, setArchiveItem] = useState<CustomerViewItem | null>(null);
  const [sheetMode, setSheetMode] = useState<"filter" | "sort" | null>(null);

  const [paymentSheetState, setPaymentSheetState] = useState<{
    open: boolean;
    accountId: string | null;
    billId: string | null;
  }>({ open: false, accountId: null, billId: null });
  const [viewingReceipt, setViewingReceipt] =
    useState<CustomerReceiptRecord | null>(null);

  const effectiveSection: CustomerModuleSection = isOwner
    ? (navigation?.section ?? activeSection)
    : "customers";

  // Owner-only memoized financial map, debt aging, collections summary & reconciliation
  const ownerAnalytics = useMemo(() => {
    if (!isOwner) return null;
    const financialsByAccount = new Map<string, CustomerDetailsFinancials>();
    for (const c of vm.allCustomers) {
      financialsByAccount.set(
        c.accountId,
        computeCustomerDetailsFinancials(c.accountId, vm.ledgerDataset),
      );
    }
    const agingReport = computeDebtAgingReport(
      vm.allCustomers,
      financialsByAccount,
    );
    const collectionsOverview = computeCollectionsSummary(
      vm.ledgerDataset.receipts,
      null,
      null,
    );
    const reconciliation = reconcileCustomerAccounts(
      vm.allCustomers,
      vm.ledgerDataset,
      financialsByAccount,
    );
    return {
      financialsByAccount,
      agingReport,
      collectionsOverview,
      reconciliation,
    };
  }, [isOwner, vm.allCustomers, vm.ledgerDataset]);

  function switchSection(next: CustomerModuleSection) {
    if (!isOwner && next !== "customers") return;
    if (typeof window !== "undefined") {
      scrollBySectionRef.current[effectiveSection] = window.scrollY;
    }
    if (navigation) navigation.changeSection(next);
    else setActiveSection(next);
    if (typeof window !== "undefined") {
      const targetY = scrollBySectionRef.current[next] ?? 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, behavior: "instant" });
      });
    }
  }

  const hasFilters =
    vm.activeFilterCount > 0 || vm.filters.query.trim().length > 0;
  const activeSortLabel =
    vm.availableSortOptions.find((o) => o.value === vm.filters.sort)?.label ??
    "Name A–Z";

  const activeDetailsCustomer = detailsAccountId
    ? (vm.allCustomers.find((c) => c.accountId === detailsAccountId) ?? null)
    : null;

  function openCustomerDetails(
    item: CustomerViewItem,
    tab?: CustomerDetailsTab,
  ) {
    savedDirectoryScrollRef.current =
      typeof window !== "undefined" ? window.scrollY : 0;
    if (tab) {
      setDetailsTabByAccount((prev) => ({
        ...prev,
        [item.customer.accountId]: tab,
      }));
    }
    if (navigation) navigation.openDetails(item.customer.accountId);
    else setPreviewAccountId(item.customer.accountId);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function openCustomerRecordDetails(
    customer: CustomerRecord,
    tab?: CustomerDetailsTab,
  ) {
    const match = vm.allViewItems.find(
      (i) => i.customer.accountId === customer.accountId,
    );
    if (match) {
      openCustomerDetails(match, tab);
    }
  }

  function backToDirectory() {
    if (navigation) navigation.closeDetails();
    else setPreviewAccountId(null);
    const savedY = savedDirectoryScrollRef.current;
    if (typeof window !== "undefined") {
      requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, behavior: "instant" });
      });
    }
  }

  function openCreateForm() {
    setFormState({ open: true, mode: "create", customer: null });
  }

  function openEditForm(item: CustomerViewItem) {
    setFormState({ open: true, mode: "edit", customer: item.customer });
  }

  function openReceivePayment(
    accountId: string | null = null,
    billId: string | null = null,
  ) {
    if (!isOwner) return;
    if (hideFinancialAmounts) {
      vm.showToast("Show amounts to receive a payment.");
      return;
    }
    setPaymentSheetState({ open: true, accountId, billId });
  }

  function handleViewExistingFromDuplicate(customer: CustomerRecord) {
    const match = vm.allViewItems.find(
      (item) => item.customer.accountId === customer.accountId,
    );
    if (match) openCustomerDetails(match);
  }

  const toastNode = vm.toastMessage && (
    <div
      role="status"
      aria-live="polite"
      data-testid="customers-toast"
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-2 rounded-lg bg-secondary px-4 py-2.5 text-[13px] font-medium text-fg-inverse shadow-md"
    >
      <span className="truncate">{vm.toastMessage}</span>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={vm.clearToast}
        className="ds-focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-white/80 hover:bg-white/10"
      >
        <X size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );

  const actionCanReceivePayment =
    isOwner &&
    Boolean(actionItem?.financial && actionItem.financial.outstandingPaise > 0);

  const hasAnyOutstandingCustomer =
    isOwner &&
    vm.allViewItems.some(
      (item) => item.financial && item.financial.outstandingPaise > 0,
    );

  const sharedOverlays = (
    <>
      <CustomerForm
        open={formState.open}
        mode={formState.mode}
        editingCustomer={formState.customer}
        typeLocked={
          formState.mode === "edit" && formState.customer
            ? vm.hasTransactions(formState.customer.accountId)
            : false
        }
        existingCustomers={vm.allCustomers}
        onClose={() =>
          setFormState({ open: false, mode: "create", customer: null })
        }
        onSave={(values) => {
          if (formState.mode === "edit" && formState.customer) {
            return vm.updateCustomer(formState.customer.accountId, values);
          }
          return vm.createCustomer(values);
        }}
        onViewExisting={handleViewExistingFromDuplicate}
      />

      <CustomerQuickView
        item={quickViewItem}
        role={role}
        open={Boolean(quickViewItem)}
        hideAmounts={hideFinancialAmounts}
        onClose={() => setQuickViewItem(null)}
        onEdit={openEditForm}
        onCopyPhone={(phone) => void vm.copyPhoneNumber(phone)}
        onReceivePayment={
          isOwner
            ? (item) => openReceivePayment(item.customer.accountId)
            : undefined
        }
      />

      <CustomerActionMenu
        item={actionItem}
        open={Boolean(actionItem)}
        canReceivePayment={actionCanReceivePayment}
        onClose={() => setActionItem(null)}
        onQuickView={setQuickViewItem}
        onEdit={openEditForm}
        onCopyPhone={(phone) => void vm.copyPhoneNumber(phone)}
        onReceivePayment={
          isOwner
            ? (item) => openReceivePayment(item.customer.accountId)
            : undefined
        }
        onRequestArchive={setArchiveItem}
        onRestore={(item) => vm.restoreCustomer(item.customer.accountId)}
      />

      <CustomerArchiveDialog
        item={archiveItem}
        role={role}
        open={Boolean(archiveItem)}
        hideAmounts={hideFinancialAmounts}
        onCancel={() => setArchiveItem(null)}
        onConfirm={(accountId) => {
          vm.archiveCustomer(accountId);
          setArchiveItem(null);
        }}
      />

      {isOwner && (
        <>
          <ReceivePaymentSheet
            open={paymentSheetState.open}
            initialAccountId={paymentSheetState.accountId}
            initialBillId={paymentSheetState.billId}
            allViewItems={vm.allViewItems}
            ledgerDataset={vm.ledgerDataset}
            onClose={() =>
              setPaymentSheetState({
                open: false,
                accountId: null,
                billId: null,
              })
            }
            onRecordPayment={vm.recordPayment}
            onViewReceipt={(rcp) => {
              setPaymentSheetState({
                open: false,
                accountId: null,
                billId: null,
              });
              setViewingReceipt(rcp);
            }}
            onViewLedger={(accountId) => {
              setPaymentSheetState({
                open: false,
                accountId: null,
                billId: null,
              });
              const target = vm.allViewItems.find(
                (i) => i.customer.accountId === accountId,
              );
              if (target) {
                openCustomerDetails(target, "ledger");
              }
            }}
          />

          <ReceiptDetailsSheet
            receipt={viewingReceipt}
            open={Boolean(viewingReceipt)}
            hideAmounts={hideFinancialAmounts}
            onClose={() => setViewingReceipt(null)}
          />
        </>
      )}
      {toastNode}
    </>
  );

  if (activeDetailsCustomer) {
    const viewItem = vm.allViewItems.find(
      (i) => i.customer.accountId === activeDetailsCustomer.accountId,
    );
    return (
      <>
        <CustomerDetailsPage
          key={`${activeDetailsCustomer.accountId}-${detailsTabByAccount[activeDetailsCustomer.accountId] ?? "overview"}`}
          customer={activeDetailsCustomer}
          role={role}
          ledgerDataset={vm.ledgerDataset}
          hideAmounts={hideFinancialAmounts}
          initialTab={
            detailsTabByAccount[activeDetailsCustomer.accountId] ?? "overview"
          }
          onTabChange={(tab) =>
            setDetailsTabByAccount((prev) => ({
              ...prev,
              [activeDetailsCustomer.accountId]: tab,
            }))
          }
          onBack={backToDirectory}
          onEdit={(cust) =>
            setFormState({ open: true, mode: "edit", customer: cust })
          }
          onOpenMoreActions={() => {
            if (viewItem) setActionItem(viewItem);
          }}
          onCopyPhone={(phone) => void vm.copyPhoneNumber(phone)}
          onAddOpeningBalance={vm.addOpeningBalance}
          onReceivePayment={
            isOwner
              ? (opts) =>
                  openReceivePayment(
                    activeDetailsCustomer.accountId,
                    opts?.billId ?? null,
                  )
              : undefined
          }
        />
        {sharedOverlays}
      </>
    );
  }

  const sectionNavNode = isOwner && (
    <nav
      aria-label="Customer module sections"
      data-testid="customer-module-nav"
      className="mx-auto mb-3.5 flex w-full max-w-6xl gap-1 overflow-x-auto border-b border-edge-default pb-px"
    >
      {(
        [
          ["customers", "Customers"],
          ["outstanding", "Outstanding"],
          ["collections", "Collections"],
        ] as const
      ).map(([id, label]) => {
        const selected = effectiveSection === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={selected ? "page" : undefined}
            data-testid={`module-nav-${id}`}
            onClick={() => !selected && switchSection(id)}
            className={[
              "ds-focus-ring inline-flex min-h-touch flex-1 items-center justify-center border-b-2 px-1 text-[13px] sm:flex-none sm:px-4 sm:text-[14px] font-semibold whitespace-nowrap transition-colors",
              selected
                ? "border-brand-primary text-fg-brand"
                : "border-transparent text-fg-secondary hover:text-fg-primary",
            ].join(" ")}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );

  if (effectiveSection === "outstanding" && isOwner && ownerAnalytics) {
    return (
      <>
        {sectionNavNode}
        <OutstandingPage
          customers={vm.allCustomers}
          financialsByAccount={ownerAnalytics.financialsByAccount}
          agingReport={ownerAnalytics.agingReport}
          reconciliation={ownerAnalytics.reconciliation}
          todayCollections={ownerAnalytics.collectionsOverview.today}
          monthCollections={ownerAnalytics.collectionsOverview.thisMonth}
          hideAmounts={hideFinancialAmounts}
          filters={outstandingFilters}
          onChangeFilters={setOutstandingFilters}
          onOpenCustomer={openCustomerRecordDetails}
          onReceivePayment={(accountId) => openReceivePayment(accountId, null)}
        />
        {sharedOverlays}
      </>
    );
  }

  if (effectiveSection === "collections" && isOwner) {
    return (
      <>
        {sectionNavNode}
        <CollectionsPage
          customers={vm.allCustomers}
          receipts={vm.ledgerDataset.receipts}
          hideAmounts={hideFinancialAmounts}
          filters={collectionsFilters}
          onChangeFilters={setCollectionsFilters}
          onOpenReceipt={(rcp) => setViewingReceipt(rcp)}
          onOpenCustomer={openCustomerRecordDetails}
          onReceivePayment={() => openReceivePayment(null, null)}
        />
        {sharedOverlays}
      </>
    );
  }

  return (
    <>
      {sectionNavNode}
      <div
        data-testid="customers-page"
        className="mx-auto flex w-full max-w-6xl flex-col gap-3.5"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary sm:text-[24px]">
              Customers
            </h1>
            <p className="text-[13px] text-fg-secondary">
              Manage wholesale and retail customer accounts
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto max-sm:[&>button]:flex-1 max-sm:[&>button]:px-1 max-sm:[&>button]:text-[13px] max-[380px]:[&_svg]:hidden max-[380px]:[&>button]:gap-0">
            {isOwner && hasAnyOutstandingCustomer && (
              <Button
                variant="outline"
                data-testid="directory-receive-payment"
                leadingIcon={<Banknote aria-hidden="true" />}
                onClick={() => openReceivePayment(null, null)}
              >
                Receive Payment
              </Button>
            )}
            <Button
              variant="primary"
              data-testid="add-customer-button"
              leadingIcon={<Plus aria-hidden="true" />}
              onClick={openCreateForm}
              className="shrink-0"
            >
              Add Customer
            </Button>
          </div>
        </div>

        {/* Compact Summary Strip */}
        <CustomerSummaryStrip
          summary={vm.summary}
          role={role}
          hideAmounts={hideFinancialAmounts}
        />

        {/* Search + Filter / Sort Controls */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <CustomerSearch
              value={vm.filters.query}
              onChange={vm.setQuery}
              className="min-w-0 flex-1"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="customers-filter-button"
                onClick={() => setSheetMode("filter")}
                className={[
                  "ds-focus-ring inline-flex min-h-touch flex-1 items-center justify-center gap-1.5 rounded-md border px-3 text-[13px] font-semibold transition-colors sm:flex-none",
                  vm.activeFilterCount > 0
                    ? "border-brand-primary-border bg-brand-primary-soft/70 text-fg-brand"
                    : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                ].join(" ")}
              >
                <SlidersHorizontal
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>Filter</span>
                {vm.activeFilterCount > 0 && (
                  <span className="ds-numeric inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-fg-inverse">
                    {vm.activeFilterCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="customers-sort-button"
                onClick={() => setSheetMode("sort")}
                className="ds-focus-ring inline-flex min-h-touch flex-1 items-center justify-center gap-1.5 rounded-md border border-edge-default bg-surface px-3 text-[13px] font-semibold text-fg-primary hover:bg-surface-subtle sm:flex-none"
              >
                <ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />
                <span className="truncate">{activeSortLabel}</span>
              </button>
            </div>
          </div>

          {/* Quick Active / Archived + Type Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {(
              [
                ["active", "Active"],
                ["archived", "Archived"],
              ] as const
            ).map(([statusVal, label]) => (
              <button
                key={statusVal}
                type="button"
                aria-pressed={vm.filters.status === statusVal}
                data-testid={`quick-status-${statusVal}`}
                onClick={() => vm.setStatusFilter(statusVal)}
                className={[
                  "ds-focus-ring inline-flex min-h-touch shrink-0 items-center rounded-full border px-3.5 text-[13px] font-semibold",
                  vm.filters.status === statusVal
                    ? "border-secondary bg-secondary text-fg-inverse"
                    : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                ].join(" ")}
              >
                {label}
              </button>
            ))}

            <span
              aria-hidden="true"
              className="h-5 w-px shrink-0 bg-edge-default"
            />

            {(
              [
                ["all", "All"],
                ["wholesale", "Wholesale"],
                ["retail", "Retail"],
              ] as const
            ).map(([typeVal, label]) => (
              <button
                key={typeVal}
                type="button"
                aria-pressed={vm.filters.type === typeVal}
                data-testid={`quick-type-${typeVal}`}
                onClick={() => vm.setTypeFilter(typeVal)}
                className={[
                  "ds-focus-ring inline-flex min-h-touch shrink-0 items-center rounded-full border px-3.5 text-[13px] font-semibold",
                  vm.filters.type === typeVal
                    ? "border-brand-primary bg-brand-primary text-fg-inverse"
                    : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                ].join(" ")}
              >
                {label}
              </button>
            ))}

            {hasFilters && (
              <button
                type="button"
                data-testid="customers-clear-filters"
                onClick={vm.clearFilters}
                className="ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
              >
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Result Count Line */}
          <div className="flex items-center justify-between gap-2 text-[12px] text-fg-muted">
            <span data-testid="customers-result-count" className="ds-numeric">
              Showing {vm.filteredItems.length}{" "}
              {vm.filteredItems.length === 1 ? "customer" : "customers"}
              {vm.filters.status === "archived" ? " (archived)" : ""}
            </span>
            {role === "owner" && vm.filters.balance !== "all" && (
              <span className="font-medium text-fg-brand">
                Balance filter: {vm.filters.balance.replace("_", " ")}
              </span>
            )}
          </div>
        </div>

        {/* Directory Content */}
        {vm.allCustomers.length === 0 ? (
          <CustomerEmptyState variant="empty" onAddCustomer={openCreateForm} />
        ) : vm.filteredItems.length === 0 ? (
          <CustomerEmptyState
            variant="no-matches"
            query={vm.filters.query}
            hasActiveFilters={hasFilters}
            onAddCustomer={openCreateForm}
            onClearFilters={vm.clearFilters}
          />
        ) : (
          <>
            {/* Mobile / Tablet Card List */}
            <div
              data-testid="customers-mobile-list"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:hidden"
            >
              {vm.filteredItems.map((item) => (
                <CustomerCard
                  key={item.customer.accountId}
                  item={item}
                  role={role}
                  searchQuery={vm.filters.query}
                  hideAmounts={hideFinancialAmounts}
                  onQuickView={openCustomerDetails}
                  onOpenActions={setActionItem}
                />
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block">
              <CustomerTable
                items={vm.filteredItems}
                role={role}
                searchQuery={vm.filters.query}
                hideAmounts={hideFinancialAmounts}
                onQuickView={openCustomerDetails}
                onOpenActions={setActionItem}
              />
            </div>
          </>
        )}

        <CustomerFilterSortSheet
          open={sheetMode !== null}
          mode={sheetMode ?? "filter"}
          role={role}
          filters={vm.filters}
          onClose={() => setSheetMode(null)}
          onChangeType={vm.setTypeFilter}
          onChangeStatus={vm.setStatusFilter}
          onChangeBalance={vm.setBalanceFilter}
          onChangeSort={vm.setSort}
          onClearAll={vm.clearFilters}
        />

        {sharedOverlays}
      </div>
    </>
  );
}
