import { Package } from "lucide-react";
import { useState } from "react";

export interface ProductThumbnailProps {
  /** Sprite sheet index (0–15 into /parts.png), image URL, or null. */
  photo: number | string | null;
  /** Accessible alternative text (decorative empty string inside labeled rows). */
  alt?: string;
  /** Square thumbnail dimension in pixels (defaults to 48; ignored when fluid is true). */
  size?: number;
  /** When true, fills parent width with a responsive 1:1 square container. */
  fluid?: boolean;
  /** When true, eagerly loads above-the-fold images with high fetch priority. */
  priority?: boolean;
  className?: string;
}

/**
 * Reusable square rounded product thumbnail preserving image aspect ratio.
 * Supports both the bundled 4×4 appliance spare-parts sprite sheet (/parts.png)
 * and standalone image URLs, with a graceful Package icon fallback.
 */
export function ProductThumbnail({
  photo,
  alt = "",
  size = 48,
  fluid = false,
  priority = false,
  className,
}: ProductThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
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

  if (typeof photo === "number" && photo >= 0 && photo <= 15) {
    const col = photo % 4;
    const row = Math.floor(photo / 4);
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

  const trimmedPhoto = typeof photo === "string" ? photo.trim() : "";
  if (trimmedPhoto.length > 0 && failedSrc !== trimmedPhoto) {
    return (
      <span className={containerClass}>
        <img
          src={trimmedPhoto}
          alt={alt}
          width={fluid ? 320 : size}
          height={fluid ? 320 : size}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onError={() => setFailedSrc(trimmedPhoto)}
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
