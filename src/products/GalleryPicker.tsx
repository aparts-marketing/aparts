import { ImagePlus } from "lucide-react";
import { useRef } from "react";

export interface GalleryPickerProps {
  onSelect: (files: FileList) => void;
  label?: string;
  multiple?: boolean;
  compact?: boolean;
  disabled?: boolean;
  testId?: string;
  className?: string;
}

const ACCEPTED_GALLERY_TYPES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

/**
 * Native device gallery picker supporting multi-select and re-selecting
 * previously removed files cleanly.
 */
export function GalleryPicker({
  onSelect,
  label = "Gallery",
  multiple = true,
  compact = false,
  disabled = false,
  testId = "photo-gallery-button",
  className,
}: GalleryPickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_GALLERY_TYPES}
        multiple={multiple}
        tabIndex={-1}
        aria-hidden="true"
        data-testid={`${testId}-input`}
        className="sr-only"
        onChange={(event) => {
          const files = event.target.files;
          if (files && files.length > 0) {
            onSelect(files);
          }
          // Reset so removing and re-selecting the exact same file works cleanly.
          event.target.value = "";
        }}
      />

      <button
        type="button"
        disabled={disabled}
        data-testid={testId}
        onClick={() => inputRef.current?.click()}
        className={[
          "ds-focus-ring inline-flex min-h-touch items-center justify-center gap-2 rounded-md border border-edge-default bg-surface font-semibold text-fg-primary transition-colors duration-150 hover:border-edge-strong hover:bg-surface-subtle active:bg-bg-subtle disabled:cursor-not-allowed disabled:opacity-55",
          compact
            ? "px-3 py-2 text-[13px] leading-4"
            : "w-full min-h-[52px] px-3 py-2.5 text-[14px] leading-5",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <ImagePlus
          size={compact ? 16 : 19}
          strokeWidth={1.9}
          aria-hidden="true"
          className="shrink-0 text-fg-secondary"
        />
        <span className="truncate">{label}</span>
      </button>
    </>
  );
}
