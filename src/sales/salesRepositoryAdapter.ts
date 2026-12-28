import { createSampleInvoices } from "./sampleSalesData.ts";
import type {
  PostedInvoiceRecord,
  SalesLoadResult,
  SalesPreviewOverlayState,
  SalesRepositoryAdapter,
} from "./types.ts";

/** Expected isolated storage key for posted Phase 12 bills when integrated. */
export const PHASE_12_POSTED_SALES_KEY = "aparts.billing.postedSales.v1";

/** Isolated overlay storage for preview payment collections & cancellations (never overwrites posted snapshots). */
export const SALES_PREVIEW_OVERLAY_KEY = "aparts.sales.previewOverlay.v1";

export function createEmptyOverlayState(): SalesPreviewOverlayState {
  return {
    additionalPayments: {},
    cancellations: {},
    processedOperationIds: [],
    nextReceiptSeq: 1001,
  };
}

function isValidPostedInvoice(item: unknown): item is PostedInvoiceRecord {
  if (!item || typeof item !== "object") return false;
  const rec = item as Partial<PostedInvoiceRecord>;
  return (
    typeof rec.id === "string" &&
    typeof rec.invoiceNumber === "string" &&
    typeof rec.timestamp === "string" &&
    typeof rec.grandTotalPaise === "number" &&
    Array.isArray(rec.items) &&
    Array.isArray(rec.payments)
  );
}

/**
 * Loads real posted Phase 12 invoices when available via an injected adapter
 * or `aparts.billing.postedSales.v1`. Only falls back to clearly separated
 * sample invoices when Phase 12 posted sales are unavailable — never mixes both.
 */
export async function loadSalesInvoices(
  injectedAdapter?: SalesRepositoryAdapter,
): Promise<SalesLoadResult> {
  if (injectedAdapter) {
    try {
      const res = await injectedAdapter.loadPostedSales();
      return {
        source: "injected",
        invoices: res.invoices,
        error: res.error,
      };
    } catch {
      return {
        source: "injected",
        invoices: [],
        error: "Unable to load posted sales from the Billing repository.",
      };
    }
  }

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(PHASE_12_POSTED_SALES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.every(isValidPostedInvoice)) {
          return {
            source: "phase12",
            invoices: parsed,
          };
        }
      }
    } catch {
      return {
        source: "phase12",
        invoices: [],
        error: "Stored Phase 12 sales data could not be read.",
      };
    }
  }

  return {
    source: "sample",
    invoices: createSampleInvoices(),
  };
}

export function loadSalesOverlay(): SalesPreviewOverlayState {
  if (typeof window === "undefined") return createEmptyOverlayState();
  try {
    const raw = window.localStorage.getItem(SALES_PREVIEW_OVERLAY_KEY);
    if (!raw) return createEmptyOverlayState();
    const parsed = JSON.parse(raw) as Partial<SalesPreviewOverlayState>;
    if (!parsed || typeof parsed !== "object") {
      return createEmptyOverlayState();
    }
    return {
      additionalPayments:
        parsed.additionalPayments && typeof parsed.additionalPayments === "object"
          ? parsed.additionalPayments
          : {},
      cancellations:
        parsed.cancellations && typeof parsed.cancellations === "object"
          ? parsed.cancellations
          : {},
      processedOperationIds: Array.isArray(parsed.processedOperationIds)
        ? parsed.processedOperationIds
        : [],
      nextReceiptSeq:
        typeof parsed.nextReceiptSeq === "number" ? parsed.nextReceiptSeq : 1001,
    };
  } catch {
    return createEmptyOverlayState();
  }
}

export function saveSalesOverlay(
  overlay: SalesPreviewOverlayState,
): { ok: boolean; error?: string } {
  if (typeof window === "undefined") return { ok: true };
  try {
    window.localStorage.setItem(
      SALES_PREVIEW_OVERLAY_KEY,
      JSON.stringify(overlay),
    );
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Device storage full. Payment could not be saved locally.",
    };
  }
}

export function createSalesOperationId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
