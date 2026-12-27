import { Package } from "lucide-react";
import { useEffect, useState } from "react";
import { sharedProductObjectUrlCache } from "./productImageCache";

export type ProductImageVariant = "list" | "grid" | "preview";

export interface UseProductImageOptions {
  /** Sprite sheet index (0–15), URL string, Blob, or null. */
  source: number | string | Blob | null;
  /** Optional stable cache key (e.g. product SKU) when source is a Blob. */
  cacheKey?: string;
  /** Incremented when a stored photograph is replaced, invalidating stale cache entries. */
  version?: number;
  /** Above-the-fold priority hint (true for initially visible items). */
  priority?: boolean;
}

export interface ResolvedProductImage {
  kind: "sprite" | "url" | "fallback";
  spriteIndex: number;
  src: string | null;
  loading: "eager" | "lazy";
  fetchPriority: "high" | "auto";
  hasError: boolean;
  onError: () => void;
}

/**
 * Reusable image resolution hook (Phase 05.9).
 *
 * - Supports bundled /parts.png sprite indices, standalone URLs, and cached Blob photos.
 * - Reuses sharedProductObjectUrlCache so duplicate object URLs are never created.
 * - Prevents infinite retry loops by remembering per-source failures.
 * - Uses eager + high priority for initially visible items, lazy + async decoding otherwise.
 */
export function useProductImage({
  source,
  cacheKey,
  version = 1,
  priority = false,
}: UseProductImageOptions): ResolvedProductImage {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!(source instanceof Blob) || !cacheKey) {
      setBlobUrl(null);
      return;
    }

    const acquired = sharedProductObjectUrlCache.acquire(
      cacheKey,
      source,
      version,
    );
    setBlobUrl(acquired);

    return () => {
      sharedProductObjectUrlCache.release(cacheKey, acquired);
    };
  }, [source, cacheKey, version]);

  if (typeof source === "number" && source >= 0 && source <= 15) {
    return {
      kind: "sprite",
      spriteIndex: source,
      src: null,
      loading: priority ? "eager" : "lazy",
      fetchPriority: priority ? "high" : "auto",
      hasError: false,
      onError: () => {},
    };
  }

  const candidateSrc =
    source instanceof Blob
      ? blobUrl
      : typeof source === "string"
        ? source.trim()
        : "";

  if (candidateSrc && failedSrc !== candidateSrc) {
    return {
      kind: "url",
      spriteIndex: -1,
      src: candidateSrc,
      loading: priority ? "eager" : "lazy",
      fetchPriority: priority ? "high" : "auto",
      hasError: false,
      onError: () => setFailedSrc(candidateSrc),
    };
  }

  return {
    kind: "fallback",
    spriteIndex: -1,
    src: null,
    loading: "lazy",
    fetchPriority: "auto",
    hasError: Boolean(candidateSrc && failedSrc === candidateSrc),
    onError: () => {},
  };
}

export interface OptimizedProductImageProps {
  source: number | string | Blob | null;
  alt?: string;
  size?: number;
  fluid?: boolean;
  /** Prioritize decoding/loading for initially visible above-the-fold products. */
  priority?: boolean;
  /** Optional responsive srcSet for future uploaded multi-size thumbnails. */
  srcSet?: string;
  /** Optional responsive sizes hint matching the rendered container width. */
  sizes?: string;
  cacheKey?: string;
  version?: number;
  className?: string;
}

/**
 * Reusable optimized spare-part image component with reserved square aspect
 * ratio, async decoding, priority hints, zero layout shift, and single-shot
 * error fallback (never loops retries or breaks scrolling lists).
 */
export function OptimizedProductImage({
  source,
  alt = "",
  size = 48,
  fluid = false,
  priority = false,
  srcSet,
  sizes,
  cacheKey,
  version = 1,
  className,
}: OptimizedProductImageProps) {
  const resolved = useProductImage({ source, cacheKey, version, priority });
  const sizeClass = fluid
    ? "aspect-square w-full"
    : size === 80
      ? "h-20 w-20"
      : size === 64
        ? "h-16 w-16"
        : size === 56
          ? "h-14 w-14"
          : "h-12 w-12";
  const iconSize = fluid ? 36 : size >= 72 ? 28 : 20;

  const containerClass = [
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-edge-subtle bg-surface-subtle text-fg-muted",
    sizeClass,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  if (resolved.kind === "sprite") {
    const col = resolved.spriteIndex % 4;
    const row = Math.floor(resolved.spriteIndex / 4);
    return (
      <span className={containerClass} aria-hidden={alt === ""}>
        <span
          role={alt ? "img" : undefined}
          aria-label={alt || undefined}
          className="block h-full w-full bg-no-repeat mix-blend-multiply"
          style={{
            backgroundImage: "url('/parts.png')",
            backgroundSize: "400% 400%",
            backgroundPosition: `${(col * 100) / 3}% ${(row * 100) / 3}%`,
          }}
        />
      </span>
    );
  }

  if (resolved.kind === "url" && resolved.src) {
    return (
      <span className={containerClass}>
        <img
          src={resolved.src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          width={fluid ? 320 : size}
          height={fluid ? 320 : size}
          loading={resolved.loading}
          decoding="async"
          fetchPriority={resolved.fetchPriority}
          onError={resolved.onError}
          className="h-full w-full object-contain p-1"
        />
      </span>
    );
  }

  return (
    <span
      data-testid="product-thumbnail-fallback"
      className={containerClass}
      aria-hidden={alt === ""}
    >
      <Package size={iconSize} strokeWidth={1.65} />
    </span>
  );
}
