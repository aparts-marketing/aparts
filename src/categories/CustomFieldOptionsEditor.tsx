import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { useState } from "react";
import type { CustomFieldOption } from "../data/apartsDb";
import { Button } from "../design-system/components";
import {
  MAX_OPTION_LABEL_LENGTH,
  moveItemById,
  normalizeOptionLabel,
  normalizeOptionLabelKey,
  reorderItems,
  toStableOptionId,
  validateOptionLabel,
} from "./customFieldRules";

export interface CustomFieldOptionsEditorProps {
  fieldIdPrefix: string;
  options: CustomFieldOption[];
  onChange: (next: CustomFieldOption[]) => void;
  error?: string;
}

/**
 * Reusable dropdown / multiselect options editor supporting:
 * - Add option with duplicate prevention
 * - Rename option while preserving stable option ID
 * - Reorder via drag-and-drop AND accessible Move Up / Move Down buttons
 * - Archive & Restore options (never permanently deletes saved selections)
 */
export function CustomFieldOptionsEditor({
  fieldIdPrefix,
  options,
  onChange,
  error,
}: CustomFieldOptionsEditorProps) {
  const [newLabel, setNewLabel] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const commitOrder = (ordered: CustomFieldOption[]) => {
    onChange(ordered.map((opt, idx) => ({ ...opt, displayOrder: idx * 10 })));
  };

  const handleAdd = () => {
    const err = validateOptionLabel(newLabel, options);
    if (err) {
      setAddError(err);
      return;
    }
    const label = normalizeOptionLabel(newLabel);
    const usedIds = new Set(options.map((o) => o.id));
    const nextOption: CustomFieldOption = {
      id: toStableOptionId(fieldIdPrefix, label, usedIds),
      label,
      labelKey: normalizeOptionLabelKey(label),
      displayOrder: options.length * 10,
      archived: false,
    };
    onChange([...options, nextOption]);
    setNewLabel("");
    setAddError(null);
  };

  const startEdit = (opt: CustomFieldOption) => {
    setEditingId(opt.id);
    setEditingLabel(opt.label);
    setEditError(null);
  };

  const saveEdit = () => {
    if (!editingId) return;
    const err = validateOptionLabel(editingLabel, options, editingId);
    if (err) {
      setEditError(err);
      return;
    }
    const label = normalizeOptionLabel(editingLabel);
    onChange(
      options.map((opt) =>
        opt.id === editingId
          ? { ...opt, label, labelKey: normalizeOptionLabelKey(label) }
          : opt,
      ),
    );
    setEditingId(null);
    setEditingLabel("");
    setEditError(null);
  };

  const toggleArchive = (optId: string) => {
    onChange(
      options.map((opt) =>
        opt.id === optId ? { ...opt, archived: !opt.archived } : opt,
      ),
    );
  };

  return (
    <div
      data-testid="custom-field-options-editor"
      className="flex flex-col gap-2.5 rounded-lg border border-edge-subtle bg-surface-subtle/60 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-fg-primary">
          Options
        </span>
        <span className="ds-numeric text-[12px] text-fg-muted">
          {options.filter((o) => !o.archived).length} active
        </span>
      </div>

      {/* Add new option row */}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <input
            type="text"
            value={newLabel}
            maxLength={MAX_OPTION_LABEL_LENGTH}
            placeholder="e.g. Copper"
            data-testid="custom-field-new-option-input"
            aria-label="New option label"
            onChange={(e) => {
              setNewLabel(e.target.value);
              if (addError) setAddError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[15px] text-fg-primary placeholder:text-fg-muted"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          leadingIcon={<Plus />}
          data-testid="custom-field-add-option-btn"
          onClick={handleAdd}
          className="shrink-0"
        >
          Add
        </Button>
      </div>

      {(addError || error) && (
        <p
          role="alert"
          data-testid="custom-field-options-error"
          className="flex items-start gap-1 text-[12px] font-medium text-error-text"
        >
          <AlertCircle
            size={14}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{addError ?? error}</span>
        </p>
      )}

      {options.length === 0 ? (
        <p className="rounded-md border border-dashed border-edge-default bg-surface px-3 py-3 text-center text-[12px] text-fg-muted">
          No options added yet. Add choices above.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {options.map((opt, index) => {
            const isEditing = editingId === opt.id;
            return (
              <li
                key={opt.id}
                draggable={!isEditing}
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => {
                  if (dragIndex !== null && dragIndex !== index) {
                    e.preventDefault();
                  }
                }}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== index) {
                    commitOrder(reorderItems(options, dragIndex, index));
                  }
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                data-testid={`custom-field-option-row-${index}`}
                className={[
                  "flex flex-wrap items-center gap-1.5 rounded-md border px-2 py-1.5",
                  opt.archived
                    ? "border-edge-subtle bg-bg-subtle/70"
                    : "border-edge-default bg-surface",
                  dragIndex === index && "opacity-60",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span
                  aria-hidden="true"
                  className="hidden cursor-grab text-fg-muted sm:inline-flex"
                >
                  <GripVertical size={15} strokeWidth={1.85} />
                </span>

                {isEditing ? (
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={editingLabel}
                        maxLength={MAX_OPTION_LABEL_LENGTH}
                        aria-label="Edit option label"
                        data-testid="custom-field-edit-option-input"
                        onChange={(e) => {
                          setEditingLabel(e.target.value);
                          if (editError) setEditError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            saveEdit();
                          } else if (e.key === "Escape") {
                            e.stopPropagation();
                            setEditingId(null);
                            setEditError(null);
                          }
                        }}
                        className="ds-focus-ring min-h-[36px] min-w-0 flex-1 rounded border border-edge-focus bg-surface px-2.5 text-[14px] text-fg-primary"
                      />
                      <button
                        type="button"
                        aria-label="Save option rename"
                        data-testid="custom-field-save-option-rename"
                        onClick={saveEdit}
                        className="ds-focus-ring inline-flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded bg-brand-primary text-fg-inverse hover:opacity-90"
                      >
                        <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel option rename"
                        onClick={() => {
                          setEditingId(null);
                          setEditError(null);
                        }}
                        className="ds-focus-ring inline-flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded border border-edge-default bg-surface text-fg-secondary hover:bg-bg-subtle"
                      >
                        <X size={16} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                    {editError && (
                      <p
                        role="alert"
                        className="text-[11px] font-medium text-error-text"
                      >
                        {editError}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <span
                      className={[
                        "min-w-0 flex-1 truncate pl-1 text-[14px] font-medium",
                        opt.archived
                          ? "text-fg-muted line-through"
                          : "text-fg-primary",
                      ].join(" ")}
                    >
                      {opt.label}
                    </span>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Move ${opt.label} up`}
                        disabled={index === 0}
                        data-testid={`custom-field-option-up-${index}`}
                        onClick={() =>
                          commitOrder(moveItemById(options, opt.id, "up"))
                        }
                        className="ds-focus-ring inline-flex h-[36px] w-[32px] items-center justify-center rounded text-fg-secondary hover:bg-bg-subtle disabled:opacity-35"
                      >
                        <ArrowUp size={15} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${opt.label} down`}
                        disabled={index === options.length - 1}
                        data-testid={`custom-field-option-down-${index}`}
                        onClick={() =>
                          commitOrder(moveItemById(options, opt.id, "down"))
                        }
                        className="ds-focus-ring inline-flex h-[36px] w-[32px] items-center justify-center rounded text-fg-secondary hover:bg-bg-subtle disabled:opacity-35"
                      >
                        <ArrowDown
                          size={15}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`Rename ${opt.label}`}
                        data-testid={`custom-field-option-edit-${index}`}
                        onClick={() => startEdit(opt)}
                        className="ds-focus-ring inline-flex h-[36px] w-[32px] items-center justify-center rounded text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary"
                      >
                        <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={
                          opt.archived
                            ? `Restore ${opt.label}`
                            : `Archive ${opt.label}`
                        }
                        data-testid={`custom-field-option-toggle-archive-${index}`}
                        onClick={() => toggleArchive(opt.id)}
                        className={[
                          "ds-focus-ring inline-flex h-[36px] w-[32px] items-center justify-center rounded",
                          opt.archived
                            ? "text-brand-primary hover:bg-brand-primary-soft"
                            : "text-warning-text hover:bg-warning-soft",
                        ].join(" ")}
                      >
                        {opt.archived ? (
                          <ArchiveRestore
                            size={15}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        ) : (
                          <Archive
                            size={15}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
