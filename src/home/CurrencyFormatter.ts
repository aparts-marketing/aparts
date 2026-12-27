export const MASKED_AMOUNT = "₹••••";

/**
 * Formats integer paise as Indian Rupees using en-IN grouping without
 * floating-point precision loss. Avoids unnecessary ".00" decimals while
 * preserving non-zero paise values.
 *
 * Examples:
 *   0         -> ₹0
 *   85000     -> ₹850
 *   125000    -> ₹1,250
 *   1875000   -> ₹18,750
 *   12500000  -> ₹1,25,000
 *   125050    -> ₹1,250.50
 */
export function formatINRPaise(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const isNegative = safe < 0;
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const remainder = abs % 100;
  const formattedRupees = rupees.toLocaleString("en-IN");
  const formatted =
    remainder === 0
      ? `₹${formattedRupees}`
      : `₹${formattedRupees}.${String(remainder).padStart(2, "0")}`;
  return isNegative ? `-${formatted}` : formatted;
}
