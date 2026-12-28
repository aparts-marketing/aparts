import { Package } from "lucide-react";

export interface CustomerPartThumbProps {
  photoIndex?: number;
  alt: string;
  size?: number;
}

/**
 * Compact spare-part thumbnail reusing the existing offline /parts.png sprite
 * grid (4×4 icons) with a clean Package fallback. Never loads external images.
 */
export function CustomerPartThumb({
  photoIndex,
  alt,
  size = 40,
}: CustomerPartThumbProps) {
  if (
    photoIndex === undefined ||
    !Number.isInteger(photoIndex) ||
    photoIndex < 0 ||
    photoIndex > 15
  ) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size }}
        className="inline-flex shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface-subtle text-fg-muted"
      >
        <Package size={Math.round(size * 0.48)} strokeWidth={1.8} />
      </span>
    );
  }

  const col = photoIndex % 4;
  const row = Math.floor(photoIndex / 4);
  const posX = (col / 3) * 100;
  const posY = (row / 3) * 100;

  return (
    <span
      role="img"
      aria-label={alt}
      style={{
        width: size,
        height: size,
        backgroundImage: "url(/parts.png)",
        backgroundSize: "400% 400%",
        backgroundPosition: `${posX}% ${posY}%`,
      }}
      className="inline-block shrink-0 rounded-md border border-edge-subtle bg-surface-subtle bg-no-repeat"
    />
  );
}
