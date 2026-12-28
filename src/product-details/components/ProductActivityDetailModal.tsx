import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Archive,
  ArchiveRestore,
  ChevronRight,
  ExternalLink,
  History,
  IndianRupee,
  PackageOpen,
  Pencil,
  PlusCircle,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";
import { Button } from "../../design-system";
import { BottomSheet } from "../../layout/Overlay";
import type { UserRole } from "../../more/menuConfig";
import type { ProductHistoryEntry } from "../productHistoryTypes";
import {
  ACTIVITY_TYPE_META,
  formatHistoryAmount,
  formatHistoryQuantityDelta,
  formatHistoryTimestamp,
  formatPriceDifference,
  PRICE_TYPE_LABELS,
  projectHistoryEntryForRole,
} from "../productHistoryUtils";

export function ActivityTypeIcon({
  type,
  size = 16,
}: {
  type: ProductHistoryEntry["activityType"];
  size?: number;
}) {
  switch (type) {
    case "product_created":
      return <PlusCircle size={size} aria-hidden="true" />;
    case "product_updated":
      return <Pencil size={size} aria-hidden="true" />;
    case "opening_stock":
      return <PackageOpen size={size} aria-hidden="true" />;
    case "purchase_received":
      return <ShoppingBag size={size} aria-hidden="true" />;
    case "sale_completed":
      return <ShoppingCart size={size} aria-hidden="true" />;
    case "sales_return":
      return <ArrowDownLeft size={size} aria-hidden="true" />;
    case "purchase_return":
      return <ArrowUpRight size={size} aria-hidden="true" />;
    case "stock_adjustment":
      return <History size={size} aria-hidden="true" />;
    case "damaged_stock":
      return <AlertTriangle size={size} aria-hidden="true" />;
    case "price_updated":
      return <IndianRupee size={size} aria-hidden="true" />;
    case "product_archived":
      return <Archive size={size} aria-hidden="true" />;
    case "product_restored":
      return <ArchiveRestore size={size} aria-hidden="true" />;
    default:
      return <RotateCcw size={size} aria-hidden="true" />;
  }
}

export interface ProductActivityDetailModalProps {
  entry: ProductHistoryEntry | null;
  role: UserRole;
  hideFinancialAmounts?: boolean;
  onClose: () => void;
  onNavigateOriginal?: (route: string) => void;
}

/**
 * Displays complete relevant details for a selected history record inside a
 * mobile bottom sheet / desktop centered dialog. Re-applies role projection as
 * defense-in-depth so restricted purchase prices never render for employees.
 */
export function ProductActivityDetailModal({
  entry,
  role,
  hideFinancialAmounts = false,
  onClose,
  onNavigateOriginal,
}: ProductActivityDetailModalProps) {
  const safeEntry = entry ? projectHistoryEntryForRole(entry, role) : null;
  const meta = safeEntry ? ACTIVITY_TYPE_META[safeEntry.activityType] : null;
  const qtyDelta = safeEntry ? formatHistoryQuantityDelta(safeEntry) : null;
  const unitLabel = safeEntry?.unit ? ` ${safeEntry.unit}` : " pcs";
  const priceDiff =
    safeEntry && safeEntry.activityType === "price_updated"
      ? formatPriceDifference(
          safeEntry.previousPricePaise,
          safeEntry.newPricePaise,
          hideFinancialAmounts,
        )
      : null;

  const canShowAmount =
    Boolean(safeEntry) &&
    (role === "owner" || !safeEntry?.isOwnerOnlyFinancial);

  return (
    <BottomSheet
      open={Boolean(safeEntry)}
      title={meta?.label ?? "Activity Details"}
      onClose={onClose}
    >
      {safeEntry && meta && (
        <div
          data-testid="pd-activity-detail-modal"
          className="flex flex-col gap-3 text-[13px]"
        >
          {/* Top badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={[
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                meta.tone === "success"
                  ? "bg-success-soft text-success-text"
                  : meta.tone === "warning"
                    ? "bg-warning-soft text-warning-text"
                    : meta.tone === "danger"
                      ? "bg-error-soft text-error-text"
                      : meta.tone === "brand"
                        ? "bg-brand-primary-soft text-fg-brand"
                        : "bg-surface-subtle text-fg-secondary",
              ].join(" ")}
            >
              <ActivityTypeIcon type={safeEntry.activityType} size={13} />
              <span>{meta.label}</span>
            </span>

            <span className="rounded-full border border-edge-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-fg-muted">
              {safeEntry.source === "sample" ? "Sample Data" : "Recorded"}
            </span>

            {safeEntry.needsReview && (
              <span className="inline-flex items-center gap-1 rounded-full border border-error-border bg-error-soft px-2 py-0.5 text-[11px] font-semibold text-error-text">
                <AlertTriangle size={12} aria-hidden="true" />
                <span>Review Required</span>
              </span>
            )}
          </div>

          <dl className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface-subtle/40 px-3">
            <DetailRow
              label="Date & Time"
              value={formatHistoryTimestamp(safeEntry.timestamp)}
            />
            {safeEntry.referenceNumber && (
              <DetailRow
                label="Reference"
                value={safeEntry.referenceNumber}
                numeric
              />
            )}
            {safeEntry.staffMember && (
              <DetailRow label="Staff Member" value={safeEntry.staffMember} />
            )}
            {safeEntry.partyName && (
              <DetailRow
                label={
                  safeEntry.activityType === "purchase_received" ||
                  safeEntry.activityType === "purchase_return"
                    ? "Supplier"
                    : "Customer"
                }
                value={safeEntry.partyName}
              />
            )}
            {safeEntry.receiptStatus && (
              <DetailRow
                label="Receipt Status"
                value={safeEntry.receiptStatus}
              />
            )}
            {safeEntry.returnStatus && (
              <DetailRow label="Return Status" value={safeEntry.returnStatus} />
            )}

            {/* Stock Movement details (never invent quantities for manual stock!) */}
            {qtyDelta && (
              <DetailRow
                label={
                  safeEntry.movementDirection === "level_change"
                    ? "Stock Level"
                    : safeEntry.movementDirection === "in"
                      ? "Stock In"
                      : "Stock Out"
                }
                value={qtyDelta}
                numeric
              />
            )}
            {safeEntry.movementDirection !== "level_change" &&
              typeof safeEntry.previousQty === "number" && (
                <DetailRow
                  label="Previous Balance"
                  value={`${safeEntry.previousQty}${unitLabel}`}
                  numeric
                />
              )}
            {safeEntry.movementDirection !== "level_change" &&
              typeof safeEntry.updatedQty === "number" && (
                <DetailRow
                  label="Updated Balance"
                  value={`${safeEntry.updatedQty}${unitLabel}`}
                  numeric
                />
              )}

            {/* Price change details */}
            {safeEntry.activityType === "price_updated" &&
              safeEntry.priceType && (
                <>
                  <DetailRow
                    label="Price Type"
                    value={PRICE_TYPE_LABELS[safeEntry.priceType]}
                  />
                  <DetailRow
                    label="Previous Price"
                    value={formatHistoryAmount(
                      safeEntry.previousPricePaise,
                      hideFinancialAmounts,
                    )}
                    numeric
                  />
                  <DetailRow
                    label="New Price"
                    value={formatHistoryAmount(
                      safeEntry.newPricePaise,
                      hideFinancialAmounts,
                    )}
                    numeric
                  />
                  {priceDiff && (
                    <DetailRow label="Difference" value={priceDiff} numeric />
                  )}
                </>
              )}

            {/* Purchase / Sale amounts (owner-only stripped automatically for employees) */}
            {canShowAmount && typeof safeEntry.unitRatePaise === "number" && (
              <DetailRow
                label={
                  safeEntry.activityType === "purchase_received" ||
                  safeEntry.activityType === "purchase_return"
                    ? "Purchase Rate"
                    : "Selling Price"
                }
                value={formatHistoryAmount(
                  safeEntry.unitRatePaise,
                  hideFinancialAmounts,
                )}
                numeric
              />
            )}
            {canShowAmount &&
              typeof safeEntry.discountPaise === "number" &&
              safeEntry.discountPaise > 0 && (
                <DetailRow
                  label="Discount"
                  value={formatHistoryAmount(
                    safeEntry.discountPaise,
                    hideFinancialAmounts,
                  )}
                  numeric
                />
              )}
            {canShowAmount &&
              typeof safeEntry.totalAmountPaise === "number" && (
                <DetailRow
                  label="Total Amount"
                  value={formatHistoryAmount(
                    safeEntry.totalAmountPaise,
                    hideFinancialAmounts,
                  )}
                  numeric
                />
              )}

            {safeEntry.notesOrReason && (
              <DetailRow
                label="Notes / Reason"
                value={safeEntry.notesOrReason}
              />
            )}
          </dl>

          {/* Readable field diffs (Phase 09.2 product updates — never contains blobs) */}
          {safeEntry.changes && safeEntry.changes.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <h3 className="text-[12px] font-bold uppercase tracking-wide text-fg-muted">
                Changed Fields
              </h3>
              <ul className="flex flex-col gap-1.5">
                {safeEntry.changes.map((diff) => (
                  <li
                    key={diff.field}
                    className="rounded-lg border border-edge-subtle bg-surface p-2.5 text-[12px]"
                  >
                    <p className="font-semibold text-fg-primary">
                      {diff.label}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-fg-secondary">
                      <span className="line-through opacity-75">
                        {diff.previousValue}
                      </span>
                      <ChevronRight
                        size={12}
                        className="shrink-0 text-fg-muted"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-fg-primary">
                        {diff.nextValue}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Render original transaction link ONLY when route is genuinely wired */}
          {safeEntry.originalRoute && onNavigateOriginal && (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => onNavigateOriginal(safeEntry.originalRoute!)}
            >
              <ExternalLink size={15} aria-hidden="true" />
              <span>Open Original Transaction</span>
            </Button>
          )}

          <Button variant="primary" fullWidth onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    </BottomSheet>
  );
}

function DetailRow({
  label,
  value,
  numeric = false,
}: {
  label: string;
  value: string;
  numeric?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="shrink-0 text-fg-muted">{label}</dt>
      <dd
        className={[
          "min-w-0 break-words text-right font-medium text-fg-primary",
          numeric ? "ds-numeric" : "",
        ].join(" ")}
      >
        {value}
      </dd>
    </div>
  );
}
