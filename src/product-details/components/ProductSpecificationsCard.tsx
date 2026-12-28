import { Lock } from "lucide-react";
import type { UserRole } from "../../more/menuConfig";
import { normalizeCompatibleModels } from "../productDetailsUtils";
import type { ProductDetailsRecord } from "../types";

export interface ProductSpecificationsCardProps {
  record: ProductDetailsRecord;
  role: UserRole;
}

/**
 * Product Specifications card displaying ONLY recorded, supported information:
 * - Product model, part number, dynamic category-specific attributes
 * - Compatible models
 * - Product description
 * - Non-sensitive notes & owner-only internal notes (never exposed to employees)
 */
export function ProductSpecificationsCard({
  record,
  role,
}: ProductSpecificationsCardProps) {
  const isOwner = role === "owner";
  const { product } = record;
  const compatibleModels = normalizeCompatibleModels(product.compatibleModels);
  const hasCoreSpecs =
    Boolean(product.modelNumber?.trim()) ||
    Boolean(record.partNumber?.trim()) ||
    record.dynamicAttributes.length > 0;
  const internalNotes = isOwner
    ? record.ownerOnly?.internalNotes?.trim() || null
    : null;
  const publicNotes = record.publicNotes?.trim() || null;
  const description = record.description?.trim() || null;

  const hasAnyContent =
    hasCoreSpecs ||
    compatibleModels.length > 0 ||
    Boolean(description) ||
    Boolean(publicNotes) ||
    Boolean(internalNotes);

  return (
    <section
      data-testid="pd-specifications-card"
      className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
    >
      <h2 className="text-[15px] font-bold leading-5 text-fg-primary">
        Specifications
      </h2>

      {!hasAnyContent ? (
        <p className="rounded-lg border border-dashed border-edge-default bg-surface-subtle px-3.5 py-4 text-[13px] text-fg-muted">
          No specifications recorded for this product.
        </p>
      ) : (
        <div className="flex flex-col gap-3 text-[13px]">
          {hasCoreSpecs && (
            <dl className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface-subtle/60 px-3.5">
              {product.modelNumber?.trim() && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="font-medium text-fg-secondary">Model</dt>
                  <dd className="ds-numeric text-right font-semibold text-fg-primary">
                    {product.modelNumber.trim()}
                  </dd>
                </div>
              )}

              {record.partNumber?.trim() && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="font-medium text-fg-secondary">Part Number</dt>
                  <dd className="ds-numeric text-right font-semibold text-fg-primary">
                    {record.partNumber.trim()}
                  </dd>
                </div>
              )}

              {record.dynamicAttributes.map((attr) => (
                <div
                  key={attr.key}
                  className="flex items-center justify-between gap-4 py-2.5"
                >
                  <dt className="font-medium text-fg-secondary">
                    {attr.label}
                  </dt>
                  <dd className="text-right font-semibold text-fg-primary">
                    {attr.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {compatibleModels.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <h3 className="text-[12px] font-semibold text-fg-secondary">
                Compatible Models
              </h3>
              <ul className="flex flex-wrap gap-1.5">
                {compatibleModels.map((model) => (
                  <li
                    key={model}
                    className="rounded-full border border-edge-default bg-surface-subtle px-2.5 py-1 text-[12px] font-medium text-fg-primary"
                  >
                    {model}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {description && (
            <div className="flex flex-col gap-1">
              <h3 className="text-[12px] font-semibold text-fg-secondary">
                Description
              </h3>
              <p className="leading-5 text-fg-primary">{description}</p>
            </div>
          )}

          {publicNotes && (
            <div className="rounded-lg border border-edge-subtle bg-surface-subtle px-3 py-2.5">
              <h3 className="text-[12px] font-semibold text-fg-secondary">
                Notes
              </h3>
              <p className="mt-0.5 leading-5 text-fg-primary">{publicNotes}</p>
            </div>
          )}

          {internalNotes && (
            <div
              data-testid="pd-owner-notes"
              className="rounded-lg border border-info-border bg-info-soft/60 px-3 py-2.5"
            >
              <h3 className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-info-text">
                <Lock size={12} aria-hidden="true" />
                <span>Owner Notes</span>
              </h3>
              <p className="mt-0.5 leading-5 text-fg-primary">
                {internalNotes}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
