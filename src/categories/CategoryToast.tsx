import { CheckCircle2, X } from "lucide-react";
import { useEffect } from "react";

export interface CategoryToastProps {
  message: string | null;
  onDismiss: () => void;
}

/**
 * Compact accessible toast for category action feedback.
 */
export function CategoryToast({ message, onDismiss }: CategoryToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, 3600);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="category-toast"
      className="fixed right-4 bottom-[calc(80px+env(safe-area-inset-bottom))] left-4 z-40 mx-auto flex max-w-sm items-center justify-between gap-2.5 rounded-lg border border-success-border bg-surface px-3.5 py-2.5 text-[13px] font-medium leading-[18px] text-fg-primary shadow-md lg:right-6 lg:bottom-6 lg:left-auto"
    >
      <div className="flex min-w-0 items-center gap-2">
        <CheckCircle2
          size={18}
          strokeWidth={2.1}
          aria-hidden="true"
          className="shrink-0 text-success-solid"
        />
        <span className="min-w-0 break-words">{message}</span>
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="ds-focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary"
      >
        <X size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
