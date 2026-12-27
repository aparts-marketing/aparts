import { Pencil, Plus, X } from "lucide-react";
import { useState } from "react";
import type { CompatibleModelEntry } from "./CategoryAttributeConfig";
import { CompatibleModelEditor } from "./CompatibleModelEditor";

export interface CompatibleModelsSectionProps {
  entries: readonly CompatibleModelEntry[];
  brandSuggestions?: readonly string[];
  onAdd: (
    brand: string,
    modelNumber: string,
  ) => { ok: boolean; error?: string };
  onUpdate: (
    id: string,
    brand: string,
    modelNumber: string,
  ) => { ok: boolean; error?: string };
  onRemove: (id: string) => void;
}

/**
 * Optional Compatible Models section (Phase 07.4 Part C).
 * Allows recording multiple appliance brand/model compatibility pairs on one
 * spare part without creating duplicate inventory records.
 */
export function CompatibleModelsSection({
  entries,
  brandSuggestions = [],
  onAdd,
  onUpdate,
  onRemove,
}: CompatibleModelsSectionProps) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div
      data-testid="compatible-models-section"
      className="flex w-full flex-col gap-2.5 border-t border-edge-subtle pt-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-[14px] font-semibold leading-5 text-fg-primary">
            Compatible Models
          </h3>
          <span className="rounded-full bg-bg-subtle px-2 py-0.5 text-[11px] font-medium leading-4 text-fg-muted">
            Optional
          </span>
        </div>
        {entries.length > 0 && (
          <span
            data-testid="compatible-models-count"
            className="ds-numeric text-[12px] font-medium text-fg-muted"
          >
            {entries.length} added
          </span>
        )}
      </div>

      <p className="text-[12px] leading-4 text-fg-muted">
        Record appliance models this spare part fits. One product stays linked
        to all matching models.
      </p>

      {entries.length > 0 && (
        <ul
          aria-label="Compatible appliance models"
          className="flex flex-col gap-2"
        >
          {entries.map((entry) => {
            const isEditing = editingId === entry.id;
            if (isEditing) {
              return (
                <li key={entry.id}>
                  <CompatibleModelEditor
                    mode="edit"
                    initialBrand={entry.brand}
                    initialModelNumber={entry.modelNumber}
                    brandSuggestions={brandSuggestions}
                    onSubmit={(brand, modelNumber) => {
                      const res = onUpdate(entry.id, brand, modelNumber);
                      if (res.ok) setEditingId(null);
                      return res;
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }

            const label = `${entry.brand} · ${entry.modelNumber}`;
            return (
              <li
                key={entry.id}
                data-testid="compatible-model-row"
                className="flex min-h-touch items-center justify-between gap-2 rounded-md border border-edge-subtle bg-surface-subtle pl-3 pr-1"
              >
                <span className="min-w-0 flex-1 break-words py-2 text-[14px] font-medium leading-5 text-fg-primary">
                  {label}
                </span>

                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    aria-label={`Edit compatible model ${label}`}
                    data-testid="compatible-model-edit"
                    onClick={() => {
                      setAdding(false);
                      setEditingId(entry.id);
                    }}
                    className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary"
                  >
                    <Pencil size={16} strokeWidth={1.9} aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    aria-label={`Remove compatible model ${label}`}
                    data-testid="compatible-model-remove"
                    onClick={() => onRemove(entry.id)}
                    className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-error-soft hover:text-error-text"
                  >
                    <X size={18} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <CompatibleModelEditor
          mode="add"
          brandSuggestions={brandSuggestions}
          onSubmit={(brand, modelNumber) => {
            const res = onAdd(brand, modelNumber);
            if (res.ok) setAdding(false);
            return res;
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button
          type="button"
          data-testid="add-compatible-model-btn"
          onClick={() => {
            setEditingId(null);
            setAdding(true);
          }}
          className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-edge-strong bg-surface px-4 text-[14px] font-semibold text-fg-brand transition-colors hover:bg-brand-primary-soft/50 sm:w-auto sm:self-start"
        >
          <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
          <span>Add Compatible Model</span>
        </button>
      )}
    </div>
  );
}
