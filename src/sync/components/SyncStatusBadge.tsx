import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HardDrive,
  RefreshCw,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import type { SyncStatus } from "../types";

export interface SyncStatusBadgeProps {
  status: SyncStatus;
  compact?: boolean;
}

const STATUS_META: Record<
  SyncStatus,
  { label: string; className: string; icon: typeof Wifi }
> = {
  online: {
    label: "Online",
    className: "border-success-border bg-success-soft text-success-text",
    icon: Wifi,
  },
  offline: {
    label: "Offline",
    className: "border-warning-border bg-warning-soft text-warning-text",
    icon: WifiOff,
  },
  syncing: {
    label: "Syncing",
    className: "border-info-border bg-info-soft text-info-text",
    icon: RefreshCw,
  },
  pending: {
    label: "Pending",
    className: "border-warning-border bg-warning-soft text-warning-text",
    icon: Clock,
  },
  synced: {
    label: "Synced",
    className: "border-success-border bg-success-soft text-success-text",
    icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    className: "border-error-border bg-error-soft text-error-text",
    icon: XCircle,
  },
  conflict: {
    label: "Conflict",
    className: "border-error-border bg-error-soft text-error-text",
    icon: AlertTriangle,
  },
  local_only: {
    label: "Local Only",
    className: "border-edge-default bg-bg-subtle text-fg-secondary",
    icon: HardDrive,
  },
};

export function SyncStatusBadge({
  status,
  compact = false,
}: SyncStatusBadgeProps) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={[
        "inline-flex shrink-0 items-center gap-1 rounded-full border font-semibold whitespace-nowrap",
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]",
        meta.className,
      ].join(" ")}
    >
      <Icon
        size={compact ? 11 : 12}
        strokeWidth={2.2}
        className={status === "syncing" ? "animate-spin" : undefined}
      />
      <span>{meta.label}</span>
    </span>
  );
}
