import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";

export interface SummaryStatItem {
  label: string;
  value: string | number;
  toneClass?: string;
}

/** Single compact horizontal 4-column summary strip (~64-72px tall). */
export function CompactSummaryBar({
  items,
}: {
  items: readonly SummaryStatItem[];
}) {
  return (
    <div className="grid grid-cols-4 divide-x divide-edge-subtle rounded-lg border border-edge-subtle bg-surface">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex min-h-[64px] flex-col items-center justify-center px-1.5 py-2 text-center sm:min-h-[70px] sm:px-3"
        >
          <span className="max-w-full break-words text-[11px] font-medium leading-tight text-fg-muted sm:text-[12px]">
            {item.label}
          </span>
          <span
            className={`ds-numeric mt-0.5 max-w-full break-all text-[16px] min-[360px]:text-[18px] font-bold leading-tight sm:text-[21px] ${item.toneClass ?? "text-fg-primary"}`}
          >
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Compact filter trigger button with active filter count badge. */
export function FilterTriggerButton({
  activeCount,
  onClick,
}: {
  activeCount: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        activeCount > 0 ? `Filters (${activeCount} active)` : "Filters"
      }
      className={[
        "ds-focus-ring inline-flex min-h-touch shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 text-[13px] font-semibold transition-colors",
        activeCount > 0
          ? "border-brand-primary bg-brand-primary/10 text-fg-brand"
          : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
      ].join(" ")}
    >
      <SlidersHorizontal size={16} aria-hidden="true" />
      <span>Filter</span>
      {activeCount > 0 && (
        <span className="ds-numeric inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-white">
          {activeCount}
        </span>
      )}
    </button>
  );
}

/** Mobile bottom sheet / desktop modal for filter controls. */
export function FilterSheet({
  open,
  title,
  onClose,
  onReset,
  onApply,
  applyDisabled = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onReset: () => void;
  onApply: () => void;
  applyDisabled?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[96dvh] sm:max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <h3 className="text-[16px] font-bold text-fg-primary">{title}</h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-4">{children}</div>
        </div>

        <div className="flex shrink-0 gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" fullWidth onClick={onReset}>
            Reset
          </Button>
          <Button
            variant="primary"
            fullWidth
            disabled={applyDisabled}
            onClick={onApply}
          >
            Apply Filters
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Date presets helper returning YYYY-MM-DD bounds in Asia/Kolkata. */
export function getDatePresetBounds(preset: "today" | "7d" | "30d" | "all"): {
  from: string;
  to: string;
} {
  if (preset === "all") return { from: "", to: "" };
  const fmt = (d: Date) => {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(d);
      const y = parts.find((p) => p.type === "year")?.value ?? "";
      const m = parts.find((p) => p.type === "month")?.value ?? "";
      const day = parts.find((p) => p.type === "day")?.value ?? "";
      if (y && m && day) return `${y}-${m}-${day}`;
    } catch {
      // fallback
    }
    return d.toISOString().slice(0, 10);
  };
  const now = new Date();
  const to = fmt(now);
  if (preset === "today") return { from: to, to };
  const days = preset === "7d" ? 6 : 29;
  const start = new Date(now.getTime() - days * 86_400_000);
  return { from: fmt(start), to };
}

function dateKeyIST(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(value));
    const y = parts.find((p) => p.type === "year")?.value ?? "";
    const m = parts.find((p) => p.type === "month")?.value ?? "";
    const d = parts.find((p) => p.type === "day")?.value ?? "";
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback
  }
  return value.slice(0, 10);
}

export function formatDateGroupLabelIST(value: string): string {
  const key = dateKeyIST(value);
  const today = dateKeyIST(new Date().toISOString());
  const yesterday = dateKeyIST(new Date(Date.now() - 86_400_000).toISOString());
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(`${key}T12:00:00+05:30`));
  } catch {
    return key;
  }
}

export function formatTimeShortIST(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function groupRecordsByDate<T>(
  records: readonly T[],
  getDateValue: (item: T) => string,
): Array<{ key: string; label: string; items: T[] }> {
  const map = new Map<string, { label: string; items: T[] }>();
  for (const item of records) {
    const raw = getDateValue(item);
    const key = dateKeyIST(raw);
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(key, { label: formatDateGroupLabelIST(raw), items: [item] });
    }
  }
  return Array.from(map.entries()).map(([key, v]) => ({
    key,
    label: v.label,
    items: v.items,
  }));
}

/** Detects when an on-screen mobile keyboard shrinks the visual viewport. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const onResize = () => {
      setOpen(window.innerHeight - vv.height > 150);
    };
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);
  return open;
}

/** Shared sticky primary action area above optional bottom navigation. */
export function StickyBottomAction({
  children,
  bottomOffsetClass = "bottom-0",
}: {
  children: ReactNode;
  bottomOffsetClass?: string;
}) {
  const keyboardOpen = useKeyboardOpen();
  if (keyboardOpen) return null;
  return (
    <div
      className={`fixed inset-x-0 z-30 border-t border-edge-subtle bg-surface/95 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur md:px-4 ${bottomOffsetClass}`}
    >
      <div className="mx-auto flex w-full max-w-5xl items-center gap-2">
        {children}
      </div>
    </div>
  );
}

export function StockDateRange({
  from,
  to,
  setFrom,
  setTo,
}: {
  from: string;
  to: string;
  setFrom: (value: string) => void;
  setTo: (value: string) => void;
}) {
  const invalid = Boolean(from && to && from > to);
  return (
    <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
      {(["Start Date", "End Date"] as const).map((label, index) => (
        <label
          key={label}
          className="flex min-w-0 flex-col gap-1 text-[12px] font-semibold text-fg-secondary"
        >
          {label}
          <input
            type="date"
            value={index ? to : from}
            aria-invalid={invalid}
            onChange={(e) => (index ? setTo : setFrom)(e.target.value)}
            className="ds-focus-ring min-h-touch w-full min-w-0 rounded-md border border-edge-default bg-surface px-2 text-base font-normal text-fg-primary"
          />
        </label>
      ))}
      {invalid && (
        <p role="alert" className="col-span-full text-sm text-error-text">
          End date must be on or after start date.
        </p>
      )}
    </div>
  );
}
