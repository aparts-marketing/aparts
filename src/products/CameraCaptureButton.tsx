import { Camera } from "lucide-react";
import { useRef } from "react";
import { PHOTO_ERROR_MESSAGES } from "./photoLogic";

export interface CameraCaptureButtonProps {
  onCapture: (files: FileList) => void;
  onError?: (message: string) => void;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
  testId?: string;
  className?: string;
}

/**
 * Native browser camera capture trigger using `accept="image/*"` and
 * `capture="environment"` (rear camera hint).
 *
 * - Never requests permanent camera permissions or accesses camera before tap.
 * - Resets input value after each selection so cancelled/repeated captures work.
 * - Gracefully reports unsupported environments without wiping existing photos.
 */
export function CameraCaptureButton({
  onCapture,
  onError,
  label = "Take Photo",
  compact = false,
  disabled = false,
  testId = "photo-take-button",
  className,
}: CameraCaptureButtonProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  function handleClick() {
    if (disabled) return;
    const input = inputRef.current;
    if (!input) {
      onError?.(PHOTO_ERROR_MESSAGES.cameraUnavailable);
      return;
    }
    try {
      input.click();
    } catch {
      onError?.(PHOTO_ERROR_MESSAGES.cameraUnavailable);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        tabIndex={-1}
        aria-hidden="true"
        data-testid={`${testId}-input`}
        className="sr-only"
        onChange={(event) => {
          const files = event.target.files;
          if (files && files.length > 0) {
            onCapture(files);
          }
          // Reset so the same capture or a cancelled retry always fires onChange.
          event.target.value = "";
        }}
      />

      <button
        type="button"
        disabled={disabled}
        data-testid={testId}
        onClick={handleClick}
        className={[
          "ds-focus-ring inline-flex min-h-touch items-center justify-center gap-2 rounded-md border border-brand-primary bg-brand-primary-soft/50 font-semibold text-fg-brand transition-colors duration-150 hover:bg-brand-primary-soft active:bg-brand-primary-border/40 disabled:cursor-not-allowed disabled:opacity-55",
          compact
            ? "px-3 py-2 text-[13px] leading-4"
            : "w-full min-h-[52px] px-3 py-2.5 text-[14px] leading-5",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <Camera
          size={compact ? 16 : 19}
          strokeWidth={2}
          aria-hidden="true"
          className="shrink-0"
        />
        <span className="truncate">{label}</span>
      </button>
    </>
  );
}
