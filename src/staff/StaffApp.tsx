import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { StaffDashboard } from "./StaffDashboard";
import { createStaffPreviewRepository } from "./staffRepository";
import type { StaffFormValues, StaffRole } from "./types";

const staffRepo = createStaffPreviewRepository();

export default function StaffApp({ role }: { role: StaffRole }) {
  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 3000);
  };

  const members = useMemo(() => {
    void version;
    return staffRepo.listStaff();
  }, [version]);

  const permissionHistory = useMemo(() => {
    void version;
    return staffRepo.listPermissionHistory();
  }, [version]);

  const handleCreate = (values: StaffFormValues) => {
    const created = staffRepo.createStaff(values, role);
    setVersion((v) => v + 1);
    showToast(`Added ${created.fullName} (${created.staffRef}).`);
  };

  const handleUpdate = (id: string, values: StaffFormValues) => {
    const updated = staffRepo.updateStaff(id, values, role);
    setVersion((v) => v + 1);
    showToast(`Updated ${updated.fullName}.`);
  };

  const handleDeactivate = (id: string, reason: string) => {
    const updated = staffRepo.deactivateStaff(id, reason, role);
    setVersion((v) => v + 1);
    showToast(`${updated.fullName} marked Inactive.`);
  };

  const handleReactivate = (id: string) => {
    const updated = staffRepo.reactivateStaff(id, role);
    setVersion((v) => v + 1);
    showToast(`${updated.fullName} reactivated.`);
  };

  const handleSavePermissions = (
    memberId: string,
    nextMap: Parameters<typeof staffRepo.updateStaffPermissions>[1],
  ) => {
    const { member, event } = staffRepo.updateStaffPermissions(
      memberId,
      nextMap,
      role,
    );
    setVersion((v) => v + 1);
    showToast(
      event
        ? `Updated permissions for ${member.fullName}.`
        : "No permission changes made.",
    );
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      {" "}
      <StaffDashboard
        members={members}
        actorRole={role}
        permissionHistory={permissionHistory}
        onCreateStaff={handleCreate}
        onUpdateStaff={handleUpdate}
        onDeactivateStaff={handleDeactivate}
        onReactivateStaff={handleReactivate}
        onSavePermissions={handleSavePermissions}
      />
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(var(--staff-bottom,0px)+1rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-2 rounded-lg bg-secondary px-4 py-2.5 text-[13px] font-medium text-fg-inverse shadow-md"
        >
          <span className="truncate">{toast}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="inline-flex h-8 w-8 items-center justify-center rounded text-white/80 hover:bg-white/10"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
