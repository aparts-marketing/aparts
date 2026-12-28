import { AlertCircle, ChevronDown, Eye, Lock, Plus, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type {
  CategoryRecord,
  CustomFieldOption,
  CustomFieldRecord,
  CustomFieldType,
  SubcategoryRecord,
} from "../data/apartsDb";
import { CategoryRepositoryError } from "../data/categoryRepository";
import { Button } from "../design-system/components";
import type {
  AttributeFieldDefinition,
  AttributeFieldType,
  CustomAttributeValue,
} from "../products/CategoryAttributeConfig";
import { DynamicAttributeField } from "../products/DynamicAttributeField";
import { CustomFieldOptionsEditor } from "./CustomFieldOptionsEditor";
import {
  COMMON_CUSTOM_FIELD_UNITS,
  CUSTOM_FIELD_TYPES,
  hasCustomFieldFormChanges,
  isOptionFieldType,
  MAX_FIELD_NAME_LENGTH,
  MAX_HELPER_TEXT_LENGTH,
  MAX_PLACEHOLDER_LENGTH,
  MAX_UNIT_LENGTH,
  normalizeFieldName,
  normalizeUnitValue,
  supportsUnitFieldType,
  validateCustomFieldInput,
  type CustomFieldFormDraft,
} from "./customFieldRules";

export interface CustomFieldFormSubmitValues {
  categoryId: string;
  subcategoryId: string | null;
  name: string;
  type: CustomFieldType;
  unit: string | null;
  units?: string[];
  options?: CustomFieldOption[];
  placeholder: string | null;
  helperText: string | null;
  showInPreview: boolean;
  searchable: boolean;
  filterable: boolean;
}

export interface CustomFieldFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  category: CategoryRecord;
  subcategories: readonly SubcategoryRecord[];
  existingFields: readonly CustomFieldRecord[];
  defaultSubcategoryId?: string | null;
  initialField?: CustomFieldRecord | null;
  affectedProductCount?: number;
  onClose: () => void;
  onSave: (
    values: CustomFieldFormSubmitValues,
    options: { addAnother: boolean },
  ) => Promise<void>;
}

function buildInitialDraft(
  mode: "create" | "edit",
  defaultSubcategoryId: string | null | undefined,
  initialField: CustomFieldRecord | null | undefined,
): CustomFieldFormDraft {
  if (mode === "edit" && initialField) {
    return {
      name: initialField.name,
      type: initialField.type,
      subcategoryId: initialField.subcategoryId,
      unit: initialField.unit ?? initialField.units?.[0] ?? "",
      units: initialField.units ? [...initialField.units] : [],
      options: initialField.options
        ? initialField.options
            .slice()
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((o) => ({ ...o }))
        : [],
      placeholder: initialField.placeholder ?? "",
      helperText: initialField.helperText ?? "",
      showInPreview: initialField.showInPreview,
      searchable: initialField.searchable,
      filterable: initialField.filterable,
    };
  }
  return {
    name: "",
    type: "text",
    subcategoryId: defaultSubcategoryId ?? null,
    unit: "",
    units: [],
    options: [],
    placeholder: "",
    helperText: "",
    showInPreview: true,
    searchable: true,
    filterable: true,
  };
}

/**
 * Responsive Add / Edit Custom Field dialog.
 * - Mobile (< md): Bottom sheet with safe-area padding
 * - Desktop (>= md): Centered modal
 * - Live interactive field preview reusing the real DynamicAttributeField
 * - Advanced options collapsed by default
 */
export function CustomFieldFormModal({
  open,
  mode,
  category,
  subcategories,
  existingFields,
  defaultSubcategoryId = null,
  initialField = null,
  affectedProductCount = 0,
  onClose,
  onSave,
}: CustomFieldFormModalProps) {
  const titleId = useId();
  const nameInputId = useId();
  const typeSelectId = useId();
  const subSelectId = useId();
  const unitInputId = useId();
  const nameRef = useRef<HTMLInputElement | null>(null);

  const [initialDraft, setInitialDraft] = useState<CustomFieldFormDraft>(() =>
    buildInitialDraft(mode, defaultSubcategoryId, initialField),
  );
  const [draft, setDraft] = useState<CustomFieldFormDraft>(initialDraft);
  const [customUnitInput, setCustomUnitInput] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [previewValue, setPreviewValue] = useState<
    CustomAttributeValue | undefined
  >(undefined);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const savingLockRef = useRef(false);

  const categorySubcategories = useMemo(
    () =>
      subcategories
        .filter(
          (s) =>
            s.parentId === category.id &&
            (!s.archived || s.id === draft.subcategoryId),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [category.id, draft.subcategoryId, subcategories],
  );

  useEffect(() => {
    if (!open) return;
    const next = buildInitialDraft(mode, defaultSubcategoryId, initialField);
    setInitialDraft(next);
    setDraft(next);
    setCustomUnitInput("");
    setAdvancedOpen(false);
    setPreviewValue(undefined);
    setSubmitAttempted(false);
    setServerError(null);
    setDiscardConfirmOpen(false);
    requestAnimationFrame(() => nameRef.current?.focus());
  }, [defaultSubcategoryId, initialField, mode, open]);

  const isDirty = useMemo(
    () => hasCustomFieldFormChanges(draft, initialDraft),
    [draft, initialDraft],
  );

  const isLockedByProducts = mode === "edit" && affectedProductCount > 0;
  const isUnitLocked =
    isLockedByProducts &&
    Boolean(initialField && supportsUnitFieldType(initialField.type)) &&
    Boolean(normalizeUnitValue(initialField?.unit ?? initialField?.units?.[0]));

  const validation = useMemo(
    () =>
      validateCustomFieldInput(
        {
          id: mode === "edit" ? initialField?.id : undefined,
          categoryId: category.id,
          subcategoryId: draft.subcategoryId,
          name: draft.name,
          type: draft.type,
          unit: draft.unit,
          units: draft.units,
          options: draft.options,
        },
        existingFields,
        {
          affectedProductCount: mode === "edit" ? affectedProductCount : 0,
          previousField: mode === "edit" ? initialField : null,
        },
      ),
    [
      affectedProductCount,
      category.id,
      draft.name,
      draft.options,
      draft.subcategoryId,
      draft.type,
      draft.unit,
      draft.units,
      existingFields,
      initialField,
      mode,
    ],
  );

  const hasValidationErrors = Boolean(
    validation.nameError ||
    validation.optionsError ||
    validation.typeError ||
    validation.unitError,
  );

  const requestClose = useCallback(() => {
    if (saving) return;
    if (isDirty) {
      setDiscardConfirmOpen(true);
      return;
    }
    onClose();
  }, [isDirty, onClose, saving]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (discardConfirmOpen) {
          setDiscardConfirmOpen(false);
        } else {
          requestClose();
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [discardConfirmOpen, open, requestClose]);

  const activeUnitsForPreview = useMemo(() => {
    if (!supportsUnitFieldType(draft.type)) return undefined;
    const list: string[] = [];
    const primary = normalizeUnitValue(draft.unit);
    if (primary) list.push(primary);
    for (const u of draft.units) {
      const clean = normalizeUnitValue(u);
      if (clean && !list.some((x) => x.toLowerCase() === clean.toLowerCase())) {
        list.push(clean);
      }
    }
    return list.length > 0 ? list : undefined;
  }, [draft.type, draft.unit, draft.units]);

  const previewDefinition = useMemo<AttributeFieldDefinition>(
    () => ({
      id: "live-preview",
      label: normalizeFieldName(draft.name) || "Field Name Preview",
      type: draft.type as AttributeFieldType,
      unit: normalizeUnitValue(draft.unit) || activeUnitsForPreview?.[0],
      units: activeUnitsForPreview,
      options: draft.options.filter((o) => !o.archived).map((o) => o.label),
      optionItems: draft.options.map((o) => ({
        id: o.id,
        label: o.label,
        archived: o.archived,
      })),
      placeholder: draft.placeholder.trim() || undefined,
      helperText: draft.helperText.trim() || undefined,
      displayOrder: 0,
    }),
    [
      activeUnitsForPreview,
      draft.helperText,
      draft.name,
      draft.options,
      draft.placeholder,
      draft.type,
      draft.unit,
    ],
  );

  const handleToggleAlternateUnit = (unit: string) => {
    const clean = normalizeUnitValue(unit);
    if (!clean) return;
    if (!draft.unit) {
      setDraft((prev) => ({ ...prev, unit: clean, units: [clean] }));
      return;
    }
    if (draft.type === "measurement") {
      // Primary unit stays locked when products exist; allow toggling extra alternate units.
      if (clean.toLowerCase() === draft.unit.toLowerCase()) {
        if (!isUnitLocked) {
          const remaining = draft.units.filter(
            (u) => u.toLowerCase() !== clean.toLowerCase(),
          );
          setDraft((prev) => ({
            ...prev,
            unit: remaining[0] ?? "",
            units: remaining,
          }));
        }
        return;
      }
      const exists = draft.units.some(
        (u) => u.toLowerCase() === clean.toLowerCase(),
      );
      if (exists) {
        setDraft((prev) => ({
          ...prev,
          units: prev.units.filter(
            (u) => u.toLowerCase() !== clean.toLowerCase(),
          ),
        }));
      } else {
        setDraft((prev) => ({
          ...prev,
          units: [
            ...new Set([prev.unit, ...prev.units, clean].filter(Boolean)),
          ],
        }));
      }
    } else if (!isUnitLocked) {
      setDraft((prev) => ({
        ...prev,
        unit: prev.unit.toLowerCase() === clean.toLowerCase() ? "" : clean,
        units: prev.unit.toLowerCase() === clean.toLowerCase() ? [] : [clean],
      }));
    }
  };

  const handleAddCustomUnit = () => {
    const clean = normalizeUnitValue(customUnitInput);
    if (!clean || clean.length > MAX_UNIT_LENGTH) return;
    handleToggleAlternateUnit(clean);
    setCustomUnitInput("");
  };

  const handleSubmit = async (addAnother: boolean) => {
    if (savingLockRef.current) return;
    setSubmitAttempted(true);
    setServerError(null);
    if (hasValidationErrors) return;

    savingLockRef.current = true;
    setSaving(true);
    try {
      const units =
        supportsUnitFieldType(draft.type) && activeUnitsForPreview
          ? activeUnitsForPreview
          : undefined;
      await onSave(
        {
          categoryId: category.id,
          subcategoryId: draft.subcategoryId,
          name: normalizeFieldName(draft.name),
          type: draft.type,
          unit: supportsUnitFieldType(draft.type)
            ? normalizeUnitValue(draft.unit) || units?.[0] || null
            : null,
          units,
          options: isOptionFieldType(draft.type) ? draft.options : undefined,
          placeholder: draft.placeholder.trim() || null,
          helperText: draft.helperText.trim() || null,
          showInPreview: draft.showInPreview,
          searchable: draft.searchable,
          filterable: draft.filterable,
        },
        { addAnother },
      );

      if (addAnother && mode === "create") {
        const fresh = buildInitialDraft("create", draft.subcategoryId, null);
        setInitialDraft(fresh);
        setDraft(fresh);
        setCustomUnitInput("");
        setPreviewValue(undefined);
        setSubmitAttempted(false);
        requestAnimationFrame(() => nameRef.current?.focus());
      }
    } catch (err) {
      setServerError(
        err instanceof CategoryRepositoryError
          ? err.userMessage
          : "Unable to save custom field. Please try again.",
      );
    } finally {
      savingLockRef.current = false;
      setSaving(false);
    }
  };

  if (!open || typeof document === "undefined") return null;

  const showUnitConfig = supportsUnitFieldType(draft.type);
  const showOptionsConfig = isOptionFieldType(draft.type);
  const selectedTypeMeta = CUSTOM_FIELD_TYPES.find((t) => t.id === draft.type);
  const lockedTypeChoices = new Set<CustomFieldType>(
    isLockedByProducts && initialField
      ? initialField.type === "text" || initialField.type === "textarea"
        ? ["text", "textarea"]
        : initialField.type === "number"
          ? ["number", "decimal"]
          : [initialField.type]
      : CUSTOM_FIELD_TYPES.map((t) => t.id),
  );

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
        data-testid="custom-field-form-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:max-h-[90dvh] md:rounded-xl"
      >
        {/* Mobile grab handle */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        {/* Header */}
        <div className="flex min-h-[56px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2.5 md:px-5">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="truncate text-[17px] font-bold leading-6 text-fg-primary"
            >
              {mode === "create" ? "Add Custom Field" : "Edit Custom Field"}
            </h2>
            <p className="truncate text-[12px] text-fg-muted">
              {category.name}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            data-testid="custom-field-modal-close"
            onClick={requestClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-5">
          <div className="flex flex-col gap-4">
            {serverError && (
              <div
                role="alert"
                data-testid="custom-field-server-error"
                className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium text-error-text"
              >
                <AlertCircle
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />
                <span>{serverError}</span>
              </div>
            )}

            {isLockedByProducts && (
              <div
                data-testid="custom-field-locked-notice"
                className="flex items-start gap-2 rounded-md border border-info-border bg-info-soft px-3 py-2 text-[12px] leading-[17px] text-info-text"
              >
                <Lock
                  size={14}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />
                <span>
                  {affectedProductCount}{" "}
                  {affectedProductCount === 1 ? "product has" : "products have"}{" "}
                  saved values. Renaming preserves all values; incompatible type
                  and unit changes are locked.
                </span>
              </div>
            )}

            {/* Field Name */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={nameInputId}
                className="text-[13px] font-semibold text-fg-primary"
              >
                Field Name <span className="text-error-solid">*</span>
              </label>
              <input
                ref={nameRef}
                id={nameInputId}
                type="text"
                maxLength={MAX_FIELD_NAME_LENGTH}
                value={draft.name}
                placeholder="e.g. Winding Type, Shaft Diameter"
                data-testid="custom-field-name-input"
                aria-invalid={
                  submitAttempted && validation.nameError ? true : undefined
                }
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, name: e.target.value }));
                  if (serverError) setServerError(null);
                }}
                className={[
                  "ds-focus-ring min-h-touch w-full rounded-md border bg-surface px-3 text-[16px] text-fg-primary placeholder:text-fg-muted",
                  submitAttempted && validation.nameError
                    ? "border-error-solid"
                    : "border-edge-default focus:border-edge-focus",
                ].join(" ")}
              />
              {(submitAttempted || draft.name.trim().length > 0) &&
                validation.nameError && (
                  <p
                    role="alert"
                    data-testid="custom-field-name-error"
                    className="text-[12px] font-medium text-error-text"
                  >
                    {validation.nameError}
                  </p>
                )}
            </div>

            {/* Field Type & Applicable Subcategory */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={typeSelectId}
                  className="text-[13px] font-semibold text-fg-primary"
                >
                  Field Type <span className="text-error-solid">*</span>
                </label>
                <div className="relative">
                  <select
                    id={typeSelectId}
                    value={draft.type}
                    data-testid="custom-field-type-select"
                    onChange={(e) => {
                      const nextType = e.target.value as CustomFieldType;
                      setDraft((prev) => ({
                        ...prev,
                        type: nextType,
                        unit: supportsUnitFieldType(nextType) ? prev.unit : "",
                        units: supportsUnitFieldType(nextType)
                          ? prev.units
                          : [],
                      }));
                      setPreviewValue(undefined);
                    }}
                    className="ds-focus-ring min-h-touch w-full appearance-none rounded-md border border-edge-default bg-surface py-2 pr-8 pl-3 text-[15px] font-medium text-fg-primary"
                  >
                    {CUSTOM_FIELD_TYPES.map((t) => (
                      <option
                        key={t.id}
                        value={t.id}
                        disabled={!lockedTypeChoices.has(t.id)}
                      >
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-fg-muted"
                  />
                </div>
                {selectedTypeMeta && (
                  <p className="text-[11px] text-fg-muted">
                    Example: {selectedTypeMeta.example}
                  </p>
                )}
                {validation.typeError && (
                  <p
                    role="alert"
                    className="text-[12px] font-medium text-error-text"
                  >
                    {validation.typeError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={subSelectId}
                  className="text-[13px] font-semibold text-fg-primary"
                >
                  Applicable Subcategory
                </label>
                <div className="relative">
                  <select
                    id={subSelectId}
                    value={draft.subcategoryId ?? ""}
                    disabled={mode === "edit"}
                    data-testid="custom-field-subcategory-select"
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        subcategoryId: e.target.value || null,
                      }))
                    }
                    className="ds-focus-ring min-h-touch w-full appearance-none rounded-md border border-edge-default bg-surface py-2 pr-8 pl-3 text-[15px] font-medium text-fg-primary disabled:bg-bg-subtle disabled:text-fg-muted"
                  >
                    <option value="">All in {category.name} (Inherited)</option>
                    {categorySubcategories.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                        {sub.archived ? " (Archived)" : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-fg-muted"
                  />
                </div>
                <p className="text-[11px] text-fg-muted">
                  {draft.subcategoryId
                    ? "Shown only for the selected subcategory."
                    : "Inherited by all subcategories in this category."}
                </p>
              </div>
            </div>

            {/* Unit Management (only for measurement / number / decimal) */}
            {showUnitConfig && (
              <div
                data-testid="custom-field-unit-section"
                className="flex flex-col gap-2 rounded-lg border border-edge-subtle bg-surface-subtle/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={unitInputId}
                    className="text-[13px] font-semibold text-fg-primary"
                  >
                    Unit{" "}
                    <span className="font-normal text-fg-muted">
                      (Optional)
                    </span>
                  </label>
                  {draft.unit && (
                    <span className="rounded bg-brand-primary-soft px-2 py-0.5 text-[11px] font-semibold text-fg-brand">
                      Primary: {draft.unit}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {COMMON_CUSTOM_FIELD_UNITS.map((unit) => {
                    const isPrimary =
                      draft.unit.toLowerCase() === unit.toLowerCase();
                    const isSelected =
                      isPrimary ||
                      (draft.type === "measurement" &&
                        draft.units.some(
                          (u) => u.toLowerCase() === unit.toLowerCase(),
                        ));
                    return (
                      <button
                        key={unit}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={isUnitLocked && isPrimary}
                        data-testid={`unit-chip-${unit}`}
                        onClick={() => handleToggleAlternateUnit(unit)}
                        className={[
                          "ds-focus-ring inline-flex min-h-[36px] items-center rounded-full border px-2.5 text-[12px] font-semibold transition-colors",
                          isPrimary
                            ? "border-brand-primary bg-brand-primary text-fg-inverse"
                            : isSelected
                              ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                              : "border-edge-default bg-surface text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary",
                        ].join(" ")}
                      >
                        {unit}
                      </button>
                    );
                  })}
                </div>

                {/* Custom unit input */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    id={unitInputId}
                    type="text"
                    maxLength={MAX_UNIT_LENGTH}
                    value={customUnitInput}
                    placeholder="Custom unit (e.g. RPM, bar)"
                    data-testid="custom-field-custom-unit-input"
                    onChange={(e) => setCustomUnitInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomUnit();
                      }
                    }}
                    className="ds-focus-ring min-h-[40px] min-w-0 flex-1 rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary placeholder:text-fg-muted"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    leadingIcon={<Plus />}
                    disabled={!customUnitInput.trim()}
                    data-testid="custom-field-add-unit-btn"
                    onClick={handleAddCustomUnit}
                  >
                    Add
                  </Button>
                </div>

                {validation.unitError && (
                  <p
                    role="alert"
                    className="text-[12px] font-medium text-error-text"
                  >
                    {validation.unitError}
                  </p>
                )}
              </div>
            )}

            {/* Dropdown / Multiple Select Options Editor */}
            {showOptionsConfig && (
              <CustomFieldOptionsEditor
                fieldIdPrefix={initialField?.id ?? "draft-field"}
                options={draft.options}
                error={submitAttempted ? validation.optionsError : undefined}
                onChange={(nextOptions) =>
                  setDraft((prev) => ({ ...prev, options: nextOptions }))
                }
              />
            )}

            {/* Live Interactive Field Preview */}
            <div
              data-testid="custom-field-live-preview"
              className="flex flex-col gap-2 rounded-lg border border-dashed border-edge-strong bg-surface-subtle/50 p-3.5"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-muted">
                <Eye size={13} strokeWidth={2} aria-hidden="true" />
                <span>Live Field Preview (Optional in Add Product)</span>
              </div>
              <DynamicAttributeField
                definition={previewDefinition}
                value={previewValue}
                onChange={setPreviewValue}
              />
            </div>

            {/* Collapsible Advanced Configuration Options (collapsed by default) */}
            <div className="rounded-lg border border-edge-subtle bg-surface">
              <button
                type="button"
                aria-expanded={advancedOpen}
                data-testid="custom-field-advanced-toggle"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-[13px] font-semibold text-fg-primary"
              >
                <span>Advanced Options</span>
                <ChevronDown
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={[
                    "shrink-0 text-fg-muted transition-transform duration-150",
                    advancedOpen && "rotate-180",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                />
              </button>

              {advancedOpen && (
                <div
                  data-testid="custom-field-advanced-panel"
                  className="flex flex-col gap-3 border-t border-edge-subtle px-3.5 py-3"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label className="text-[12px] font-semibold text-fg-secondary">
                        Placeholder Text (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={MAX_PLACEHOLDER_LENGTH}
                        value={draft.placeholder}
                        placeholder="e.g. Enter wattage"
                        data-testid="custom-field-placeholder-input"
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            placeholder: e.target.value,
                          }))
                        }
                        className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary placeholder:text-fg-muted"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[12px] font-semibold text-fg-secondary">
                        Helper Text (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={MAX_HELPER_TEXT_LENGTH}
                        value={draft.helperText}
                        placeholder="Short hint shown below input"
                        data-testid="custom-field-helper-input"
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            helperText: e.target.value,
                          }))
                        }
                        className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary placeholder:text-fg-muted"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col divide-y divide-edge-subtle rounded-md border border-edge-subtle">
                    {(
                      [
                        {
                          key: "showInPreview",
                          label: "Show in Product Preview",
                          desc: "Display this value inside quick previews.",
                        },
                        {
                          key: "searchable",
                          label: "Enable Search",
                          desc: "Allow finding products by this value.",
                        },
                        {
                          key: "filterable",
                          label: "Enable Inventory Filter",
                          desc: "Add this field inside Inventory Filters.",
                        },
                      ] as const
                    ).map((toggle) => {
                      const checked = draft[toggle.key];
                      return (
                        <label
                          key={toggle.key}
                          className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-fg-primary">
                              {toggle.label}
                            </p>
                            <p className="text-[11px] leading-4 text-fg-muted">
                              {toggle.desc}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={checked}
                            data-testid={`custom-field-toggle-${toggle.key}`}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [toggle.key]: e.target.checked,
                              }))
                            }
                            className="h-5 w-5 shrink-0 accent-[var(--ds-brand-primary)]"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:px-5 md:pb-4">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            data-testid="custom-field-cancel-btn"
            onClick={requestClose}
          >
            Cancel
          </Button>
          {mode === "create" && (
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              data-testid="custom-field-save-another-btn"
              onClick={() => void handleSubmit(true)}
            >
              Save &amp; Add Another
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            disabled={saving}
            data-testid="custom-field-save-btn"
            onClick={() => void handleSubmit(false)}
          >
            {saving
              ? "Saving..."
              : mode === "create"
                ? "Save Field"
                : "Save Changes"}
          </Button>
        </div>

        {/* Nested Unsaved Changes Confirmation */}
        {discardConfirmOpen && (
          <div
            role="presentation"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#142338]/50 p-4"
            onClick={() => setDiscardConfirmOpen(false)}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              data-testid="custom-field-discard-dialog"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-xl border border-edge-subtle bg-surface p-5 shadow-lg"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Discard unsaved changes?
              </h3>
              <p className="mt-1.5 text-[13px] leading-5 text-fg-secondary">
                Your changes to this custom field have not been saved yet.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDiscardConfirmOpen(false)}
                >
                  Keep Editing
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  data-testid="custom-field-discard-confirm"
                  onClick={onClose}
                >
                  Discard
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
