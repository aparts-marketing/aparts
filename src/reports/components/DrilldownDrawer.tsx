import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { StatusBadge } from "../../design-system";
import { formatINRPaise, MASKED_AMOUNT } from "../../home/CurrencyFormatter";
import type { DrilldownTransaction } from "../types";

export interface DrilldownDrawerProps {
  open: boolean;
  title: string;
  subtitle: string;
  rows: readonly DrilldownTransaction[];
  masked: boolean;
  onClose: () => void;
}

export function DrilldownDrawer({
  open,
  title,
  subtitle,
  rows,
  masked,
  onClose,
}: DrilldownDrawerProps) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-2 border-b border-edge-subtle px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-[16px] font-bold text-fg-primary">
              {title}
            </h2>
            <p className="text-[12px] text-fg-secondary">
              {subtitle} · {rows.length}{" "}
              {rows.length === 1 ? "record" : "records"}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close drill-down"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
          {rows.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-fg-muted">
              No transactions in the selected date range.
            </p>
          ) : (
            <ul className="divide-y divide-edge-subtle">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="flex items-start justify-between gap-3 py-2.5 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-fg-primary">
                      {row.title}
                    </p>
                    <p className="text-[12px] text-fg-secondary">
                      {row.date} · {row.subtitle}
                    </p>
                    {row.badge && (
                      <div className="mt-1">
                        <StatusBadge variant="warning">{row.badge}</StatusBadge>
                      </div>
                    )}
                  </div>
                  <span className="ds-numeric shrink-0 font-bold text-fg-primary">
                    {masked ? MASKED_AMOUNT : formatINRPaise(row.amountPaise)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
