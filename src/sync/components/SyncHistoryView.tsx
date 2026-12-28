import { X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { StatusBadge } from "../../design-system";
import type { SyncAttemptRecord } from "../types";

export interface SyncHistoryViewProps {
  history: readonly SyncAttemptRecord[];
}

export function SyncHistoryView({ history }: SyncHistoryViewProps) {
  const [selected, setSelected] = useState<SyncAttemptRecord | null>(null);

  if (history.length === 0) {
    return (
      <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center text-[13px] text-fg-muted">
        No sync attempts recorded yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        {history.map((att) => (
          <li key={att.attemptId}>
            <button
              type="button"
              onClick={() => setSelected(att)}
              className="ds-focus-ring flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-surface-subtle"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="ds-numeric text-[13px] font-bold text-fg-primary">
                    {att.attemptId}
                  </span>
                  <StatusBadge
                    variant={
                      att.result === "success"
                        ? "success"
                        : att.result === "partial"
                          ? "warning"
                          : "error"
                    }
                  >
                    {att.result}
                  </StatusBadge>
                </div>
                <p className="mt-0.5 truncate text-[12px] text-fg-secondary">
                  {att.summary}
                </p>
                <p className="ds-numeric mt-0.5 text-[11px] text-fg-muted">
                  OK {att.succeeded} · Failed {att.failed} · Conflict{" "}
                  {att.conflicts} · {(att.durationMs / 1000).toFixed(1)}s
                </p>
              </div>
              <span className="ds-numeric shrink-0 text-[11px] text-fg-muted">
                {att.startedAt.slice(11, 16)}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {selected &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface p-4 shadow-xl sm:rounded-2xl"
            >
              <div className="flex items-center justify-between border-b border-edge-subtle pb-2.5">
                <h3 className="text-[16px] font-bold text-fg-primary">
                  {selected.attemptId} Details
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setSelected(null)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted"
                >
                  <X size={20} />
                </button>
              </div>
              <dl className="mt-3 flex flex-col gap-1.5 text-[12px]">
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Result</dt>
                  <dd className="font-bold capitalize">{selected.result}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Duration</dt>
                  <dd className="ds-numeric font-medium">
                    {(selected.durationMs / 1000).toFixed(2)}s
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Succeeded</dt>
                  <dd className="ds-numeric font-bold text-success-text">
                    {selected.succeeded}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Failed / Pending / Conflict</dt>
                  <dd className="ds-numeric font-medium">
                    {selected.failed} / {selected.pending} / {selected.conflicts}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 rounded-lg bg-surface-subtle p-2.5 text-[12px] text-fg-secondary">
                {selected.summary}
              </p>
              <p className="mt-2 text-[10px] text-fg-muted">
                Read-only diagnostic log. Secrets, tokens, and financial
                payloads are excluded.
              </p>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
