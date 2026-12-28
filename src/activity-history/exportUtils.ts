import {
  AUDIT_ACTION_LABELS,
  AUDIT_DATE_PRESET_LABELS,
  AUDIT_MODULE_LABELS,
  type AuditEvent,
  type AuditFilters,
} from "./types.ts";

/** Protects spreadsheet exports from CSV formula injection (CWE-1236). */
export function sanitizeAuditCsvFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function escapeCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  const str = sanitizeAuditCsvFormula(String(raw));
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAuditExportCsv(params: {
  events: readonly AuditEvent[];
  filters: AuditFilters;
  maskedFinancials: boolean;
  isDemoData: boolean;
  generatedAtIso?: string;
}): string {
  const {
    events,
    filters,
    maskedFinancials,
    isDemoData,
    generatedAtIso = new Date().toISOString(),
  } = params;

  const filterSummary = [
    `Date: ${AUDIT_DATE_PRESET_LABELS[filters.datePreset]}`,
    filters.module !== "all"
      ? `Module: ${AUDIT_MODULE_LABELS[filters.module]}`
      : null,
    filters.staffId !== "all" ? `Staff ID: ${filters.staffId}` : null,
    filters.sensitiveOnly ? "Sensitive Only: Yes" : null,
    filters.query.trim() ? `Search: ${filters.query.trim()}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const headers = [
    "Activity ID",
    "Date",
    "Time",
    "Staff",
    "Role",
    "Module",
    "Action",
    "Entity",
    "Reference",
    "Summary",
    "Reason",
    "Sensitive",
  ];

  const rows = events.map((ev) => {
    const safeSummary =
      maskedFinancials && ev.containsSensitiveFinancials
        ? "Financial details masked"
        : ev.summary;
    return [
      ev.id,
      ev.date,
      ev.timeLabel,
      ev.staffName,
      ev.staffRole,
      AUDIT_MODULE_LABELS[ev.module],
      AUDIT_ACTION_LABELS[ev.action],
      ev.entityName,
      ev.reference,
      safeSummary,
      ev.reason ?? "",
      ev.isSensitive ? "Yes" : "No",
    ];
  });

  const lines = [
    ["APARTS Marketing", isDemoData ? "DEMO AUDIT LOG" : "AUDIT LOG"]
      .map(escapeCell)
      .join(","),
    ["Applied Filters", filterSummary].map(escapeCell).join(","),
    ["Generated", generatedAtIso].map(escapeCell).join(","),
    [
      "Notice",
      "Browser prototype log — not server-verified tamper-proof audit storage.",
    ]
      .map(escapeCell)
      .join(","),
    "",
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ];

  return "\uFEFF" + lines.join("\r\n");
}

export function downloadAuditCsv(
  filename: string,
  csvContent: string,
): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeName.endsWith(".csv") ? safeName : `${safeName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
