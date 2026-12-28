import { AlertCircle, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { CategoryRecord, SubcategoryRecord } from "../data/apartsDb";
import { CategoryRepositoryError } from "../data/categoryRepository";
import { Button, Dropdown, TextInput } from "../design-system/components";
import { CATEGORY_ICON_OPTIONS } from "./categoryIcons";
import { CategoryIcon } from "./CategoryIcon";
import {
  hasSubcategoryFormChanges,
  MAX_SUBCATEGORY_DESCRIPTION_LENGTH,
  MAX_SUBCATEGORY_NAME_LENGTH,
  validateSubcategoryDescription,
  validateSubcategoryName,
} from "./subcategoryRules";

export interface SubcategoryFormSubmitValues {
  parentId: string;
  name: string;
  iconKey: string | null;
  description: string | null;
}

export interface SubcategoryFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  categories: readonly CategoryRecord[];
  existingSubcategories: readonly SubcategoryRecord[];
  /** Auto-selected parent category ID (e.g. from Category Details or Add Product). */
  defaultParentId?: string | null;
  /** Lock the parent selector when invoked inline (e.g. Add Product). */
  lockParentCategory?: boolean;
  /** Hide "Save & Add Another" when creating inline inside Add Product. */
  hideSaveAndAddAnother?: boolean;
  initialSubcategory?: SubcategoryRecord | null;
  /** Total linked product count preventing parent category reassignment during edit. */
  linkedProductCount?: number;
  onClose: () => void;
  onSave: (
    values: SubcategoryFormSubmitValues,
    options: { addAnother: boolean },
  ) => Promise<void>;
}

interface SubFormSnapshot {
  parentId: string;
  name: string;
  iconKey: string | null;
  description: string;
}

function buildSnapshot(
  mode: "create" | "edit",
  initialSubcategory: SubcategoryRecord | null | undefined,
  defaultParentId: string | null | undefined,
): SubFormSnapshot {
  if (mode === "edit" && initialSubcategory) {
    return {
      parentId: initialSubcategory.parentId,
      name: initialSubcategory.name,
      iconKey: initialSubcategory.iconKey ?? null,
      description: initialSubcategory.description ?? "",
    };
  }
  return {
    parentId: defaultParentId ?? "",
    name: "",
    iconKey: null,
    description: "",
  };
}

/**
 * Add / Edit Subcategory modal (bottom sheet on mobile, centered modal on desktop).
 *
 * - Validates normalized case-insensitive duplicates scoped strictly to parentId
 *   (so identical names under different parents remain valid).
 * - Blocks changing parent category when products are already linked.
 * - Supports Save & Add Another and unsaved-changes confirmation.
 */
export function SubcategoryFormModal({
  open,
  mode,
  categories,
  existingSubcategories,
  defaultParentId,
  lockParentCategory = false,
  hideSaveAndAddAnother = false,
  initialSubcategory,
  linkedProductCount = 0,
  onClose,
  onSave,
}: SubcategoryFormModalProps) {
  const initialSnapshot = useMemo(
    () => buildSnapshot(mode, initialSubcategory, defaultParentId),
    [defaultParentId, initialSubcategory, mode],
  );

  const [parentId, setParentId] = useState(initialSnapshot.parentId);
  const [name, setName] = useState(initialSnapshot.name);
  const [iconKey, setIconKey] = useState<string | null>(
    initialSnapshot.iconKey,
  );
  const [description, setDescription] = useState(initialSnapshot.description);
  const [nameTouched, setNameTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  const savingLockRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const descId = useId();
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    setParentId(initialSnapshot.parentId);
    setName(initialSnapshot.name);
    setIconKey(initialSnapshot.iconKey);
    setDescription(initialSnapshot.description);
    setNameTouched(false);
    setSubmitAttempted(false);
    setSaving(false);
    savingLockRef.current = false;
    setSaveError(null);
    setShowDiscardConfirm(false);
    setInlineNotice(null);
  }, [initialSnapshot, open]);

  const parentDisabled =
    lockParentCategory || (mode === "edit" && linkedProductCount > 0);

  const selectableParentOptions = useMemo(() => {
    const items = categories.filter(
      (c) => !c.archived || c.id === initialSnapshot.parentId,
    );
    return [
      { value: "", label: "Select parent category" },
      ...items.map((c) => ({
        value: c.id,
        label: c.archived ? `${c.name} (Archived)` : c.name,
      })),
    ];
  }, [categories, initialSnapshot.parentId]);

  const isDirty = useMemo(
    () =>
      hasSubcategoryFormChanges(
        { parentId, name, iconKey, description },
        initialSnapshot,
      ),
    [description, iconKey, initialSnapshot, name, parentId],
  );

  const nameValidation = useMemo(
    () =>
      validateSubcategoryName(
        name,
        parentId,
        existingSubcategories,
        mode === "edit" ? initialSubcategory?.id : undefined,
      ),
    [existingSubcategories, initialSubcategory?.id, mode, name, parentId],
  );

  const descError = useMemo(
    () => validateSubcategoryDescription(description),
    [description],
  );

  const visibleParentError =
    submitAttempted && !parentId ? "Select a parent category." : undefined;
  const visibleNameError =
    parentId && (nameTouched || submitAttempted)
      ? nameValidation.error
      : undefined;

  const requestClose = useCallback(() => {
    if (savingLockRef.current) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [isDirty, onClose]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else {
          requestClose();
        }
      }
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [open, requestClose, showDiscardConfirm]);

  useEffect(() => {
    if (!open) return;
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      const timer = window.setTimeout(() => nameInputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const handleSubmit = async (addAnother: boolean) => {
    if (savingLockRef.current) return;
    setSubmitAttempted(true);
    setNameTouched(true);
    setSaveError(null);
    setInlineNotice(null);

    if (!parentId || !nameValidation.valid || descError) {
      return;
    }

    savingLockRef.current = true;
    setSaving(true);
    try {
      await onSave(
        {
          parentId,
          name: nameValidation.trimmed,
          iconKey,
          description: description.trim() || null,
        },
        { addAnother },
      );

      if (addAnother && mode === "create") {
        setName("");
        setIconKey(null);
        setDescription("");
        setNameTouched(false);
        setSubmitAttempted(false);
        setSaveError(null);
        setInlineNotice(
          `"${nameValidation.trimmed}" saved. Add another subcategory.`,
        );
        requestAnimationFrame(() => nameInputRef.current?.focus());
      }
    } catch (err) {
      setSaveError(
        err instanceof CategoryRepositoryError
          ? err.userMessage
          : "Unable to save subcategory. Please try again.",
      );
    } finally {
      savingLockRef.current = false;
      setSaving(false);
    }
  };

  if (!open) return null;

  const title = mode === "create" ? "Add Subcategory" : "Edit Subcategory";

  return createPortal(
    <div
      role="presentation"
      onClick={(e) => {
        e.stopPropagation();
        requestClose();
      }}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="subcategory-form-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-xl border border-edge-subtle bg-surface shadow-lg md:max-h-[88dvh] md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        <div className="flex min-h-[54px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2 md:px-5">
          <h2
            id={titleId}
            className="text-[17px] font-semibold leading-6 text-fg-primary"
          >
            {title}
          </h2>
          <button
            type="button"
            disabled={saving}
            aria-label={`Close ${title}`}
            data-testid="subcategory-form-close"
            onClick={requestClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary disabled:opacity-50"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit(false);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:px-5">
            {inlineNotice && (
              <div
                role="status"
                data-testid="subcategory-form-inline-notice"
                className="rounded-md border border-success-border bg-success-soft px-3 py-2 text-[13px] font-medium leading-[18px] text-success-text"
              >
                {inlineNotice}
              </div>
            )}

            {saveError && (
              <div
                role="alert"
                data-testid="subcategory-form-save-error"
                className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium leading-[18px] text-error-text"
              >
                <AlertCircle
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />
                <span>{saveError}</span>
              </div>
            )}

            {/* Parent Category */}
            <Dropdown
              label="Parent Category"
              required
              value={parentId}
              disabled={parentDisabled || saving}
              options={selectableParentOptions}
              error={visibleParentError}
              helperText={
                mode === "edit" && linkedProductCount > 0
                  ? `Cannot be changed because ${linkedProductCount} ${linkedProductCount === 1 ? "product is" : "products are"} linked.`
                  : undefined
              }
              onChange={(e) => {
                setParentId(e.target.value);
                if (saveError) setSaveError(null);
              }}
              data-testid="subcategory-parent-select"
            />

            {/* Subcategory Name */}
            <TextInput
              label="Subcategory Name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (saveError) setSaveError(null);
                if (inlineNotice) setInlineNotice(null);
              }}
              onBlur={() => setNameTouched(true)}
              placeholder="e.g. Motor"
              maxLength={MAX_SUBCATEGORY_NAME_LENGTH + 10}
              error={visibleNameError}
              disabled={saving}
              data-testid="subcategory-name-input"
              {...({ ref: nameInputRef } as Record<string, unknown>)}
            />

            {/* Optional Icon Picker */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium leading-[18px] text-fg-primary">
                  Icon{" "}
                  <span className="font-normal text-fg-muted">(Optional)</span>
                </span>
                {iconKey && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setIconKey(null)}
                    className="ds-focus-ring inline-flex min-h-[28px] items-center rounded px-1.5 text-[12px] font-medium text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary"
                  >
                    Clear icon
                  </button>
                )}
              </div>

              <div
                role="group"
                aria-label="Choose subcategory icon"
                data-testid="subcategory-icon-picker"
                className="grid grid-cols-6 gap-1.5 sm:grid-cols-9"
              >
                {CATEGORY_ICON_OPTIONS.map((option) => {
                  const selected = iconKey === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      disabled={saving}
                      aria-label={option.label}
                      aria-pressed={selected}
                      title={option.label}
                      data-testid={`subcategory-icon-option-${option.key}`}
                      onClick={() => setIconKey(selected ? null : option.key)}
                      className={[
                        "ds-focus-ring inline-flex h-touch w-full items-center justify-center rounded-md border transition-colors duration-100",
                        selected
                          ? "border-brand-primary bg-brand-primary-soft text-brand-primary shadow-xs"
                          : "border-edge-subtle bg-surface text-fg-secondary hover:border-edge-default hover:bg-surface-subtle hover:text-fg-primary",
                      ].join(" ")}
                    >
                      <CategoryIcon iconKey={option.key} size={19} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Description */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={descId}
                  className="text-[13px] font-medium leading-[18px] text-fg-primary"
                >
                  Description{" "}
                  <span className="font-normal text-fg-muted">(Optional)</span>
                </label>
                <span className="ds-numeric text-[12px] leading-4 text-fg-muted">
                  {description.trim().length}/
                  {MAX_SUBCATEGORY_DESCRIPTION_LENGTH}
                </span>
              </div>
              <textarea
                id={descId}
                rows={3}
                value={description}
                disabled={saving}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (inlineNotice) setInlineNotice(null);
                }}
                placeholder="Short note about parts in this subcategory"
                data-testid="subcategory-description-input"
                className={[
                  "w-full resize-none rounded-md border bg-surface px-3 py-2.5 text-[16px] leading-[22px] text-fg-primary shadow-xs placeholder:text-fg-muted focus:outline-none sm:text-[14px]",
                  descError
                    ? "border-error-solid focus:border-error-solid focus:shadow-[var(--ds-focus-ring-error)]"
                    : "border-edge-default focus:border-edge-focus focus:shadow-[var(--ds-focus-ring)]",
                  saving && "cursor-not-allowed bg-surface-disabled opacity-70",
                ]
                  .filter(Boolean)
                  .join(" ")}
              />
              {descError && (
                <p
                  role="alert"
                  className="text-[12px] font-medium leading-4 text-error-text"
                >
                  {descError}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-end md:rounded-b-xl md:px-5 md:pb-3.5">
            <Button
              variant="outline"
              disabled={saving}
              onClick={requestClose}
              data-testid="subcategory-form-cancel"
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>

            {mode === "create" && !hideSaveAndAddAnother && (
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => void handleSubmit(true)}
                data-testid="subcategory-form-save-another"
                className="w-full border-brand-primary text-brand-primary hover:bg-brand-primary-soft sm:w-auto"
              >
                Save &amp; Add Another
              </Button>
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={saving}
              data-testid="subcategory-form-save"
              className="w-full sm:w-auto"
            >
              {saving
                ? "Saving..."
                : mode === "create"
                  ? "Save Subcategory"
                  : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>

      {showDiscardConfirm && (
        <div
          role="presentation"
          onClick={(e) => {
            e.stopPropagation();
            setShowDiscardConfirm(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#142338]/55 p-4"
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="discard-subcategory-title"
            data-testid="subcategory-discard-dialog"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-edge-subtle bg-surface p-5 shadow-xl"
          >
            <h3
              id="discard-subcategory-title"
              className="text-[16px] font-semibold leading-[22px] text-fg-primary"
            >
              Discard changes?
            </h3>
            <p className="mt-2 text-[14px] leading-5 text-fg-secondary">
              You have unsaved changes. Are you sure you want to close without
              saving?
            </p>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                onClick={() => setShowDiscardConfirm(false)}
                data-testid="subcategory-discard-continue"
              >
                Continue Editing
              </Button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                data-testid="subcategory-discard-confirm"
                className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md border border-error-solid bg-error-solid px-4 text-[14px] font-semibold text-fg-inverse shadow-xs transition-colors duration-100 hover:brightness-95"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
