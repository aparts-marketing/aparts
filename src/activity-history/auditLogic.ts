import type {
  AuditEvent,
  AuditFilters,
  AuditStaffOption,
  UserRole,
} from "./types.ts";

export const DEFAULT_AUDIT_FILTERS: AuditFilters = {
  query: "",
  staffId: "all",
  module: "all",
  action: "all",
  sensitiveOnly: false,
  datePreset: "all",
  customStart: "",
  customEnd: "",
  sortOrder: "newest",
};

const SECRET_KEY_PATTERN =
  /(password|passwd|pin|token|secret|api[_-]?key|auth|cookie|credential)/i;

/**
 * Strips any forbidden secret keys/values before displaying or exporting audit data.
 */
export function redactSecretFields<T extends Record<string, unknown>>(
  input: T,
): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (SECRET_KEY_PATTERN.test(key)) {
      safe[key] = "[REDACTED]";
    } else {
      safe[key] = value;
    }
  }
  return safe;
}

/** Owner-only audit access policy aligned with PERMISSIONS.md. */
export function canViewAuditLogs(role: UserRole): boolean {
  return role === "owner";
}

export function canViewEventFinancials(role: UserRole): boolean {
  return role === "owner";
}

/** Deduplicates events strictly by unique `id` and `eventKey`. */
export function deduplicateAuditEvents(
  events: readonly AuditEvent[],
): AuditEvent[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const out: AuditEvent[] = [];
  for (const ev of events) {
    if (seenIds.has(ev.id) || seenKeys.has(ev.eventKey)) continue;
    seenIds.add(ev.id);
    seenKeys.add(ev.eventKey);
    out.push(ev);
  }
  return out;
}

function parseYmdUtc(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map((n) => Number.parseInt(n, 10));
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function formatYmdUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysYmd(ymd: string, delta: number): string {
  const dt = parseYmdUtc(ymd);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatYmdUtc(dt);
}

export function resolveAuditDateRange(
  filters: Pick<AuditFilters, "datePreset" | "customStart" | "customEnd">,
  referenceToday: string,
): { startDate: string; endDate: string } {
  switch (filters.datePreset) {
    case "today":
      return { startDate: referenceToday, endDate: referenceToday };
    case "yesterday": {
      const y = addDaysYmd(referenceToday, -1);
      return { startDate: y, endDate: y };
    }
    case "last_7_days":
      return {
        startDate: addDaysYmd(referenceToday, -6),
        endDate: referenceToday,
      };
    case "this_month": {
      const dt = parseYmdUtc(referenceToday);
      const first = formatYmdUtc(
        new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), 1)),
      );
      return { startDate: first, endDate: referenceToday };
    }
    case "custom":
      return {
        startDate: filters.customStart || "",
        endDate: filters.customEnd || "",
      };
    default:
      return { startDate: "", endDate: "" };
  }
}

export function filterAndSortAuditEvents(
  events: readonly AuditEvent[],
  filters: AuditFilters,
  referenceToday: string,
  role: UserRole,
): AuditEvent[] {
  // Enforce RBAC strictly in search/filter layer (not just hidden in UI)
  if (!canViewAuditLogs(role)) return [];

  const deduped = deduplicateAuditEvents(events);
  const { startDate, endDate } = resolveAuditDateRange(filters, referenceToday);
  const q = filters.query.trim().toLowerCase();

  const filtered = deduped.filter((ev) => {
    if (filters.staffId !== "all" && ev.staffId !== filters.staffId)
      return false;
    if (filters.module !== "all" && ev.module !== filters.module) return false;
    if (filters.action !== "all" && ev.action !== filters.action) return false;
    if (filters.sensitiveOnly && !ev.isSensitive) return false;
    if (startDate && ev.date < startDate) return false;
    if (endDate && ev.date > endDate) return false;
    if (!q) return true;
    return (
      ev.id.toLowerCase().includes(q) ||
      ev.staffName.toLowerCase().includes(q) ||
      ev.entityName.toLowerCase().includes(q) ||
      (ev.entitySku?.toLowerCase().includes(q) ?? false) ||
      ev.reference.toLowerCase().includes(q) ||
      ev.summary.toLowerCase().includes(q) ||
      (ev.reason?.toLowerCase().includes(q) ?? false)
    );
  });

  return filtered.sort((a, b) =>
    filters.sortOrder === "newest"
      ? b.timestampIso.localeCompare(a.timestampIso)
      : a.timestampIso.localeCompare(b.timestampIso),
  );
}

export function computeAuditSummary(
  events: readonly AuditEvent[],
  referenceToday: string,
) {
  const deduped = deduplicateAuditEvents(events);
  const todayEvents = deduped.filter((e) => e.date === referenceToday);
  const activeStaff = new Set(
    deduped.filter((e) => e.staffRole !== "system").map((e) => e.staffId),
  );
  const stockChanges = deduped.filter(
    (e) =>
      e.action === "opening_stock" ||
      e.action === "stock_adjustment" ||
      e.action === "damaged_stock" ||
      e.action === "goods_received",
  );
  const sensitiveActions = deduped.filter((e) => e.isSensitive);

  return {
    todayCount: todayEvents.length,
    activeStaffCount: activeStaff.size,
    stockChangesCount: stockChanges.length,
    sensitiveCount: sensitiveActions.length,
  };
}

export function extractStaffOptions(
  events: readonly AuditEvent[],
): AuditStaffOption[] {
  const map = new Map<string, AuditStaffOption>();
  for (const ev of events) {
    if (!map.has(ev.staffId)) {
      map.set(ev.staffId, {
        id: ev.staffId,
        name: ev.staffName,
        role: ev.staffRole,
      });
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export interface AuditDateGroup {
  date: string;
  label: string;
  events: AuditEvent[];
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDateHeading(date: string, referenceToday: string): string {
  if (date === referenceToday) return "Today";
  if (date === addDaysYmd(referenceToday, -1)) return "Yesterday";
  const [y, m, d] = date.split("-");
  const monthIdx = Math.max(0, Math.min(11, Number.parseInt(m ?? "1", 10) - 1));
  return `${Number.parseInt(d ?? "1", 10)} ${SHORT_MONTHS[monthIdx]} ${y}`;
}

export function groupEventsByDate(
  events: readonly AuditEvent[],
  referenceToday: string,
): AuditDateGroup[] {
  const groups = new Map<string, AuditDateGroup>();
  for (const ev of events) {
    let group = groups.get(ev.date);
    if (!group) {
      group = {
        date: ev.date,
        label: formatDateHeading(ev.date, referenceToday),
        events: [],
      };
      groups.set(ev.date, group);
    }
    group.events.push(ev);
  }
  return [...groups.values()];
}

export function getStaffInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
