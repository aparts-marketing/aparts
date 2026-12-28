import { formatINRPaise, MASKED_AMOUNT } from "../home/CurrencyFormatter.ts";

/**
 * Protects Excel / Sheets exports from formula injection (CWE-1236).
 * Any cell beginning with =, +, -, @, tab, or CR is prefixed with a single quote.
 */
export function sanitizeCsvFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function escapeCsvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  const str = sanitizeCsvFormula(String(raw));
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvExportOptions {
  businessName?: string;
  reportTitle: string;
  periodLabel: string;
  isDemoData?: boolean;
  generatedAtIso?: string;
  headers: readonly string[];
  rows: readonly (readonly (string | number | null | undefined)[])[];
  totalRow?: readonly (string | number | null | undefined)[];
}

/**
 * Builds an Excel-compatible UTF-8 BOM CSV with APARTS metadata header,
 * period label, generation timestamp, optional totals row, and formula-injection guard.
 */
export function buildReportCsv(options: CsvExportOptions): string {
  const {
    businessName = "APARTS Marketing",
    reportTitle,
    periodLabel,
    isDemoData = true,
    generatedAtIso = new Date().toISOString(),
    headers,
    rows,
    totalRow,
  } = options;

  const lines: string[] = [
    [businessName, isDemoData ? "DEMO REPORT" : "REPORT"]
      .map(escapeCsvCell)
      .join(","),
    ["Report", reportTitle].map(escapeCsvCell).join(","),
    ["Period", periodLabel].map(escapeCsvCell).join(","),
    ["Generated", generatedAtIso].map(escapeCsvCell).join(","),
    "",
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];

  if (totalRow) {
    lines.push(totalRow.map(escapeCsvCell).join(","));
  }

  return "\uFEFF" + lines.join("\r\n");
}

export function formatExportMoney(
  paise: number | null,
  masked: boolean,
): string {
  if (paise === null) return "N/A";
  return masked ? MASKED_AMOUNT : formatINRPaise(paise);
}

export function downloadCsvFile(filename: string, csvContent: string): boolean {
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

export function printActiveReport(): void {
  if (typeof window !== "undefined") {
    window.print();
  }
}
