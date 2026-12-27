import {
  AlertCircle,
  Loader2,
  MoreVertical,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { MainPhotoBadge } from "./MainPhotoBadge";
import type { ProductPhotoRecord } from "./photoTypes";

export interface ProductPhotoThumbnailProps {
  photo: ProductPhotoRecord;
  isSelected: boolean;
  onSelect: () => void;
  onOpenActions: (triggerEl: HTMLElement) => void;
  onRetry: () => void;
  onRemove: () => void;
}

/**
 * Compact square thumbnail tile for the Add Product horizontal photo strip.
 * Uses the lightweight 320px thumbnailUrl (never full-resolution image data).
 */
export function ProductPhotoThumbnail({
  photo,
  isSelected,
  onSelect,
  onOpenActions,
  onRetry,
  onRemove,
}: ProductPhotoThumbnailProps) {
  return (
    <div
      data-testid={`photo-thumbnail-${photo.id}`}
      data-photo-status={photo.status}
      data-photo-main={photo.isMain ? "true" : "false"}
      className={[
        "relative flex w-[96px] shrink-0 flex-col overflow-hidden rounded-lg border bg-surface-subtle transition-colors duration-150",
        isSelected && photo.status === "ready"
          ? "border-brand-primary ring-2 ring-brand-primary/25"
          : photo.status === "error"
            ? "border-error-border bg-error-soft"
            : "border-edge-default",
      ].join(" ")}
    >
      {photo.status === "ready" && photo.thumbnailUrl ? (
        <>
          <button
            type="button"
            aria-label={
              photo.isMain
                ? `View main photo ${photo.originalName}`
                : `Select photo ${photo.originalName}`
            }
            onClick={onSelect}
            className="ds-focus-ring relative flex h-[76px] w-full items-center justify-center overflow-hidden bg-surface-subtle p-1"
          >
            <img
              src={photo.thumbnailUrl}
              alt={photo.originalName}
              width={88}
              height={68}
              decoding="async"
              className="h-full w-full object-contain"
            />
            {photo.isMain && (
              <span className="pointer-events-none absolute top-1 left-1">
                <MainPhotoBadge className="px-1.5 py-0 text-[10px] leading-[15px]" />
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label={`Photo actions for ${photo.originalName}`}
            data-testid={`photo-actions-trigger-${photo.id}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpenActions(e.currentTarget);
            }}
            className="ds-focus-ring flex min-h-touch w-full items-center justify-center gap-1 border-t border-edge-subtle bg-surface px-1.5 text-[11px] font-semibold text-fg-secondary transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
          >
            <MoreVertical size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Options</span>
          </button>
        </>
      ) : photo.status === "processing" ? (
        <div
          aria-label="Processing photo"
          className="flex h-[120px] w-full flex-col items-center justify-center gap-1 p-1.5 text-center text-fg-secondary"
        >
          <Loader2
            size={20}
            strokeWidth={2}
            aria-hidden="true"
            className="animate-spin text-fg-brand"
          />
          <span className="text-[11px] font-medium leading-3">Processing…</span>
        </div>
      ) : (
        <div className="flex h-[120px] w-full flex-col items-center justify-between p-1.5 text-center">
          <div className="flex flex-1 flex-col items-center justify-center gap-1 text-error-text">
            <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-3">Failed</span>
          </div>

          <div className="flex w-full items-center justify-center gap-1">
            {photo.retryFile && (
              <button
                type="button"
                aria-label="Retry photo"
                data-testid={`photo-retry-${photo.id}`}
                onClick={onRetry}
                className="ds-focus-ring inline-flex min-h-[36px] flex-1 items-center justify-center rounded bg-surface text-fg-primary shadow-xs hover:bg-bg-subtle"
              >
                <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label="Remove failed photo"
              data-testid={`photo-remove-failed-${photo.id}`}
              onClick={onRemove}
              className="ds-focus-ring inline-flex min-h-[36px] flex-1 items-center justify-center rounded bg-surface text-error-text shadow-xs hover:bg-error-soft"
            >
              <Trash2 size={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
