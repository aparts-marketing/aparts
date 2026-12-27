import { AlertCircle } from "lucide-react";
import { useId } from "react";
import type { ExistingProductReference } from "./useProductForm";

export interface ProductNameFieldProps {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: string;
  exactDuplicate?: ExistingProductReference | null;
  /** When true, caller renders the rich Phase 07.3 DuplicateProductWarning card below. */
  hideBuiltInDuplicateBox?: boolean;
  id?: string;
}

/**
 * Controlled Product Name input (Phase 07.1–07.3).
 *
 * - Always uses at least 16px font size across all viewports to prevent mobile
 *   browser zoom and keep spare-part model numbers legible.
 * - Preserves exact user-entered text, Unicode characters, model numbers,
 *   hyphens, decimal points, slashes, brackets, and measurement symbols.
 * - Avoids auto-focusing on mount so mobile keyboards never pop unexpectedly.
 */
export function ProductNameField({
  value,
  onChange,
  onBlur,
  error,
  exactDuplicate,
  hideBuiltInDuplicateBox = false,
  id,
}: ProductNameFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const noteId = `${inputId}-note`;
  const duplicateId = `${inputId}-duplicate`;

  const showBuiltInDup = Boolean(exactDuplicate && !hideBuiltInDuplicateBox);
  const describedBy =
    [noteId, showBuiltInDup ? duplicateId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-[14px] font-semibold leading-5 text-fg-primary"
      >
        Product Name{" "}
        <span className="text-error-solid" aria-hidden="true">
          *
        </span>
      </label>

      <div
        className={[
          "flex min-h-touch w-full items-center rounded-md border bg-surface px-3 transition-colors duration-150",
          error || exactDuplicate
            ? "border-error-solid focus-within:border-error-solid focus-within:shadow-[var(--ds-focus-ring-error)]"
            : "border-edge-default focus-within:border-edge-focus focus-within:shadow-[var(--ds-focus-ring)]",
        ].join(" ")}
      >
        <input
          id={inputId}
          name="productName"
          type="text"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          required
          value={value}
          placeholder="Enter product name"
          aria-required="true"
          aria-invalid={error || exactDuplicate ? true : undefined}
          aria-describedby={describedBy}
          data-testid="product-name-input"
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          className="min-h-touch w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none"
        />
      </div>

      {error ? (
        <p
          id={noteId}
          role="alert"
          data-testid="product-name-error"
          className="flex items-start gap-1.5 text-[13px] font-medium leading-[18px] text-error-text"
        >
          <AlertCircle
            size={15}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{error}</span>
        </p>
      ) : (
        <p id={noteId} className="text-[12px] leading-[17px] text-fg-muted">
          Example: Prestige Pressure Cooker Gasket 5L
        </p>
      )}

      {showBuiltInDup && exactDuplicate && (
        <div
          id={duplicateId}
          role="alert"
          data-testid="product-name-duplicate"
          className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[13px] leading-[18px] text-error-text"
        >
          <AlertCircle
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className="font-semibold">
              A product with this name already exists.
            </p>
            <p className="mt-0.5 break-words text-[12px] text-error-text/90">
              Existing SKU:{" "}
              <span className="ds-numeric font-mono font-semibold">
                {exactDuplicate.sku}
              </span>
              {exactDuplicate.archived ? " (Archived)" : ""}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
