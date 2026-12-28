import { browserTransactions } from "../home/transactionSource";
import { shopDay, readPurchases } from "../integration/records";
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
  const changes = useMemo(
    () => [
      ...loadPermissionEvents(),
      ...(readPurchases()?.receipts ?? [])
        .filter((r) => !r.operationId.startsWith("seed-"))
        .map((r): AuditEvent => ({
          id: r.id,
          eventKey: "goods:" + r.id,
          timestampIso: r.timestamp,
          date: shopDay(r.timestamp),
          timeLabel: new Date(r.timestamp).toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "numeric",
            minute: "2-digit",
          }),
          staffId: "owner-1",
          staffName: r.actor,
          staffRole: "owner",
          module: "suppliers_purchases",
          action: "goods_received",
          entityName: r.billRef,
          reference: r.receiptRef,
          summary: "Goods received",
          changes: [],
          syncStatus: "local_only",
          isSensitive: false,
        })),
      ...browserTransactions().map((t): AuditEvent => {
        const action =
          t.status === "cancelled"
            ? "invoice_cancelled"
            : t.type === "sale"
              ? "bill_created"
              : t.type === "sales_return"
                ? "sales_return"
                : t.type === "payment_received"
                  ? "payment_received"
                  : t.type === "payment_made"
                    ? "supplier_payment"
                    : "purchase_recorded";
        return {
          id: t.id,
          eventKey: "local:" + t.id,
          timestampIso: t.occurredAt,
          date: shopDay(t.occurredAt),
          timeLabel: new Date(t.occurredAt).toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "numeric",
            minute: "2-digit",
          }),
          staffId: "owner-1",
          staffName: "Shop Owner",
          staffRole: "owner",
          module:
            t.type === "purchase" || t.type === "payment_made"
              ? "suppliers_purchases"
              : t.type === "payment_received"
                ? "customers_payments"
                : "billing_sales",
          action,
          entityName: t.partyName || t.reference || t.id,
          reference: t.reference || t.id,
          summary: action.replaceAll("_", " "),
          changes: [],
          syncStatus: "local_only",
          isSensitive: t.status === "cancelled",
        };
      }),
    ],
    [],
  );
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
