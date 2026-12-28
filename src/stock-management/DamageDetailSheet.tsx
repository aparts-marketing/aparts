import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import {
  canResolveDamage,
  formatTimestampIST,
  getTodayDateInputValue,
  parseNonNegativeInt,
} from "./stockRules";
import { createOperationId } from "./storage";
import {
  DAMAGE_ACTION_LABELS,
  DAMAGED_STATUS_LABELS,
  type DamagedStockRecord,
  type DamageResolutionAction,
  type ResolveDamageInput,
  type StockPermissionRole,
} from "./types";

export interface DamageDetailSheetProps {
  record: DamagedStockRecord | null;
  role: StockPermissionRole;
  actorName: string;
  onClose: () => void;
  onResolve: (input: ResolveDamageInput) => { ok: boolean; error?: string };
}

export function DamageDetailSheet({
  record,
  role,
  actorName,
  onClose,
  onResolve,
}: DamageDetailSheetProps) {
  const [action, setAction] = useState<DamageResolutionAction>("repair");
  const [qtyInput, setQtyInput] = useState("1");
  const [inspectionConfirmed, setInspectionConfirmed] = useState(false);
  const [dispatchRef, setDispatchRef] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef<string>(createOperationId("res"));

  useEffect(() => {
    if (!record) return;
    setAction("repair");
    setQtyInput(record.remainingDamagedQty > 0 ? "1" : "0");
    setInspectionConfirmed(false);
    setDispatchRef("");
    setNotes("");
    setError(null);
    setSubmitting(false);
    opIdRef.current = createOperationId("res");
  }, [record?.id, record?.remainingDamagedQty]);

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

  const badgeVariant =
    record.status === "resolved"
      ? "success"
      : record.status === "partially_resolved"
        ? "warning"
        : "error";

  const allowed = canResolveDamage(role, action);

  const handleApplyResolution = () => {
    if (submitting) return;
    const qty = parseNonNegativeInt(qtyInput);
    if (!qty || qty <= 0) {
      setError("Enter a whole quantity greater than zero.");
      return;
    }
    setSubmitting(true);
    const res = onResolve({
      operationId: opIdRef.current,
      damageId: record.id,
      action,
      quantity: qty,
      date: getTodayDateInputValue(),
      notes,
      inspectionConfirmed,
      dispatchReference: dispatchRef,
      actor: actorName,
      actorRole: role,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? "Unable to resolve damaged units.");
      return;
    }
    opIdRef.current = createOperationId("res");
    setNotes("");
    setDispatchRef("");
    setInspectionConfirmed(false);
    setError(null);
  };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Damage record ${record.reference}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[54px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="ds-numeric text-[16px] font-bold text-fg-primary">
                {record.reference}
              </h2>
              <StatusBadge variant={badgeVariant} dot>
                {DAMAGED_STATUS_LABELS[record.status]}
              </StatusBadge>
            </div>
            <p className="text-[12px] text-fg-muted">
              Date: {record.damageDate} · {record.reason}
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
                  {record.sku}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-3 text-center">
              <div>
                <p className="text-[11px] text-fg-muted">Remaining</p>
                <p className="ds-numeric text-[16px] font-bold text-warning-text">
                  {record.remainingDamagedQty}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-fg-muted">Repaired</p>
                <p className="ds-numeric text-[16px] font-bold text-success-text">
                  {record.repairedQty}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-fg-muted">Scrapped</p>
                <p className="ds-numeric text-[16px] font-bold text-fg-primary">
                  {record.scrappedQty}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-fg-muted">Returned</p>
                <p className="ds-numeric text-[16px] font-bold text-info-text">
                  {record.returnedQty}
                </p>
              </div>
            </div>

            {record.notes && (
              <p className="text-[13px] text-fg-secondary">{record.notes}</p>
            )}

            {record.photos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {record.photos.map((photo) => (
                  <img
                    key={photo.id}
                    src={photo.dataUrl}
                    alt="Damage evidence"
                    className="h-20 w-20 rounded-lg border border-edge-subtle object-cover"
                  />
                ))}
              </div>
            )}

            {/* Resolution workflow (only when quarantined units remain) */}
            {record.remainingDamagedQty > 0 && (
              <div className="flex flex-col gap-3 rounded-lg border border-edge-default bg-surface p-3.5">
                <h3 className="text-[14px] font-bold text-fg-primary">
                  Resolve Damaged Units
                </h3>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
                  >
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "repair", label: "Restore" },
                      { id: "scrap", label: "Dispose" },
                      { id: "supplier_return", label: "Return" },
                    ] as const
                  ).map((opt) => {
                    const active = action === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setAction(opt.id);
                          setError(null);
                        }}
                        className={[
                          "ds-focus-ring min-h-touch rounded-md border px-2 text-[13px] font-semibold",
                          active
                            ? "border-brand-primary bg-brand-primary text-fg-inverse"
                            : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                        ].join(" ")}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {!allowed ? (
                  <p className="rounded-md bg-bg-subtle px-3 py-2 text-[12px] text-fg-muted">
                    {action === "supplier_return"
                      ? "Only the Owner can dispatch supplier returns."
                      : "Read-only role cannot resolve damaged stock."}
                  </p>
                ) : (
                  <>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[12px] font-semibold text-fg-secondary">
                          Quantity (max {record.remainingDamagedQty})
                        </label>
                        {record.remainingDamagedQty > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setQtyInput(String(record.remainingDamagedQty));
                              setError(null);
                            }}
                            className="ds-focus-ring rounded px-2 py-0.5 text-[11px] font-semibold text-fg-brand hover:bg-surface-subtle"
                          >
                            Use all ({record.remainingDamagedQty})
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={qtyInput}
                        onChange={(e) => {
                          setQtyInput(e.target.value);
                          setError(null);
                        }}
                        className="ds-focus-ring ds-numeric min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[16px] text-fg-primary"
                      />
                    </div>

                    {action === "repair" && (
                      <label className="flex min-h-touch cursor-pointer items-start gap-2.5 rounded-md border border-success-border bg-success-soft/60 px-3 py-2 text-[12px] text-success-text">
                        <input
                          type="checkbox"
                          checked={inspectionConfirmed}
                          onChange={(e) =>
                            setInspectionConfirmed(e.target.checked)
                          }
                          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--ds-brand-primary)]"
                        />
                        <span>
                          Inspection passed — restore repaired units to sellable
                          stock.
                        </span>
                      </label>
                    )}

                    {action === "supplier_return" && (
                      <div className="flex flex-col gap-1">
                        <label className="text-[12px] font-semibold text-fg-secondary">
                          Dispatch Reference (Optional)
                        </label>
                        <input
                          type="text"
                          value={dispatchRef}
                          onChange={(e) => setDispatchRef(e.target.value)}
                          placeholder="Recorded separately from credit"
                          className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional resolution note"
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
                    />

                    <Button
                      variant="primary"
                      fullWidth
                      disabled={submitting}
                      leadingIcon={<CheckCircle2 />}
                      onClick={handleApplyResolution}
                    >
                      {DAMAGE_ACTION_LABELS[action]}
                    </Button>
                  </>
                )}
              </div>
            )}

            {/* Resolution History */}
            <div className="flex flex-col gap-2">
              <h3 className="text-[13px] font-bold uppercase tracking-[0.04em] text-fg-muted">
                Status History
              </h3>
              {record.history.length === 0 ? (
                <p className="text-[13px] text-fg-muted">
                  No resolutions recorded yet. Units remain quarantined.
                </p>
              ) : (
                <ul className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle">
                  {record.history.map((h) => (
                    <li key={h.id} className="px-3 py-2.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-fg-primary">
                          {DAMAGE_ACTION_LABELS[h.action]}
                        </span>
                        <span className="ds-numeric font-bold text-fg-primary">
                          {h.quantity} {record.unit}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-fg-muted">
                        {formatTimestampIST(h.timestamp)} · {h.actor}
                        {h.dispatchReference ? ` · Ref: ${h.dispatchReference}` : ""}
                      </p>
                      {h.notes && (
                        <p className="mt-1 text-[12px] text-fg-secondary">
                          {h.notes}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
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
