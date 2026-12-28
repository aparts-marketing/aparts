import {
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  Lock,
  Package,
  Printer,
  Receipt,
  Settings,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Truck,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ApartsLogo } from "../brand";
import { SearchInput, StatusBadge } from "../design-system";
import {
  canViewAuditLogs,
  computeAuditSummary,
  deduplicateAuditEvents,
  DEFAULT_AUDIT_FILTERS,
  extractStaffOptions,
  filterAndSortAuditEvents,
  getStaffInitials,
  groupEventsByDate,
} from "./auditLogic";
import { AuditDetailsSheet } from "./components/AuditDetailsSheet";
import { AuditFilterSheet } from "./components/AuditFilterSheet";
import { buildAuditExportCsv, downloadAuditCsv } from "./exportUtils";
import { DEMO_AUDIT_EVENTS, DEMO_AUDIT_TODAY } from "./sampleData";
import {
  AUDIT_ACTION_LABELS,
  AUDIT_DATE_PRESET_LABELS,
  AUDIT_MODULE_LABELS,
  type ActivityHistoryAdapters,
  type AuditEvent,
  type AuditFilters,
  type AuditModule,
  type UserRole,
} from "./types";

export interface ActivityHistoryPageProps extends ActivityHistoryAdapters {
  role?: UserRole;
  initialHideFinancials?: boolean;
  onPrivacyChange?: (hidden: boolean) => void;
  onBack?: () => void;
}

const MODULE_ICONS: Record<AuditModule, typeof Package> = {
  inventory: Package,
  billing_sales: Receipt,
  customers_payments: Users,
  suppliers_purchases: Truck,
  staff_security: Shield,
  system: Settings,
};

export function ActivityHistoryPage({
  role = "owner",
  initialHideFinancials = false,
  onPrivacyChange,
  events = DEMO_AUDIT_EVENTS,
  permissionChangeEvents = [],
  referenceToday = DEMO_AUDIT_TODAY,
  isDemoData = true,
  onNavigateToRecord,
  onBack,
}: ActivityHistoryPageProps) {
  const [filters, setFilters] = useState<AuditFilters>(DEFAULT_AUDIT_FILTERS);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);
  const [hideFinancials, setHideFinancials] = useState(initialHideFinancials);
  const [notice, setNotice] = useState<string | null>(null);

  const combinedEvents = useMemo(
    () =>
      deduplicateAuditEvents([...events, ...permissionChangeEvents]).map(
        (ev) => {
          if (!hideFinancials) return ev;
          // Redact before searching, displaying details or exporting.
          const sensitive =
            ev.containsSensitiveFinancials || ev.summary.includes("₹");
          return {
            ...ev,
            summary: sensitive ? "Financial details hidden" : ev.summary,
            reason: ev.reason?.includes("₹") ? undefined : ev.reason,
            changes: ev.changes.map((c) =>
              c.isFinancialCost ||
              [c.previous, c.updated, c.difference].some((v) =>
                v?.includes("₹"),
              )
                ? {
                    field: c.field,
                    previous: "••••",
                    updated: "••••",
                    isFinancialCost: true,
                  }
                : c,
            ),
          };
        },
      ),
    [events, permissionChangeEvents, hideFinancials],
  );

  const summary = useMemo(
    () => computeAuditSummary(combinedEvents, referenceToday),
    [combinedEvents, referenceToday],
  );

  const staffOptions = useMemo(
    () => extractStaffOptions(combinedEvents),
    [combinedEvents],
  );

  const filteredEvents = useMemo(
    () =>
      filterAndSortAuditEvents(combinedEvents, filters, referenceToday, role),
    [combinedEvents, filters, referenceToday, role],
  );

  const dateGroups = useMemo(
    () => groupEventsByDate(filteredEvents, referenceToday),
    [filteredEvents, referenceToday],
  );

  const activeFilterCount =
    (filters.staffId !== "all" ? 1 : 0) +
    (filters.module !== "all" ? 1 : 0) +
    (filters.sensitiveOnly ? 1 : 0) +
    (filters.datePreset !== "all" ? 1 : 0);

  const handleExportCsv = () => {
    if (!canViewAuditLogs(role)) {
      setNotice("Export blocked: Owner permission required.");
      return;
    }
    const csv = buildAuditExportCsv({
      events: filteredEvents,
      filters,
      maskedFinancials: hideFinancials,
      isDemoData,
    });
    const ok = downloadAuditCsv(`aparts-audit-log-${referenceToday}.csv`, csv);
    setNotice(
      ok
        ? `Exported ${filteredEvents.length} audit events to CSV.`
        : "CSV export unavailable in this environment.",
    );
  };

  if (!canViewAuditLogs(role)) {
    return (
      <div
        data-testid="activity-access-denied"
        className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-16 text-center"
      >
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-bg-subtle text-fg-muted">
          <Lock size={26} />
        </span>
        <h1 className="mt-4 text-[20px] font-bold text-fg-primary">
          Activity History is Owner Only
        </h1>
        <p className="mt-1.5 text-[13px] text-fg-secondary">
          Staff activity records, security events, and audit logs are restricted
          to the shop owner.
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="activity-history-page"
      className="mx-auto flex w-full max-w-5xl flex-col gap-3 py-3 pb-24"
    >
      {/* Print-only Header */}
      <div className="audit-print-header">
        <div>
          <ApartsLogo width={118} />
          <p className="mt-1 text-[16px] font-bold">
            Activity History &amp; Audit Log
          </p>
          <p className="text-[11px]">
            Filter: {AUDIT_DATE_PRESET_LABELS[filters.datePreset]} ·{" "}
            {filteredEvents.length} events
          </p>
        </div>
        <div className="text-right text-[10px]">
          <p className="font-bold uppercase">
            {isDemoData ? "DEMO AUDIT LOG" : "AUDIT LOG"}
          </p>
          <p>
            Generated:{" "}
            {new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
          </p>
        </div>
      </div>

      {/* Compact Header */}
      <header className="no-print flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button
              type="button"
              aria-label="Back"
              onClick={onBack}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
            >
              <ArrowLeft size={20} strokeWidth={2} />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[19px] font-bold leading-6 text-fg-primary sm:text-[20px]">
                Activity History
              </h1>
              {isDemoData && <StatusBadge variant="warning">DEMO</StatusBadge>}
            </div>
            <p className="text-[11px] text-fg-secondary">
              Read-only audit log · {filteredEvents.length} shown
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Export CSV"
            title="Export filtered CSV"
            data-testid="audit-export-csv"
            onClick={handleExportCsv}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-lg border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
          >
            <Download size={18} />
          </button>
          <button
            type="button"
            aria-label="Print or save PDF"
            title="Print / Save as PDF"
            onClick={() => window.print()}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-lg border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
          >
            <Printer size={18} />
          </button>
          <button
            type="button"
            aria-label={
              hideFinancials
                ? "Show financial details"
                : "Hide financial details"
            }
            aria-pressed={hideFinancials}
            onClick={() => {
              setHideFinancials(!hideFinancials);
              onPrivacyChange?.(!hideFinancials);
            }}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-lg border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
          >
            {hideFinancials ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>
        </div>
      </header>

      {notice && (
        <p
          role="status"
          className="no-print rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text"
        >
          {notice}
        </p>
      )}

      {/* Single Compact 4-KPI Summary Panel */}
      <section
        aria-label="Activity summary"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-edge-subtle bg-edge-subtle sm:grid-cols-4"
      >
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Today&apos;s Activities
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-fg-brand">
            {summary.todayCount}
          </p>
        </div>
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Active Staff
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-fg-primary">
            {summary.activeStaffCount}
          </p>
        </div>
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Stock Changes
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-fg-primary">
            {summary.stockChangesCount}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setFilters((prev) => ({
              ...prev,
              sensitiveOnly: !prev.sensitiveOnly,
            }))
          }
          className={[
            "ds-focus-ring bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-subtle",
            filters.sensitiveOnly ? "bg-warning-soft" : "",
          ].join(" ")}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Sensitive Review
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-warning-text">
            {summary.sensitiveCount}
          </p>
        </button>
      </section>

      {/* Search + Filter in One Row */}
      <div className="no-print flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            placeholder="Search staff, product, SKU, reference..."
            value={filters.query}
            onChange={(query) => setFilters((prev) => ({ ...prev, query }))}
            aria-label="Search activity history"
          />
        </div>
        <button
          type="button"
          data-testid="audit-filter-button"
          onClick={() => setFilterSheetOpen(true)}
          className={[
            "ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold",
            activeFilterCount > 0
              ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
              : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
          ].join(" ")}
        >
          <SlidersHorizontal size={15} />
          <span>
            Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </span>
        </button>
      </div>

      {/* Empty State */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-12 text-center">
          <p className="text-[14px] font-semibold text-fg-primary">
            No matching activity records
          </p>
          <p className="mt-1 text-[12px] text-fg-secondary">
            Try clearing search keywords or active filters.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Date-Grouped Compact Timeline (4–6 rows visible) */}
          <div className="flex flex-col gap-3 md:hidden">
            {dateGroups.map((group) => (
              <section key={group.date}>
                <h2 className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.05em] text-fg-muted">
                  {group.label}
                </h2>
                <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
                  {group.events.map((ev) => {
                    const Icon = MODULE_ICONS[ev.module];
                    const masked =
                      hideFinancials && ev.containsSensitiveFinancials;
                    return (
                      <li key={ev.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className="ds-focus-ring flex min-h-[60px] w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-surface-subtle"
                        >
                          <span
                            className={[
                              "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold",
                              ev.isSensitive
                                ? "bg-warning-soft text-warning-text"
                                : "bg-brand-primary-soft text-fg-brand",
                            ].join(" ")}
                          >
                            {ev.isSensitive ? (
                              <ShieldAlert size={16} />
                            ) : (
                              <Icon size={15} />
                            )}
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-[13px] font-bold text-fg-primary">
                                {AUDIT_ACTION_LABELS[ev.action]}
                              </span>
                              <span className="ds-numeric shrink-0 text-[11px] text-fg-muted">
                                {ev.timeLabel}
                              </span>
                            </span>
                            <span className="block truncate text-[12px] text-fg-secondary">
                              {ev.staffName} · {ev.entityName} ({ev.reference})
                            </span>
                            <span className="block truncate text-[11px] text-fg-muted">
                              {masked ? "Financial details hidden" : ev.summary}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          {/* Desktop Responsive Audit Table */}
          <section className="hidden overflow-hidden rounded-xl border border-edge-subtle bg-surface md:block">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-edge-default text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  <th className="px-4 py-2.5">Staff</th>
                  <th className="px-3 py-2.5">Action / Module</th>
                  <th className="px-3 py-2.5">Record &amp; Ref</th>
                  <th className="px-3 py-2.5">Change Summary</th>
                  <th className="px-4 py-2.5 text-right">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle">
                {filteredEvents.map((ev) => {
                  const masked =
                    hideFinancials && ev.containsSensitiveFinancials;
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => setSelectedEvent(ev)}
                      className="cursor-pointer hover:bg-surface-subtle/70"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-bg-subtle text-[10px] font-bold text-fg-primary">
                            {getStaffInitials(ev.staffName)}
                          </span>
                          <span className="font-medium text-fg-primary">
                            {ev.staffName}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-fg-primary">
                            {AUDIT_ACTION_LABELS[ev.action]}
                          </span>
                          {ev.isSensitive && (
                            <StatusBadge variant="warning">
                              Sensitive
                            </StatusBadge>
                          )}
                        </div>
                        <span className="text-[11px] text-fg-muted">
                          {AUDIT_MODULE_LABELS[ev.module]}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-fg-primary">
                          {ev.entityName}
                        </p>
                        <p className="ds-numeric text-[11px] text-fg-muted">
                          {ev.reference}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-[12px] text-fg-secondary">
                        {masked ? "Financial details hidden" : ev.summary}
                      </td>
                      <td className="ds-numeric px-4 py-2.5 text-right text-[12px] text-fg-muted whitespace-nowrap">
                        <p>{ev.date}</p>
                        <p>{ev.timeLabel}</p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}

      <p className="text-center text-[11px] text-fg-muted">
        Demo audit records are read-only. Browser storage is not tamper-proof —
        production requires server-side append-only logging.
      </p>

      <AuditFilterSheet
        open={filterSheetOpen}
        filters={filters}
        staffOptions={staffOptions}
        referenceToday={referenceToday}
        onChange={setFilters}
        onClose={() => setFilterSheetOpen(false)}
      />

      <AuditDetailsSheet
        event={selectedEvent}
        hideFinancials={hideFinancials}
        onClose={() => setSelectedEvent(null)}
        onNavigateToRecord={onNavigateToRecord}
      />
    </div>
  );
}
