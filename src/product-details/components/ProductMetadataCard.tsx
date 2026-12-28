import { StatusBadge } from "../../design-system";
import {
  formatProductTimestamp,
  getSyncStatusLabel,
} from "../productDetailsUtils";
import type { ProductDetailsRecord } from "../types";

export interface ProductMetadataCardProps {
  record: ProductDetailsRecord;
}

/**
 * Product Metadata card displaying ONLY genuinely available fields:
 * Created date, Last updated date, Sync status, and Product reference.
 */
export function ProductMetadataCard({ record }: ProductMetadataCardProps) {
  const createdText = formatProductTimestamp(record.createdAt);
  const updatedText = formatProductTimestamp(record.updatedAt);
  const syncInfo = record.syncStatus
    ? getSyncStatusLabel(record.syncStatus)
    : null;
  const reference = record.productReference?.trim() || null;

  if (!createdText && !updatedText && !syncInfo && !reference) {
    return null;
  }

  return (
    <section
      data-testid="pd-metadata-card"
      className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
    >
      <h2 className="text-[15px] font-bold leading-5 text-fg-primary">
        Product Metadata
      </h2>

      <dl className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface-subtle/60 px-3.5 text-[13px]">
        {reference && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="font-medium text-fg-secondary">Product Reference</dt>
            <dd
              data-testid="pd-meta-reference"
              className="ds-numeric text-right font-semibold text-fg-primary"
            >
              {reference}
            </dd>
          </div>
        )}

        {syncInfo && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="font-medium text-fg-secondary">Sync Status</dt>
            <dd data-testid="pd-meta-sync">
              <StatusBadge variant={syncInfo.variant} dot>
                {syncInfo.label}
              </StatusBadge>
            </dd>
          </div>
        )}

        {createdText && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="font-medium text-fg-secondary">Created</dt>
            <dd
              data-testid="pd-meta-created"
              className="ds-numeric text-right font-medium text-fg-primary"
            >
              {createdText}
            </dd>
          </div>
        )}

        {updatedText && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="font-medium text-fg-secondary">Last Updated</dt>
            <dd
              data-testid="pd-meta-updated"
              className="ds-numeric text-right font-medium text-fg-primary"
            >
              {updatedText}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
