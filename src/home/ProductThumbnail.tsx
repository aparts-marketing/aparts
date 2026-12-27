import { Package } from "lucide-react";
import { useState } from "react";

export interface ProductThumbnailProps {
  /** Sprite sheet index (0–15 into /parts.png), image URL, or null. */
  photo: number | string | null;
  /** Accessible alternative text (decorative empty string inside labeled rows). */
  alt?: string;
  className?: string;
}

/**
 * Reusable 48×48px rounded product thumbnail preserving image aspect ratio.
 * Supports both the bundled 4×4 appliance spare-parts sprite sheet (/parts.png)
 * and standalone image URLs, with a graceful Package icon fallback.
 */
export function ProductThumbnail({
  photo,
  alt = "",
  className,
}: ProductThumbnailProps) {
  const [failed, setFailed] = useState(false);

  const containerClass = [
    "inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-edge-subtle bg-surface-subtle text-fg-muted",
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
          className="block h-full w-full bg-no-repeat"
          style={{
            backgroundImage: "url('/parts.png')",
            backgroundSize: "400% 400%",
            backgroundPosition: `${(col * 100) / 3}% ${(row * 100) / 3}%`,
          }}
        />
      </span>
    );
  }

  if (typeof photo === "string" && photo.trim().length > 0 && !failed) {
    return (
      <span className={containerClass}>
        <img
          src={photo}
          alt={alt}
          width={48}
          height={48}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-0.5"
        />
      </span>
    );
  }

  return (
    <span className={containerClass} aria-hidden={alt === ""}>
      <Package size={20} strokeWidth={1.75} />
    </span>
  );
}
