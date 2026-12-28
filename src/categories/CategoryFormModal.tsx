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
import type { CategoryRecord } from "../data/apartsDb";
import { CategoryRepositoryError } from "../data/categoryRepository";
import { Button, TextInput } from "../design-system/components";
import { CATEGORY_ICON_OPTIONS } from "./categoryIcons";
import { CategoryIcon } from "./CategoryIcon";
import {
  hasCategoryFormChanges,
  MAX_CATEGORY_DESCRIPTION_LENGTH,
  MAX_CATEGORY_NAME_LENGTH,
  validateCategoryDescription,
  validateCategoryName,
} from "./categoryRules";

export interface CategoryFormSubmitValues {
  name: string;
  iconKey: string | null;
  description: string | null;
}

export interface CategoryFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialCategory?: CategoryRecord | null;
  existingCategories: readonly CategoryRecord[];
  onClose: () => void;
  onSave: (
    values: CategoryFormSubmitValues,
    options: { addAnother: boolean },
  ) => Promise<void>;
}

interface FormSnapshot {
  name: string;
  iconKey: string | null;
  description: string;
}

function snapshotFromCategory(cat?: CategoryRecord | null): FormSnapshot {
  if (!cat) {
    return { name: "", iconKey: null, description: "" };
  }
  return {
    name: cat.name,
    iconKey: cat.iconKey ?? null,
    description: cat.description ?? "",
  };
}

/**
 * Add / Edit Category form rendered as a bottom sheet on mobile and a centered
 * modal on tablet/desktop. Includes:
 * - Required Category Name with normalized case-insensitive duplicate checking
 * - Optional Lucide icon picker
 * - Optional Description field
 * - Cancel, Save Category, and Save & Add Another (create mode)
 * - Unsaved changes confirmation before discarding edits
 */
export function CategoryFormModal({
  open,
  mode,
  initialCategory,
  existingCategories,
  onClose,
  onSave,
}: CategoryFormModalProps) {
  const initialSnapshot = useMemo(
    () =>
      mode === "edit"
        ? snapshotFromCategory(initialCategory)
        : snapshotFromCategory(null),
    [initialCategory, mode],
  );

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

  // Reset form cleanly whenever opened or switched to a different category.
  useEffect(() => {
    if (!open) return;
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

  const isDirty = useMemo(
    () =>
      hasCategoryFormChanges({ name, iconKey, description }, initialSnapshot),
    [description, iconKey, initialSnapshot, name],
  );

  const nameValidation = useMemo(
    () =>
      validateCategoryName(
        name,
        existingCategories,
        mode === "edit" ? initialCategory?.id : undefined,
      ),
    [existingCategories, initialCategory?.id, mode, name],
  );

  const descError = useMemo(
    () => validateCategoryDescription(description),
    [description],
  );

  const visibleNameError =
    nameTouched || submitAttempted ? nameValidation.error : undefined;

  const requestClose = useCallback(() => {
    if (savingLockRef.current) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [isDirty, onClose]);

  // Body scroll lock & escape key handling.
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
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else {
          requestClose();
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, requestClose, showDiscardConfirm]);

  // Focus category name input only on wider screens so mobile keyboards don't jump unexpectedly.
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

    if (!nameValidation.valid || descError) {
      return;
    }

    savingLockRef.current = true;
    setSaving(true);
    try {
      await onSave(
        {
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
          `"${nameValidation.trimmed}" saved. Add another category.`,
        );
        requestAnimationFrame(() => nameInputRef.current?.focus());
      }
    } catch (err) {
      if (err instanceof CategoryRepositoryError) {
        setSaveError(err.userMessage);
      } else {
        setSaveError("Unable to save category. Please try again.");
      }
    } finally {
      savingLockRef.current = false;
      setSaving(false);
    }
  };

  if (!open) return null;

  const title = mode === "create" ? "Add Category" : "Edit Category";

  return createPortal(
    <div
      role="presentation"
      onClick={requestClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="category-form-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-xl border border-edge-subtle bg-surface shadow-lg md:max-h-[88dvh] md:rounded-xl"
      >
        {/* Mobile grab bar */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        {/* Header */}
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
            data-testid="category-form-close"
            onClick={requestClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary disabled:opacity-50"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable form body */}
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
                data-testid="category-form-inline-notice"
                className="rounded-md border border-success-border bg-success-soft px-3 py-2 text-[13px] font-medium leading-[18px] text-success-text"
              >
                {inlineNotice}
              </div>
            )}

            {saveError && (
              <div
                role="alert"
                data-testid="category-form-save-error"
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

            {/* Category Name */}
            <TextInput
              label="Category Name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (saveError) setSaveError(null);
                if (inlineNotice) setInlineNotice(null);
              }}
              onBlur={() => setNameTouched(true)}
              placeholder="e.g. Mixer Grinder"
              maxLength={MAX_CATEGORY_NAME_LENGTH + 10}
              error={visibleNameError}
              disabled={saving}
              data-testid="category-name-input"
              {...({ ref: nameInputRef } as Record<string, unknown>)}
            />

            {/* Optional Category Icon Picker */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium leading-[18px] text-fg-primary">
                  Category Icon{" "}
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
                aria-label="Choose category icon"
                data-testid="category-icon-picker"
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
                      data-testid={`category-icon-option-${option.key}`}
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
                  {description.trim().length}/{MAX_CATEGORY_DESCRIPTION_LENGTH}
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
                placeholder="Short note about spare parts in this category"
                data-testid="category-description-input"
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

          {/* Sticky Footer Actions */}
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-end md:rounded-b-xl md:px-5 md:pb-3.5">
            <Button
              variant="outline"
              disabled={saving}
              onClick={requestClose}
              data-testid="category-form-cancel"
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>

            {mode === "create" && (
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => void handleSubmit(true)}
                data-testid="category-form-save-another"
                className="w-full border-brand-primary text-brand-primary hover:bg-brand-primary-soft sm:w-auto"
              >
                Save &amp; Add Another
              </Button>
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={saving}
              data-testid="category-form-save"
              className="w-full sm:w-auto"
            >
              {saving
                ? "Saving..."
                : mode === "create"
                  ? "Save Category"
                  : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>

      {/* Unsaved Changes Confirmation */}
      {showDiscardConfirm && (
        <div
          role="presentation"
          onClick={(e) => {
            e.stopPropagation();
            setShowDiscardConfirm(false);
          }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#142338]/55 p-4"
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="discard-category-title"
            data-testid="category-discard-dialog"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-edge-subtle bg-surface p-5 shadow-xl"
          >
            <h3
              id="discard-category-title"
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
                data-testid="category-discard-continue"
              >
                Continue Editing
              </Button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                data-testid="category-discard-confirm"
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
