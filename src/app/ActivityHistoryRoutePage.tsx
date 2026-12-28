import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { createStaffPreviewRepository } from "../staff/staffRepository";
import { ActivityHistoryPage } from "../activity-history/ActivityHistoryPage";
import type { AuditEvent } from "../activity-history/types";
import "../activity-history/auditPrint.css";
import { hasInternalHistory } from "./routes";

function loadPermissionEvents(): AuditEvent[] {
  const timeZone = "Asia/Kolkata";
  return createStaffPreviewRepository()
    .listPermissionHistory()
    .flatMap((change): AuditEvent[] => {
      const date = new Date(change.timestamp);
      if (
        !Number.isFinite(date.getTime()) ||
        !Array.isArray(change.grantedLabels) ||
        !Array.isArray(change.revokedLabels)
      )
        return [];
      return [
        {
          id: change.id,
          eventKey: "staff:" + change.id,
          timestampIso: date.toISOString(),
          date: date.toLocaleDateString("sv-SE", { timeZone }),
          timeLabel: date.toLocaleTimeString("en-IN", {
            timeZone,
            hour: "numeric",
            minute: "2-digit",
          }),
          staffId: "owner-1",
          staffName: change.actorName,
          staffRole: "owner",
          module: "staff_security",
          action: "permission_changed",
          entityName: change.staffName,
          reference: change.staffId,
          summary: "Staff permissions updated",
          isSensitive: true,
          sensitiveCategory: "permission_change",
          changes: [
            ...change.grantedLabels.map((field) => ({
              field,
              previous: "Off",
              updated: "On",
            })),
            ...change.revokedLabels.map((field) => ({
              field,
              previous: "On",
              updated: "Off",
            })),
          ],
        },
      ];
    });
}
export default function ActivityHistoryRoutePage() {
  const navigate = useNavigate();
  const [hidden, setHidden] = useFinancialPrivacy();
  const changes = useMemo(loadPermissionEvents, []);
  return (
    <ActivityHistoryPage
      role="owner"
      initialHideFinancials={hidden}
      onPrivacyChange={setHidden}
      permissionChangeEvents={changes}
      onBack={() =>
        hasInternalHistory()
          ? navigate(-1)
          : navigate("/more", { replace: true })
      }
    />
  );
}
