import { ArrowDownLeft, ArrowUpRight, Minus, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import { formatTimestampIST, formatTrackedStockShort } from "./stockRules";
import {
  STOCK_MOVEMENT_LABELS,
  type StockMovementRecord,
} from "./types";

export interface MovementDetailSheetProps {
  record: StockMovementRecord | null;
  onClose: () => void;
  onOpenProduct?: (sku: string) => void;
}

export function MovementDetailSheet({
  record,
  onClose,
  onOpenProduct,
}: MovementDetailSheetProps) {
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

  const isIn = record.stockIn !== null && record.stockIn > 0;
  const isOut = record.stockOut !== null && record.stockOut > 0;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Movement ${record.reference}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[54px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="ds-numeric text-[16px] font-bold text-fg-primary">
                {record.reference}
              </h2>
              <StatusBadge variant={isIn ? "success" : isOut ? "warning" : "neutral"}>
                {STOCK_MOVEMENT_LABELS[record.type]}
              </StatusBadge>
              {record.isSampleExternal && (
                <StatusBadge variant="info">Sample</StatusBadge>
              )}
            </div>
            <p className="ds-numeric text-[12px] text-fg-muted">
              Source: {record.sourceReference} · {formatTimestampIST(record.timestamp)}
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

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <ProductThumbnail photo={record.photo} size={48} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-fg-primary">
                  {record.productName}
                </p>
                <p className="ds-numeric text-[12px] text-fg-muted">
                  {record.sku} · {record.category}
                </p>
              </div>
              {onOpenProduct && (
                <button
                  type="button"
                  onClick={() => onOpenProduct(record.sku)}
                  className="ds-focus-ring min-h-touch shrink-0 rounded-md border border-edge-default px-3 text-[12px] font-semibold text-fg-brand hover:bg-surface-subtle"
                >
                  Open
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-3 text-center">
              <div>
                <p className="text-[11px] text-fg-muted">Previous</p>
                <p className="ds-numeric mt-0.5 text-[14px] font-semibold text-fg-primary">
                  {formatTrackedStockShort(record.previousStock, record.unit)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-fg-muted">Movement</p>
                <p
                  className={[
                    "ds-numeric mt-0.5 inline-flex items-center justify-center gap-0.5 text-[14px] font-bold",
                    isIn
                      ? "text-success-text"
                      : isOut
                        ? "text-error-text"
                        : "text-fg-muted",
                  ].join(" ")}
                >
                  {isIn ? (
                    <>
                      <ArrowDownLeft size={14} aria-hidden="true" />+{record.stockIn}
                    </>
                  ) : isOut ? (
                    <>
                      <ArrowUpRight size={14} aria-hidden="true" />-{record.stockOut}
                    </>
                  ) : (
                    <>
                      <Minus size={14} aria-hidden="true" />—
                    </>
                  )}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-fg-muted">Updated</p>
                <p className="ds-numeric mt-0.5 text-[14px] font-bold text-fg-primary">
                  {formatTrackedStockShort(record.updatedStock, record.unit)}
                </p>
              </div>
            </div>

            {!record.affectsSellableStock && (
              <p className="rounded-md border border-edge-subtle bg-bg-subtle px-3 py-2 text-[12px] text-fg-secondary">
                No sellable piece deduction/addition on this entry (manual status or quarantine settlement).
              </p>
            )}

            <dl className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle text-[13px]">
              <div className="flex justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-fg-muted">Reason</dt>
                <dd className="text-right font-semibold text-fg-primary">
                  {record.reason}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-fg-muted">Recorded By</dt>
                <dd className="text-right font-medium text-fg-primary">
                  {record.actor} ({record.actorRole})
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-fg-muted">Reference</dt>
                <dd className="ds-numeric text-right font-medium text-fg-primary">
                  {record.sourceReference}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-fg-muted">Date &amp; Time</dt>
                <dd className="ds-numeric text-right font-medium text-fg-primary">
                  {formatTimestampIST(record.timestamp)}
                </dd>
              </div>
              {record.notes && (
                <div className="px-3.5 py-2.5">
                  <dt className="text-fg-muted">Notes</dt>
                  <dd className="mt-1 text-fg-secondary">{record.notes}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="shrink-0 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" fullWidth onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
