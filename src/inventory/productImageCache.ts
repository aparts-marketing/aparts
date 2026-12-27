/**
 * Recommended thumbnail target dimensions (CSS × high-DPI mobile factor).
 * Full-resolution images should only be fetched when opening ProductImageViewer.
 */
export const IMAGE_THUMBNAIL_TARGETS = {
  list: { minPx: 160, maxPx: 240 },
  grid: { minPx: 320, maxPx: 480 },
} as const;

export const MAX_OBJECT_URL_CACHE_ENTRIES = 120;

export interface ObjectUrlCacheEntry {
  url: string;
  refCount: number;
  version: number;
}

export interface ObjectUrlApi {
  createObjectURL: (blob: Blob) => string;
  revokeObjectURL: (url: string) => void;
}

/**
 * Bounded, ref-counted object-URL cache for locally stored product Blob photos.
 *
 * - Deduplicates object URLs per cache key + version (never creates duplicates).
 * - Invalidates stale URLs automatically when a product photo version changes.
 * - Evicts unreferenced least-recently-used entries once capacity is exceeded.
 * - Never leaves unlimited blob URLs pinned in memory on low-RAM mobile devices.
 */
export class ProductObjectUrlCache {
  private readonly entries = new Map<string, ObjectUrlCacheEntry>();
  private readonly maxEntries: number;
  private readonly urlApi: ObjectUrlApi;

  constructor(
    maxEntries = MAX_OBJECT_URL_CACHE_ENTRIES,
    urlApi: ObjectUrlApi = globalThis.URL,
  ) {
    this.maxEntries = Math.max(1, maxEntries);
    this.urlApi = urlApi;
  }

  get size(): number {
    return this.entries.size;
  }

  acquire(key: string, blob: Blob, version = 1): string {
    const existing = this.entries.get(key);
    if (existing && existing.version === version) {
      // Refresh LRU position.
      this.entries.delete(key);
      existing.refCount += 1;
      this.entries.set(key, existing);
      return existing.url;
    }

    // Invalidate outdated version if unreferenced (otherwise revoke on final release).
    if (existing && existing.version !== version) {
      this.entries.delete(key);
      if (existing.refCount <= 0) {
        this.urlApi.revokeObjectURL(existing.url);
      }
    }

    const url = this.urlApi.createObjectURL(blob);
    this.entries.set(key, { url, refCount: 1, version });
    this.evictIfNeeded();
    return url;
  }

  release(key: string, url?: string): void {
    const existing = this.entries.get(key);
    if (!existing) {
      // Release orphaned URL invalidated while still mounted.
      if (url) {
        this.urlApi.revokeObjectURL(url);
      }
      return;
    }
    if (url && existing.url !== url) {
      // Caller held an older superseded URL.
      this.urlApi.revokeObjectURL(url);
      return;
    }

    existing.refCount = Math.max(0, existing.refCount - 1);
    this.evictIfNeeded();
  }

  invalidate(key: string): void {
    const existing = this.entries.get(key);
    if (!existing) return;
    this.entries.delete(key);
    if (existing.refCount <= 0) {
      this.urlApi.revokeObjectURL(existing.url);
    }
  }

  clear(): void {
    for (const entry of this.entries.values()) {
      this.urlApi.revokeObjectURL(entry.url);
    }
    this.entries.clear();
  }

  private evictIfNeeded(): void {
    if (this.entries.size <= this.maxEntries) return;
    for (const [key, entry] of this.entries) {
      if (this.entries.size <= this.maxEntries) break;
      if (entry.refCount === 0) {
        this.entries.delete(key);
        this.urlApi.revokeObjectURL(entry.url);
      }
    }
  }
}

export const sharedProductObjectUrlCache = new ProductObjectUrlCache();
