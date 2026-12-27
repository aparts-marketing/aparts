import { AlertCircle, RefreshCw } from "lucide-react";

export interface SectionErrorStateProps {
  message: string;
  onRetry?: () => void;
  /** Use compact banner styling when preserving previously loaded content below. */
  compact?: boolean;
  testId?: string;
}

/**
 * Reusable section-level error banner/card with short English message and
 * accessible Retry button (≥44px touch target). Never replaces missing
 * financial data with misleading zero balances.
 */
export function SectionErrorState({
  message,
  onRetry,
  compact = false,
  testId,
}: SectionErrorStateProps) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className={[
        "flex items-center justify-between gap-3 rounded-lg border border-error-border bg-error-soft/60 text-error-text",
        compact ? "px-3.5 py-2" : "px-4 py-3.5 shadow-xs",
      ].join(" ")}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <AlertCircle
          size={18}
          strokeWidth={2}
          className="shrink-0"
          aria-hidden="true"
        />
        <p className="text-[13px] font-medium leading-[18px]">{message}</p>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-md border border-error-border bg-surface px-3 text-[13px] font-semibold text-error-text transition-colors duration-100 hover:bg-error-soft active:bg-error-border/40 motion-reduce:transition-none"
        >
          <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
