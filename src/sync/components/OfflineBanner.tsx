import { CloudOff, RefreshCw, Wifi, WifiOff } from "lucide-react";
import type { SimulatedNetworkState } from "../types";

export interface OfflineBannerProps {
  browserOnline: boolean;
  simulatedNetwork: SimulatedNetworkState;
  pendingCount: number;
  onSyncNow?: () => void;
}

/**
 * Compact connection banner that clearly distinguishes ACTUAL browser network
 * availability from SIMULATED server connectivity.
 */
export function OfflineBanner({
  browserOnline,
  simulatedNetwork,
  pendingCount,
  onSyncNow,
}: OfflineBannerProps) {
  const isActuallyOffline = !browserOnline;
  const isSimOffline = simulatedNetwork === "offline";
  const isServerDown = simulatedNetwork === "server_unavailable";
  const isSlow = simulatedNetwork === "slow";

  const tone =
    isActuallyOffline || isSimOffline || isServerDown
      ? "border-warning-border bg-warning-soft text-warning-text"
      : isSlow
        ? "border-info-border bg-info-soft text-info-text"
        : "border-success-border bg-success-soft text-success-text";

  const Icon =
    isActuallyOffline || isSimOffline
      ? WifiOff
      : isServerDown
        ? CloudOff
        : Wifi;

  const message = isActuallyOffline
    ? "Device is offline. Demo sync is paused."
    : isSimOffline
      ? "Simulated offline mode (DEMO). Pending items stay saved."
      : isServerDown
        ? "Simulated server unavailable (DEMO). Please retry later."
        : isSlow
          ? "Simulated slow connection (DEMO). Sync may take longer."
          : pendingCount > 0
            ? `Ready to sync · ${pendingCount} waiting (DEMO)`
            : "Connected (DEMO simulation — no real cloud sync)";

  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-[12px] ${tone}`}
    >
      <span className="inline-flex min-w-0 items-center gap-2 font-semibold">
        <Icon size={16} className="shrink-0" />
        <span className="truncate">{message}</span>
      </span>

      <div className="flex items-center gap-2">
        <span className="rounded bg-surface/70 px-1.5 py-0.5 text-[10px] font-bold text-fg-secondary">
          Browser: {browserOnline ? "Online" : "Offline"}
        </span>
        {onSyncNow && !isActuallyOffline && !isSimOffline && !isServerDown && pendingCount > 0 && (
          <button
            type="button"
            onClick={onSyncNow}
            className="ds-focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-md bg-surface px-2.5 text-[11px] font-bold text-fg-primary"
          >
            <RefreshCw size={12} /> Sync
          </button>
        )}
      </div>
    </div>
  );
}
