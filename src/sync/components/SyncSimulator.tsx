import { FlaskConical, Plus } from "lucide-react";
import { StatusBadge } from "../../design-system";
import type { SimulatedNetworkState } from "../types";

export interface SyncSimulatorProps {
  networkState: SimulatedNetworkState;
  onChangeNetwork: (next: SimulatedNetworkState) => void;
  onAddSampleOfflineOp: () => void;
  onSimulateFailedOp: () => void;
  onSimulateConflictOp: () => void;
}

const MODES: { id: SimulatedNetworkState; label: string }[] = [
  { id: "online", label: "Online" },
  { id: "offline", label: "Offline" },
  { id: "slow", label: "Slow" },
  { id: "server_unavailable", label: "Server Down" },
];

/**
 * Isolated DEMO-only simulator for preview testing offline behavior,
 * retries, and conflicts without touching any real server or Dexie DB.
 */
export function SyncSimulator({
  networkState,
  onChangeNetwork,
  onAddSampleOfflineOp,
  onSimulateFailedOp,
  onSimulateConflictOp,
}: SyncSimulatorProps) {
  return (
    <section className="rounded-xl border border-dashed border-warning-border bg-warning-soft/50 p-3.5 text-[12px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-fg-primary">
          <FlaskConical size={15} className="text-warning-text" />
          Connection Simulator
        </span>
        <StatusBadge variant="warning">DEMO ONLY</StatusBadge>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {MODES.map((m) => {
          const active = networkState === m.id;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              data-testid={`sim-network-${m.id}`}
              onClick={() => onChangeNetwork(m.id)}
              className={[
                "ds-focus-ring min-h-[38px] rounded-lg border px-2 text-[12px] font-semibold transition-colors",
                active
                  ? "border-brand-primary bg-brand-primary text-fg-on-brand"
                  : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
              ].join(" ")}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onAddSampleOfflineOp}
          className="ds-focus-ring inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-edge-default bg-surface px-2.5 text-[11px] font-semibold text-fg-primary"
        >
          <Plus size={13} /> Add Offline Bill
        </button>
        <button
          type="button"
          onClick={onSimulateFailedOp}
          className="ds-focus-ring inline-flex min-h-[36px] items-center rounded-lg border border-edge-default bg-surface px-2.5 text-[11px] font-semibold text-error-text"
        >
          Simulate Failure
        </button>
        <button
          type="button"
          onClick={onSimulateConflictOp}
          className="ds-focus-ring inline-flex min-h-[36px] items-center rounded-lg border border-edge-default bg-surface px-2.5 text-[11px] font-semibold text-warning-text"
        >
          Simulate Conflict
        </button>
      </div>
    </section>
  );
}
