import { useMemo } from "react";
import { BackupCenterPage } from "../backup/BackupCenterPage";
import { loadSyncState } from "../sync/SyncQueueRepository";

export default function BackupRoutePage() {
  const adapter = useMemo(() => {
    const records = loadSyncState().operations
      .filter((operation) => operation.status !== "synced")
      .map((operation) => ({ ...operation }));
    return {
      getPendingCount: () => records.length,
      getPendingRecords: () => records,
    };
  }, []);
  return <BackupCenterPage pendingSyncAdapter={adapter} />;
}
