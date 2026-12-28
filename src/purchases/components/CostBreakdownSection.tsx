import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { formatSupplierAmount } from "../../suppliers/utils/supplierFormatting";
import type { PurchaseCostSummary } from "../types/purchase";

export interface CostBreakdownSectionProps {
  summary: PurchaseCostSummary;
  amountsHidden: boolean;
  defaultExpanded?: boolean;
}

/**
 * Expandable "View Cost Breakdown" displaying proportional freight allocation
 * per product (mobile compact cards + desktop aligned financial table).
 * Clearly separates original purchase rate from calculated landed unit cost.
 */
export function CostBreakdownSection({
  summary,
  amountsHidden,
  defaultExpanded = false,
}: CostBreakdownSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (summary.lines.length === 0) return null;

  return (
    <section
      data-testid="cost-breakdown-section"
      className="overflow-hidden rounded-xl border border-edge-subtle bg-surface"
    >
      <button
        type="button"
        aria-expanded={expanded}
        data-testid="toggle-cost-breakdown"
        onClick={() => setExpanded((prev) => !prev)}
        className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-surface-subtle"
      >
        <div>
          <p className="text-[14px] font-semibold text-fg-primary">
            View Cost Breakdown
          </p>
          <p className="text-[11px] text-fg-muted">
            Proportional freight allocation (pending owner policy confirmation)
          </p>
        </div>
        {expanded ? (
          <ChevronUp size={18} className="shrink-0 text-fg-muted" />
        ) : (
          <ChevronDown size={18} className="shrink-0 text-fg-muted" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-edge-subtle">
          {/* Mobile compact cards */}
          <ul className="flex flex-col divide-y divide-edge-subtle md:hidden">
            {summary.lines.map((line) => (
              <li
                key={line.lineId}
                data-testid={`breakdown-card-${line.productSku}`}
                className="flex flex-col gap-1.5 px-4 py-3 text-[12px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-fg-primary">
                    {line.productName}
                  </p>
                  <span className="shrink-0 text-fg-muted">
                    {line.quantity} pcs
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  <span className="text-fg-secondary">Purchase Rate</span>
                  <span className="ds-numeric text-right font-medium text-fg-primary">
                    {line.unitRatePaise !== null
                      ? formatSupplierAmount(line.unitRatePaise, amountsHidden)
                      : "—"}
                  </span>
                  <span className="text-fg-secondary">Subtotal</span>
                  <span className="ds-numeric text-right font-medium text-fg-primary">
                    {formatSupplierAmount(
                      line.lineSubtotalPaise,
                      amountsHidden,
                    )}
                  </span>
                  <span className="text-fg-secondary">Allocated Freight</span>
                  <span className="ds-numeric text-right font-medium text-info-text">
                    {formatSupplierAmount(
                      line.allocatedFreightPaise,
                      amountsHidden,
                    )}
                  </span>
                  <span className="font-semibold text-fg-primary">
                    Landed Unit Cost
                  </span>
                  <span className="ds-numeric text-right font-bold text-fg-brand">
                    {line.landedUnitCostPaise !== null
                      ? `${formatSupplierAmount(line.landedUnitCostPaise, amountsHidden)}${line.hasFractionalUnitCost ? " ~" : ""}`
                      : "—"}
                  </span>
                  <span className="font-semibold text-fg-primary">
                    Total Landed Cost
                  </span>
                  <span className="ds-numeric text-right font-bold text-fg-primary">
                    {formatSupplierAmount(
                      line.landedLineCostPaise,
                      amountsHidden,
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop aligned table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-edge-subtle bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  <th className="py-2.5 pl-4 pr-3">Product</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5 text-right">Purchase Rate</th>
                  <th className="px-3 py-2.5 text-right">Subtotal</th>
                  <th className="px-3 py-2.5 text-right">Allocated Freight</th>
                  <th className="px-3 py-2.5 text-right">Landed Unit Cost</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Total Landed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle">
                {summary.lines.map((line) => (
                  <tr
                    key={line.lineId}
                    data-testid={`breakdown-row-${line.productSku}`}
                  >
                    <td className="py-2.5 pl-4 pr-3 font-medium text-fg-primary">
                      {line.productName}
                    </td>
                    <td className="ds-numeric px-3 py-2.5 text-right text-fg-secondary">
                      {line.quantity}
                    </td>
                    <td className="ds-numeric px-3 py-2.5 text-right text-fg-primary">
                      {line.unitRatePaise !== null
                        ? formatSupplierAmount(
                            line.unitRatePaise,
                            amountsHidden,
                          )
                        : "—"}
                    </td>
                    <td className="ds-numeric px-3 py-2.5 text-right text-fg-primary">
                      {formatSupplierAmount(
                        line.lineSubtotalPaise,
                        amountsHidden,
                      )}
                    </td>
                    <td className="ds-numeric px-3 py-2.5 text-right font-medium text-info-text">
                      {formatSupplierAmount(
                        line.allocatedFreightPaise,
                        amountsHidden,
                      )}
                    </td>
                    <td className="ds-numeric px-3 py-2.5 text-right font-bold text-fg-brand">
                      {line.landedUnitCostPaise !== null
                        ? `${formatSupplierAmount(line.landedUnitCostPaise, amountsHidden)}${line.hasFractionalUnitCost ? " ~" : ""}`
                        : "—"}
                    </td>
                    <td className="ds-numeric py-2.5 pl-3 pr-4 text-right font-bold text-fg-primary">
                      {formatSupplierAmount(
                        line.landedLineCostPaise,
                        amountsHidden,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-edge-subtle bg-surface-subtle px-4 py-2 text-[11px] text-fg-muted">
            <span>
              Allocated freight total:{" "}
              <strong className="ds-numeric text-fg-primary">
                {formatSupplierAmount(
                  summary.allocatedFreightTotalPaise,
                  amountsHidden,
                )}
              </strong>
            </span>
            <span>~ indicates rounded per-unit display</span>
          </div>
        </div>
      )}
    </section>
  );
}
