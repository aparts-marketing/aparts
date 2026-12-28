import type {
  PurchaseDraftRecord,
  PurchaseDraftRepository,
} from "../types/purchase.ts";
import {
  generateInternalPurchaseRef,
  getTodayIstIsoDate,
} from "../utils/purchaseCalculations.ts";

/**
 * Dedicated namespaced localStorage key strictly for isolated preview purchase drafts.
 * NEVER stores Base64 photographs, shared Dexie records, or finalized ledger transactions.
 */
export const PURCHASE_DRAFTS_STORAGE_KEY = "aparts.preview.purchaseDrafts.v1";

/**
 * Session-only in-memory preview blob URL map for inline-created product photos.
 * Never persisted as Base64 into localStorage.
 */
const previewPhotoUrlStore = new Map<string, string>();

export function registerPreviewProductPhotoUrl(sku: string, url: string): void {
  previewPhotoUrlStore.set(sku.toUpperCase(), url);
}

export function getPreviewProductPhotoUrl(sku: string): string | undefined {
  return previewPhotoUrlStore.get(sku.toUpperCase());
}

function createDraftId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `pdraft-${crypto.randomUUID()}`;
  }
  return `pdraft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyPurchaseDraft(options?: {
  supplierId?: string;
  supplierName?: string;
}): PurchaseDraftRecord {
  const nowIso = new Date().toISOString();
  return {
    id: createDraftId(),
    internalRef: generateInternalPurchaseRef(),
    status: "draft",
    supplierId: options?.supplierId ?? "",
    supplierName: options?.supplierName ?? "",
    billNumber: "",
    billDate: getTodayIstIsoDate(),
    items: [],
    transportation: {
      payeeType: "none",
      amountInput: "",
      carrierName: "",
      carrierPhone: "",
      notes: "",
    },
    notes: "",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function cloneDraft(draft: PurchaseDraftRecord): PurchaseDraftRecord {
  return {
    ...draft,
    items: draft.items.map((item) => ({ ...item })),
    transportation: { ...draft.transportation },
  };
}

function sanitizeForStorage(draft: PurchaseDraftRecord): PurchaseDraftRecord {
  // Explicitly strip any accidental Base64 data URLs before writing to localStorage.
  return {
    ...draft,
    items: draft.items.map((item) => ({
      ...item,
      photoIndex: typeof item.photoIndex === "number" ? item.photoIndex : null,
    })),
    transportation: { ...draft.transportation },
  };
}

export class MockPurchaseDraftRepository implements PurchaseDraftRepository {
  private memory: PurchaseDraftRecord[] | null = null;
  private readonly useLocalStorage: boolean;

  constructor(options: { useLocalStorage?: boolean } = {}) {
    this.useLocalStorage =
      options.useLocalStorage ?? typeof window !== "undefined";
  }

  private readAll(): PurchaseDraftRecord[] {
    if (this.memory) {
      return this.memory.map(cloneDraft);
    }
    if (this.useLocalStorage && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(PURCHASE_DRAFTS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            this.memory = parsed.map((d) =>
              cloneDraft(d as PurchaseDraftRecord),
            );
            return this.memory.map(cloneDraft);
          }
        }
      } catch {
        // Gracefully fall back to empty drafts array
      }
    }
    this.memory = [];
    return [];
  }

  private persist(): void {
    if (
      !this.useLocalStorage ||
      !this.memory ||
      typeof window === "undefined"
    ) {
      return;
    }
    try {
      const safe = this.memory.map(sanitizeForStorage);
      window.localStorage.setItem(
        PURCHASE_DRAFTS_STORAGE_KEY,
        JSON.stringify(safe),
      );
    } catch {
      // Ignore quota failures in isolated preview; keep memory intact
    }
  }

  async listDrafts(): Promise<PurchaseDraftRecord[]> {
    return this.readAll().sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  }

  async getDraft(id: string): Promise<PurchaseDraftRecord | null> {
    return this.readAll().find((d) => d.id === id) ?? null;
  }

  async saveDraft(draft: PurchaseDraftRecord): Promise<PurchaseDraftRecord> {
    const all = this.readAll();
    const updated: PurchaseDraftRecord = {
      ...cloneDraft(draft),
      updatedAt: new Date().toISOString(),
    };
    const idx = all.findIndex((d) => d.id === updated.id);
    if (idx >= 0) {
      all[idx] = updated;
    } else {
      all.unshift(updated);
    }
    this.memory = all;
    this.persist();
    return cloneDraft(updated);
  }

  async deleteDraft(id: string): Promise<void> {
    const all = this.readAll().filter((d) => d.id !== id);
    this.memory = all;
    this.persist();
  }

  resetPreviewDrafts(): void {
    this.memory = [];
    if (this.useLocalStorage && typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(PURCHASE_DRAFTS_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    previewPhotoUrlStore.clear();
  }
}

let defaultDraftRepo: MockPurchaseDraftRepository | null = null;

export function getDefaultPurchaseDraftRepository(): MockPurchaseDraftRepository {
  if (!defaultDraftRepo) {
    defaultDraftRepo = new MockPurchaseDraftRepository();
  }
  return defaultDraftRepo;
}
