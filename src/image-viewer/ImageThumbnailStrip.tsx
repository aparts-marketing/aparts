import { ImageOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ProductPhotoItem } from "./photoViewer";

export interface ImageThumbnailStripProps {
  photos: readonly ProductPhotoItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
  className?: string;
}

interface StripThumbProps {
  photo: ProductPhotoItem;
  index: number;
  selected: boolean;
  onSelect: (index: number) => void;
}

function StripThumb({ photo, index, selected, onSelect }: StripThumbProps) {
  const thumbSource = photo.thumbnailSrc ?? photo.src;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (selected) {
      btnRef.current?.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  }, [selected]);

  let content = <ImageOff size={18} strokeWidth={1.75} aria-hidden="true" />;

  if (
    typeof thumbSource === "number" &&
    thumbSource >= 0 &&
    thumbSource <= 15
  ) {
    const col = thumbSource % 4;
    const row = Math.floor(thumbSource / 4);
    content = (
      <span
        aria-hidden="true"
        className="block h-full w-full bg-no-repeat"
        style={{
          backgroundImage: "url('/parts.png')",
          backgroundSize: "400% 400%",
          backgroundPosition: `${(col * 100) / 3}% ${(row * 100) / 3}%`,
        }}
      />
    );
  } else if (
    typeof thumbSource === "string" &&
    thumbSource.trim().length > 0 &&
    failedSrc !== thumbSource
  ) {
    content = (
      <img
        src={thumbSource}
        alt=""
        width={48}
        height={48}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(thumbSource)}
        className="h-full w-full object-contain p-0.5"
      />
    );
  }

  return (
    <button
      ref={btnRef}
      type="button"
      data-testid={`viewer-thumb-${index}`}
      aria-label={`View photo ${index + 1}${photo.label ? `: ${photo.label}` : ""}`}
      aria-current={selected ? "true" : undefined}
      onClick={() => onSelect(index)}
      className={[
        "ds-focus-ring inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white text-neutral-500 transition-all duration-150 motion-reduce:transition-none",
        selected
          ? "opacity-100 ring-2 ring-white ring-offset-2 ring-offset-[#0b0f14]"
          : "opacity-55 hover:opacity-90",
      ].join(" ")}
    >
      {content}
    </button>
  );
}

/**
 * Horizontally scrollable thumbnail strip for multi-photo products.
 * Automatically hidden when a product has only one photograph.
 */
export function ImageThumbnailStrip({
  photos,
  activeIndex,
  onSelect,
  className,
}: ImageThumbnailStripProps) {
  if (photos.length <= 1) return null;

  return (
    <div
      data-testid="image-viewer-thumbnails"
      role="tablist"
      aria-label="Product photos"
      className={[
        "flex max-w-full items-center gap-2 overflow-x-auto px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {photos.map((photo, index) => (
        <StripThumb
          key={photo.id}
          photo={photo}
          index={index}
          selected={index === activeIndex}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
