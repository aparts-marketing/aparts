import { ExternalLink, ShieldAlert, X } from "lucide-react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import {
  AUDIT_ACTION_LABELS,
  AUDIT_MODULE_LABELS,
  type AuditEvent,
  type AuditModule,
} from "../types";

export interface AuditDetailsSheetProps {
  event: AuditEvent | null;
  hideFinancials: boolean;
  onClose: () => void;
  onNavigateToRecord?: (target: {
    module: AuditModule;
    reference: string;
  }) => void;
}

/**
 * Read-only Activity Details sheet / dialog.
 * Intentionally provides NO edit or delete actions to preserve audit integrity.
 */
export function AuditDetailsSheet({
  event,
  hideFinancials,
  onClose,
  onNavigateToRecord,
}: AuditDetailsSheetProps) {
  if (!event || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Activity ${event.id}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-2 border-b border-edge-subtle px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="ds-numeric text-[13px] font-bold text-fg-brand">
                {event.id}
              </span>
              {event.isSensitive && (
                <StatusBadge variant="warning">
                  <ShieldAlert size={11} className="mr-1 inline" />
                  Sensitive
                </StatusBadge>
              )}
              <StatusBadge variant="neutral">Read-only</StatusBadge>
            </div>
            <h2 className="mt-0.5 truncate text-[16px] font-bold text-fg-primary">
              {AUDIT_ACTION_LABELS[event.action]}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close activity details"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 text-[13px]">
          <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <div>
              <dt className="text-[11px] font-semibold uppercase text-fg-muted">
                Performed By
              </dt>
              <dd className="font-bold text-fg-primary">
                {event.staffName}{" "}
                <span className="font-normal text-fg-secondary">
                  ({event.staffRole})
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase text-fg-muted">
                Timestamp
              </dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                {event.date} · {event.timeLabel}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase text-fg-muted">
                Module
              </dt>
              <dd className="font-medium text-fg-primary">
                {AUDIT_MODULE_LABELS[event.module]}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase text-fg-muted">
                Reference
              </dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {event.reference}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[11px] font-semibold uppercase text-fg-muted">
                Record / Product
              </dt>
              <dd className="font-semibold text-fg-primary">
                {event.entityName}
                {event.entitySku ? ` (${event.entitySku})` : ""}
              </dd>
            </div>
          </dl>

          {/* Highlighted Before / After Changes */}
          <section>
            <h3 className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Changes Recorded
            </h3>
            <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle bg-surface">
              {event.changes.map((chg, idx) => {
                const masked = hideFinancials && chg.isFinancialCost;
                return (
                  <li key={`${chg.field}-${idx}`} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-fg-primary">
                        {chg.field}
                      </span>
                      {chg.difference && !masked && (
                        <StatusBadge
                          variant={
                            chg.difference.startsWith("-") ? "warning" : "info"
                          }
                        >
                          {chg.difference}
                        </StatusBadge>
                      )}
                    </div>
                    {masked ? (
                      <p className="mt-1 text-[12px] text-fg-muted">
                        Financial value hidden by privacy toggle
                      </p>
                    ) : (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
                        {chg.previous !== null && (
                          <span className="rounded bg-bg-subtle px-2 py-0.5 text-fg-secondary line-through">
                            {chg.previous}
                          </span>
                        )}
                        {chg.previous !== null && <span>→</span>}
                        <span className="rounded bg-brand-primary-soft px-2 py-0.5 font-bold text-fg-brand">
                          {chg.updated ?? "—"}
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {event.reason && (
            <section className="rounded-xl border border-edge-subtle bg-surface px-3 py-2.5">
              <p className="text-[11px] font-semibold uppercase text-fg-muted">
                Reason
              </p>
              <p className="mt-0.5 font-medium text-fg-primary">
                {event.reason}
              </p>
            </section>
          )}

          {(event.deviceLabel || event.syncStatus) && (
            <p className="text-[11px] text-fg-muted">
              {[
                event.deviceLabel ? `Device: ${event.deviceLabel}` : null,
                event.syncStatus
                  ? `Sync: ${event.syncStatus.replace("_", " ")}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}

          {event.relatedTarget && onNavigateToRecord && (
            <Button
              type="button"
              variant="outline"
              leadingIcon={<ExternalLink />}
              onClick={() => onNavigateToRecord(event.relatedTarget!)}
              className="min-h-touch w-full"
            >
              Open Related Record ({event.relatedTarget.reference})
            </Button>
          )}

          <p className="text-center text-[11px] text-fg-muted">
            Audit events are read-only. Corrections are recorded as separate
            events. Browser storage is not tamper-proof.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
