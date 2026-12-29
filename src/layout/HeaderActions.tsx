import { useOffline } from "../offline/Offline";
import { Link } from "react-router-dom";
import { useSyncExternalStore } from "react";
import {
  CloudAlert,
  CloudCheck,
  CloudOff,
  CloudUpload,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Button,
  SearchInput,
  StatusBadge,
  type BadgeVariant,
} from "../design-system/components";
import { BottomSheet, TopOverlay } from "./Overlay";

export type SyncState = "synced" | "pending" | "offline" | "failed";
export type HeaderOverlayType = "search" | "sync" | "profile" | null;

export interface SyncStateConfig {
  id: SyncState;
  label: string;
  connectionText: string;
  lastSynced: string;
  pendingCount: number;
  icon: LucideIcon;
  iconColorClass: string;
  badgeVariant: BadgeVariant;
}

export const syncStateConfig: Record<SyncState, SyncStateConfig> = {
  synced: {
    id: "synced",
    label: "Synced",
    connectionText: "Connected (simulated)",
    lastSynced: "Today, 10:24 AM",
    pendingCount: 0,
    icon: CloudCheck,
    iconColorClass: "text-success-solid",
    badgeVariant: "success",
  },
  pending: {
    id: "pending",
    label: "Pending",
    connectionText: "Connected · Uploading (simulated)",
    lastSynced: "Today, 10:12 AM",
    pendingCount: 3,
    icon: CloudUpload,
    iconColorClass: "text-warning-solid",
    badgeVariant: "warning",
  },
  offline: {
    id: "offline",
    label: "Offline",
    connectionText: "No connection (simulated)",
    lastSynced: "Today, 9:45 AM",
    pendingCount: 5,
    icon: CloudOff,
    iconColorClass: "text-neutral-solid",
    badgeVariant: "neutral",
  },
  failed: {
    id: "failed",
    label: "Sync failed",
    connectionText: "Sync interrupted (simulated)",
    lastSynced: "Yesterday, 6:30 PM",
    pendingCount: 2,
    icon: CloudAlert,
    iconColorClass: "text-error-solid",
    badgeVariant: "error",
  },
};

export interface HeaderActionsProps {
  syncState: SyncState;
  activeOverlay: HeaderOverlayType;
  onOpenOverlay: (overlay: Exclude<HeaderOverlayType, null>) => void;
  ownerInitials?: string;
  /** Hides the circular profile button on desktop (>= 1024px) when the sidebar displays it. */
  hideProfileOnDesktop?: boolean;
  /** Hides the global search trigger on screens that already provide an inline sticky search bar (e.g. /inventory). */
  hideSearchButton?: boolean;
}

/**
 * Compact header quick actions cluster:
 * - Global product search button (optional when page has inline search)
 * - Sync status cloud indicator
 * - Circular owner profile avatar (optionally hidden on desktop)
 *
 * All buttons enforce a strict 44px × 44px minimum touch target on one row.
 */
export function HeaderActions({
  syncState,
  activeOverlay,
  onOpenOverlay,
  ownerInitials = "SO",
  hideProfileOnDesktop = false,
  hideSearchButton = false,
}: HeaderActionsProps) {
  const sync = syncStateConfig[syncState];
  const SyncIcon = sync.icon;

  return (
    <div className="flex shrink-0 items-center gap-0.5 min-[360px]:gap-1">
      {/* A. Global product search */}
      {!hideSearchButton && (
        <button
          type="button"
          aria-label="Search products or SKU"
          aria-expanded={activeOverlay === "search"}
          aria-haspopup="dialog"
          onClick={() => onOpenOverlay("search")}
          className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-secondary transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
        >
          <Search size={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
      )}

      {/* B. Sync status indicator */}
      <button
        type="button"
        aria-label={`Sync status: ${sync.label}`}
        aria-expanded={activeOverlay === "sync"}
        aria-haspopup="dialog"
        onClick={() => onOpenOverlay("sync")}
        className={[
          "ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md transition-colors duration-100 hover:bg-bg-subtle active:bg-bg-muted",
          sync.iconColorClass,
        ].join(" ")}
      >
        <SyncIcon size={21} strokeWidth={1.9} aria-hidden="true" />
      </button>

      {/* C. Circular profile avatar */}
      <button
        type="button"
        aria-label={
          ownerInitials === "DS" ? "Open staff profile" : "Open owner profile"
        }
        aria-expanded={activeOverlay === "profile"}
        aria-haspopup="dialog"
        onClick={() => onOpenOverlay("profile")}
        className={[
          "ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-full transition-colors duration-100 hover:bg-bg-subtle active:bg-bg-muted",
          hideProfileOnDesktop ? "lg:hidden" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <span
          aria-hidden="true"
          className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full border border-brand-primary-border bg-brand-primary-soft text-[12px] font-bold tracking-[0.02em] text-fg-brand"
        >
          {ownerInitials}
        </span>
      </button>
    </div>
  );
}

/* ── Search Overlay ───────────────────────────────────────────────────────── */

export interface SearchOverlayProps {
  open: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  onClose: () => void;
}

/**
 * Temporary global product search overlay (no search logic implemented yet).
 */
export function SearchOverlay({
  open,
  query,
  onQueryChange,
  onClose,
}: SearchOverlayProps) {
  return (
    <TopOverlay open={open} label="Global product search" onClose={onClose}>
      <div className="flex items-center gap-2">
        <SearchInput
          autoFocus
          value={query}
          onChange={onQueryChange}
          placeholder="Search products or SKU"
          className="min-w-0 flex-1"
        />
        <button
          type="button"
          aria-label="Close search"
          onClick={onClose}
          className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
        >
          <X size={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-2.5 text-[12px] leading-4 text-fg-muted">
        Temporary search overlay preview — product search logic is not
        implemented yet.
      </p>
    </TopOverlay>
  );
}

/* ── Sync Status Bottom Sheet ─────────────────────────────────────────────── */

function watchController(update: () => void) {
  const worker = navigator.serviceWorker;
  worker?.addEventListener("controllerchange", update);
  return () => worker?.removeEventListener("controllerchange", update);
}

function OfflineStartup() {
  const ready = useSyncExternalStore(watchController, () =>
    Boolean(navigator.serviceWorker?.controller),
  );
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
      <dt className="text-fg-secondary">Offline startup</dt>
      <dd role="status" className="font-medium text-fg-primary">
        {ready ? "Ready" : "Not ready"}
      </dd>
    </div>
  );
}

export interface SyncStatusSheetProps {
  open: boolean;
  syncState: SyncState;
  queueInfo?: { pendingCount: number; lastSynced: string };
  onSyncNow?: () => void;
  onClose: () => void;
}

/**
 * Simulated sync status bottom sheet displaying connection state, last sync
 * timestamp, pending changes count, and a demo-only "Sync now" button.
 */
export function SyncStatusSheet({
  open,
  syncState,
  queueInfo,
  onSyncNow,
  onClose,
}: SyncStatusSheetProps) {
  const sync = syncStateConfig[syncState];
  const SyncIcon = sync.icon;
  const live = useOffline();

  return (
    <BottomSheet open={open} title="Sync status" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-edge-subtle bg-surface-subtle px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <SyncIcon
              size={22}
              strokeWidth={1.9}
              className={`shrink-0 ${sync.iconColorClass}`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-fg-primary">
                {sync.label}
              </div>
              <div className="text-[12px] text-fg-secondary">
                {syncState === "offline" && !navigator.onLine
                  ? "Device offline. Changes stay in this browser."
                  : live
                    ? live.enabled
                      ? "Cloud inventory"
                      : "Online only"
                    : sync.connectionText}
              </div>
            </div>
          </div>
          <StatusBadge variant={sync.badgeVariant}>
            {live ? "Cloud" : "Demo"}
          </StatusBadge>
        </div>

        <dl className="flex flex-col divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface">
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
            <dt className="text-fg-secondary">Last synced</dt>
            <dd className="ds-numeric font-medium text-fg-primary">
              {queueInfo?.lastSynced ?? sync.lastSynced}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
            <dt className="text-fg-secondary">Pending changes</dt>
            <dd className="ds-numeric font-semibold text-fg-primary">
              {queueInfo?.pendingCount ?? sync.pendingCount}
            </dd>
          </div>
          {queueInfo && <OfflineStartup />}
        </dl>

        <Button
          variant="primary"
          fullWidth
          disabled={syncState === "offline" || (!!live && !live.enabled)}
          onClick={onSyncNow}
        >
          Sync now
        </Button>

        <p className="text-center text-[12px] leading-4 text-fg-muted">
          {live ? (
            <Link onClick={onClose} to="/sync" className="underline">
              Open Sync Center
            </Link>
          ) : (
            "Simulated demo state only. No data is synchronized with a server."
          )}
        </p>
      </div>
    </BottomSheet>
  );
}

/* ── Profile Bottom Sheet ─────────────────────────────────────────────────── */

export interface ProfileSheetProps {
  open: boolean;
  onClose: () => void;
  ownerInitials?: string;
}

/**
 * Sample owner profile bottom sheet (no authentication or account actions).
 */
export function ProfileSheet({
  open,
  onClose,
  ownerInitials = "SO",
}: ProfileSheetProps) {
  return (
    <BottomSheet open={open} title="Profile" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3.5 rounded-lg border border-edge-subtle bg-surface-subtle p-3.5">
          <span
            aria-hidden="true"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-brand-primary-border bg-brand-primary-soft text-[16px] font-bold text-fg-brand"
          >
            {ownerInitials}
          </span>
          <div className="min-w-0">
            <div className="text-[16px] font-semibold leading-[22px] text-fg-primary">
              Shop Owner
            </div>
            <div className="text-[13px] text-fg-secondary">Owner</div>
          </div>
        </div>

        <dl className="flex flex-col divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface">
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
            <dt className="text-fg-secondary">Name</dt>
            <dd className="font-medium text-fg-primary">Shop Owner</dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
            <dt className="text-fg-secondary">Role</dt>
            <dd className="font-medium text-fg-primary">Owner</dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
            <dt className="text-fg-secondary">Business</dt>
            <dd className="font-medium text-fg-primary">APARTS Marketing</dd>
          </div>
        </dl>

        <p className="text-center text-[12px] leading-4 text-fg-muted">
          Sample profile preview. Authentication and account settings are not
          implemented yet.
        </p>
      </div>
    </BottomSheet>
  );
}
