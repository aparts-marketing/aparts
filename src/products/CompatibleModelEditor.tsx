import { AlertCircle } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../design-system/components";

export interface CompatibleModelEditorProps {
  mode: "add" | "edit";
  initialBrand?: string;
  initialModelNumber?: string;
  brandSuggestions?: readonly string[];
  onSubmit: (
    brand: string,
    modelNumber: string,
  ) => { ok: boolean; error?: string };
  onCancel: () => void;
}

/**
 * Compact inline editor for adding or editing a compatible appliance model
 * (Appliance Brand + Appliance Model Number).
 * Preserves exact model identifiers without auto-correction.
 */
export function CompatibleModelEditor({
  mode,
  initialBrand = "",
  initialModelNumber = "",
  brandSuggestions = [],
  onSubmit,
  onCancel,
}: CompatibleModelEditorProps) {
  const [brand, setBrand] = useState(initialBrand);
  const [modelNumber, setModelNumber] = useState(initialModelNumber);
  const [error, setError] = useState<string | null>(null);
  const brandId = useId();
  const modelId = useId();
  const datalistId = useId();
  const brandInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    brandInputRef.current?.focus({ preventScroll: true });
  }, []);

  const handleSave = () => {
    const result = onSubmit(brand, modelNumber);
    if (!result.ok) {
      setError(result.error ?? "Unable to save compatible model.");
      return;
    }
    setError(null);
  };

  return (
    <div
      data-testid="compatible-model-editor"
      className="flex flex-col gap-3 rounded-lg border border-brand-primary-border bg-surface-subtle p-3"
    >
      <p className="text-[13px] font-semibold leading-[18px] text-fg-primary">
        {mode === "add" ? "Add Compatible Model" : "Edit Compatible Model"}
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={brandId}
            className="text-[12px] font-semibold leading-4 text-fg-secondary"
          >
            Appliance Brand
          </label>
          <input
            ref={brandInputRef}
            id={brandId}
            list={brandSuggestions.length > 0 ? datalistId : undefined}
            type="text"
            autoComplete="off"
            value={brand}
            placeholder="e.g. Samsung"
            data-testid="compatible-model-brand-input"
            onChange={(e) => {
              setBrand(e.target.value);
              if (error) setError(null);
            }}
            className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:border-edge-focus focus:outline-none"
          />
          {brandSuggestions.length > 0 && (
            <datalist id={datalistId}>
              {brandSuggestions.map((opt) => (
                <option key={opt} value={opt} />
              ))}
            </datalist>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={modelId}
            className="text-[12px] font-semibold leading-4 text-fg-secondary"
          >
            Appliance Model Number
          </label>
          <input
            id={modelId}
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            value={modelNumber}
            placeholder="e.g. SAMPLE-WM-100"
            data-testid="compatible-model-number-input"
            onChange={(e) => {
              setModelNumber(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSave();
              }
            }}
            className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:border-edge-focus focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <p
          role="alert"
          data-testid="compatible-model-error"
          className="flex items-start gap-1 text-[12px] font-medium leading-4 text-error-text"
        >
          <AlertCircle
            size={14}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{error}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          data-testid="compatible-model-cancel"
          onClick={onCancel}
          className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-primary transition-colors hover:bg-bg-subtle"
        >
          Cancel
        </button>

        <Button
          type="button"
          variant="primary"
          data-testid="compatible-model-save"
          onClick={handleSave}
          className="min-h-touch px-4 text-[14px]"
        >
          {mode === "add" ? "Add Model" : "Save Model"}
        </Button>
      </div>
    </div>
  );
}
