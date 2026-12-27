import { Loader2 } from "lucide-react";
import { getPhotoProcessingLabel } from "./photoLogic";
import type { PhotoBatchProgress } from "./photoTypes";

export interface PhotoProcessingIndicatorProps {
  batchProgress: PhotoBatchProgress | null;
  visible: boolean;
}

/**
 * Compact honest processing indicator without fake percentage bars.
 */
export function PhotoProcessingIndicator({
  batchProgress,
  visible,
}: PhotoProcessingIndicatorProps) {
  if (!visible) return null;

  const label = batchProgress
    ? getPhotoProcessingLabel(batchProgress.completed, batchProgress.total)
    : "Processing photo...";

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="photo-processing-indicator"
      className="flex items-center gap-2 rounded-md border border-info-border bg-info-soft px-3 py-2 text-[13px] font-medium leading-[18px] text-info-text"
    >
      <Loader2
        size={16}
        strokeWidth={2.2}
        aria-hidden="true"
        className="shrink-0 animate-spin"
      />
      <span>{label}</span>
    </div>
  );
}
