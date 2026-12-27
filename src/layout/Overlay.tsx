import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Locks background document scrolling while an overlay/sheet is open.
 */
function useBodyScrollLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);
}

/**
 * Closes an active overlay when the user presses Escape.
 */
function useEscapeKey(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);
}

export interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Lightweight accessible bottom sheet (centered dialog on tablet/desktop).
 * Closes via close button, backdrop tap, or Escape key and prevents
 * background scrolling while open.
 */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: BottomSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useBodyScrollLock(open);
  useEscapeKey(open, onClose);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 md:items-center md:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-xl border border-edge-subtle bg-surface shadow-md pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-xl md:pb-5"
      >
        {/* Subtle handle bar on mobile */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-bg-muted md:hidden"
        />

        <div className="flex min-h-[52px] items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2 md:px-5">
          <h2 className="text-[16px] font-semibold leading-[22px] text-fg-primary">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            aria-label={`Close ${title}`}
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 pt-4 md:px-5">{children}</div>
      </div>
    </div>
  );
}

export interface TopOverlayProps {
  open: boolean;
  label: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Lightweight top overlay container for global search.
 * Closes via backdrop tap, Escape key, or child close button, and locks
 * background scrolling while open.
 */
export function TopOverlay({
  open,
  label,
  onClose,
  children,
}: TopOverlayProps) {
  useBodyScrollLock(open);
  useEscapeKey(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#142338]/40"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className="w-full border-b border-edge-subtle bg-surface pt-[env(safe-area-inset-top)] shadow-md"
      >
        <div className="mx-auto w-full max-w-3xl px-4 py-3 md:px-6">
          {children}
        </div>
      </div>
    </div>
  );
}
