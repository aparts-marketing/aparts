import { AlertTriangle, ArrowRight, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import { formatTimestampIST, formatTrackedStockShort } from "./stockRules";
import { ADJUSTMENT_TYPE_LABELS, type StockAdjustmentRecord } from "./types";

export interface AdjustmentDetailSheetProps {
  record: StockAdjustmentRecord | null;
  onClose: () => void;
}

export function AdjustmentDetailSheet({
  record,
  onClose,
}: AdjustmentDetailSheetProps) {
  useEffect(() => {
    if (!record) return;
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
  }, [onClose, record]);

  if (!record || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Adjustment ${record.reference}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl border border-edge-subtle bg-surface pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg md:rounded-xl md:pb-4"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[54px] items-center justify-between border-b border-edge-subtle px-4 py-2">
          <div>
            <h2 className="ds-numeric text-[16px] font-bold text-fg-primary">
              {record.reference}
            </h2>
            <p className="text-[12px] text-fg-muted">
              {formatTimestampIST(record.timestamp)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <ProductThumbnail photo={record.photo} size={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-fg-primary">
                {record.productName}
              </p>
              <p className="ds-numeric text-[12px] text-fg-muted">
                {record.sku} · {ADJUSTMENT_TYPE_LABELS[record.type]}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-edge-subtle bg-surface-subtle p-3">
            <div>
              <p className="text-[11px] text-fg-muted">Before</p>
              <p className="ds-numeric text-[15px] font-bold text-fg-primary">
                {formatTrackedStockShort(record.beforeStock, record.unit)}
              </p>
            </div>
            <ArrowRight size={18} className="text-fg-muted" />
            <div className="text-right">
              <p className="text-[11px] text-fg-muted">After</p>
              <p
                className={[
                  "ds-numeric text-[15px] font-bold",
                  record.isNegativeResult
                    ? "text-error-text"
                    : "text-brand-primary",
                ].join(" ")}
              >
                {formatTrackedStockShort(record.afterStock, record.unit)}
              </p>
            </div>
          </div>

          {record.isNegativeResult && (
            <p className="flex items-center gap-1.5 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text">
              <AlertTriangle size={14} className="shrink-0" />
              Negative stock detected — Review Required.
            </p>
          )}

          <dl className="grid grid-cols-2 gap-3 text-[13px]">
            <div>
              <dt className="text-fg-muted">Change</dt>
              <dd className="ds-numeric font-semibold text-fg-primary">
                {record.quantityDelta === null
                  ? "Status update"
                  : record.quantityDelta > 0
                    ? `+${record.quantityDelta} ${record.unit}`
                    : `${record.quantityDelta} ${record.unit}`}
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">Recorded By</dt>
              <dd className="font-semibold text-fg-primary">{record.actor}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-fg-muted">Reason</dt>
              <dd className="font-semibold text-fg-primary">{record.reason}</dd>
            </div>
            {record.notes && (
              <div className="col-span-2">
                <dt className="text-fg-muted">Notes</dt>
                <dd className="text-fg-primary">{record.notes}</dd>
              </div>
            )}
          </dl>

          <Button variant="outline" fullWidth onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
