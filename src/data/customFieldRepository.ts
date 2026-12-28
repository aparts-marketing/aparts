import {
  buildSeedCustomFieldRecords,
  normalizeFieldName,
  normalizeFieldNameKey,
  normalizeOptionLabel,
  normalizeOptionLabelKey,
  normalizeUnitValue,
  supportsUnitFieldType,
  isOptionFieldType,
  toAttributeKey,
  toStableFieldId,
  toStableOptionId,
  validateCustomFieldInput,
} from "../categories/customFieldRules.ts";
import type {
  ApartsDatabase,
  CustomFieldOption,
  CustomFieldRecord,
  CustomFieldType,
} from "./apartsDb.ts";
import { CategoryRepositoryError } from "./categoryRepository.ts";

export interface CreateCustomFieldInput {
  categoryId: string;
  subcategoryId: string | null;
  name: string;
  type: CustomFieldType;
  unit?: string | null;
  units?: readonly string[];
  options?: readonly { id?: string; label: string; archived?: boolean }[];
  allowCustomOption?: boolean;
  allowFractions?: boolean;
  placeholder?: string | null;
  helperText?: string | null;
  showInPreview?: boolean;
  searchable?: boolean;
  filterable?: boolean;
}

export interface UpdateCustomFieldInput {
  id: string;
  name: string;
  type: CustomFieldType;
  unit?: string | null;
  units?: readonly string[];
  options?: readonly { id?: string; label: string; archived?: boolean }[];
  allowCustomOption?: boolean;
  allowFractions?: boolean;
  placeholder?: string | null;
  helperText?: string | null;
  showInPreview: boolean;
  searchable: boolean;
  filterable: boolean;
  /** Live affected product count (including seed preview items) for safe locking. */
  affectedProductCount?: number;
}

function mapStorageError(
  err: unknown,
  fallbackMessage: string,
): CategoryRepositoryError {
  if (err instanceof CategoryRepositoryError) return err;
  return new CategoryRepositoryError("STORAGE_FAILURE", fallbackMessage, err);
}

function buildNormalizedOptions(
  fieldId: string,
  rawOptions: readonly { id?: string; label: string; archived?: boolean }[],
  existingOptions: readonly CustomFieldOption[] = [],
): CustomFieldOption[] {
  const usedIds = new Set<string>(existingOptions.map((o) => o.id));
  const out: CustomFieldOption[] = [];
  for (let i = 0; i < rawOptions.length; i++) {
    const item = rawOptions[i]!;
    const label = normalizeOptionLabel(item.label);
    const labelKey = normalizeOptionLabelKey(label);
    if (!labelKey) continue;
    let id = item.id?.trim() ?? "";
    if (!id) {
      id = toStableOptionId(fieldId, label, usedIds);
      usedIds.add(id);
    }
    out.push({
      id,
      label,
      labelKey,
      displayOrder: i * 10,
      archived: Boolean(item.archived),
    });
  }
  return out;
}

function normalizeUnitsArray(
  primaryUnit: string | null | undefined,
  extraUnits: readonly string[] | undefined,
): { unit: string | null; units: string[] | undefined } {
  const primary = normalizeUnitValue(primaryUnit);
  const seen = new Set<string>();
  const list: string[] = [];
  if (primary) {
    seen.add(primary.toLowerCase());
    list.push(primary);
  }
  if (extraUnits) {
    for (const raw of extraUnits) {
      const clean = normalizeUnitValue(raw);
      if (!clean || seen.has(clean.toLowerCase())) continue;
      seen.add(clean.toLowerCase());
      list.push(clean);
    }
  }
  return {
    unit: primary || list[0] || null,
    units: list.length > 0 ? list : undefined,
  };
}

/**
 * Seeds migrated Phase 07.4 static specification configs and realistic
 * Phase 08.3 sample configurations ONCE when `customFields` is empty.
 * Never creates orphan records and never overwrites user-created configs.
 */
export async function seedCustomFieldsIfNeeded(
  db: ApartsDatabase,
): Promise<CustomFieldRecord[]> {
  try {
    return await db.transaction(
      "rw",
      [db.categories, db.subcategories, db.customFields],
      async () => {
        const existingCount = await db.customFields.count();
        if (existingCount > 0) {
          return await db.customFields.orderBy("displayOrder").toArray();
        }

        const [categories, subcategories] = await Promise.all([
          db.categories.toArray(),
          db.subcategories.toArray(),
        ]);
        const validCategoryIds = new Set(categories.map((c) => c.id));
        const validSubcategoryIds = new Set(subcategories.map((s) => s.id));
        const nowIso = new Date().toISOString();

        const candidates = buildSeedCustomFieldRecords(nowIso).filter(
          (record) => {
            if (!validCategoryIds.has(record.categoryId)) return false;
            if (
              record.subcategoryId !== null &&
              !validSubcategoryIds.has(record.subcategoryId)
            ) {
              return false;
            }
            return true;
          },
        );

        if (candidates.length > 0) {
          await db.customFields.bulkAdd(candidates);
        }

        return await db.customFields.orderBy("displayOrder").toArray();
      },
    );
  } catch (err) {
    throw mapStorageError(
      err,
      "Unable to load custom fields from this device.",
    );
  }
}

export async function createCustomFieldAtomic(
  db: ApartsDatabase,
  input: CreateCustomFieldInput,
): Promise<CustomFieldRecord> {
  const cleanName = normalizeFieldName(input.name);
  const nameKey = normalizeFieldNameKey(cleanName);
  const nowIso = new Date().toISOString();

  try {
    return await db.transaction(
      "rw",
      [db.categories, db.subcategories, db.customFields],
      async () => {
        const category = await db.categories.get(input.categoryId);
        if (!category) {
          throw new CategoryRepositoryError(
            "NOT_FOUND",
            "Selected category no longer exists.",
          );
        }
        if (input.subcategoryId !== null) {
          const sub = await db.subcategories.get(input.subcategoryId);
          if (!sub || sub.parentId !== input.categoryId) {
            throw new CategoryRepositoryError(
              "INVALID_DATA",
              "Selected subcategory does not belong to this category.",
            );
          }
        }

        const existingFields = await db.customFields.toArray();
        const validation = validateCustomFieldInput(
          {
            categoryId: input.categoryId,
            subcategoryId: input.subcategoryId,
            name: cleanName,
            type: input.type,
            unit: input.unit,
            units: input.units,
            options: input.options?.map((o, idx) => ({
              id: o.id ?? `tmp-${idx}`,
              label: o.label,
              archived: o.archived,
            })),
          },
          existingFields,
        );
        if (validation.nameError) {
          throw new CategoryRepositoryError(
            "DUPLICATE_NAME",
            validation.nameError,
          );
        }
        if (validation.optionsError) {
          throw new CategoryRepositoryError(
            "INVALID_DATA",
            validation.optionsError,
          );
        }
        if (validation.unitError) {
          throw new CategoryRepositoryError(
            "INVALID_DATA",
            validation.unitError,
          );
        }

        const existingIds = new Set(existingFields.map((f) => f.id));
        const attributeKey = toAttributeKey(cleanName);
        const id = toStableFieldId(
          input.categoryId,
          input.subcategoryId,
          attributeKey,
          existingIds,
        );

        const scopeFields = existingFields.filter(
          (f) =>
            f.categoryId === input.categoryId &&
            f.subcategoryId === input.subcategoryId,
        );
        const maxOrder = scopeFields.reduce(
          (max, f) => Math.max(max, f.displayOrder),
          0,
        );

        const unitData = supportsUnitFieldType(input.type)
          ? normalizeUnitsArray(input.unit, input.units)
          : { unit: null, units: undefined };

        const options = isOptionFieldType(input.type)
          ? buildNormalizedOptions(id, input.options ?? [])
          : undefined;

        const record: CustomFieldRecord = {
          id,
          attributeKey,
          categoryId: input.categoryId,
          subcategoryId: input.subcategoryId,
          name: cleanName,
          nameKey,
          type: input.type,
          unit: unitData.unit,
          units: unitData.units,
          options,
          allowCustomOption: Boolean(input.allowCustomOption),
          allowFractions: Boolean(input.allowFractions),
          placeholder: input.placeholder?.trim() || null,
          helperText: input.helperText?.trim() || null,
          showInPreview: input.showInPreview ?? true,
          searchable: input.searchable ?? true,
          filterable: input.filterable ?? true,
          displayOrder: maxOrder + 10,
          archived: false,
          isDefault: false,
          isCoreField: false,
          version: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        await db.customFields.add(record);
        return record;
      },
    );
  } catch (err) {
    throw mapStorageError(
      err,
      "Unable to save custom field. Please try again.",
    );
  }
}

export async function updateCustomFieldAtomic(
  db: ApartsDatabase,
  input: UpdateCustomFieldInput,
): Promise<CustomFieldRecord> {
  const cleanName = normalizeFieldName(input.name);
  const nameKey = normalizeFieldNameKey(cleanName);
  const nowIso = new Date().toISOString();

  try {
    return await db.transaction(
      "rw",
      [db.customFields, db.catalogProducts],
      async () => {
        const existing = await db.customFields.get(input.id);
        if (!existing) {
          throw new CategoryRepositoryError(
            "NOT_FOUND",
            "Custom field not found.",
          );
        }

        const allFields = await db.customFields.toArray();
        const storedProducts = await db.catalogProducts.toArray();
        let persistedUsageCount = 0;
        for (const p of storedProducts) {
          if (p.categoryId !== existing.categoryId) continue;
          if (
            existing.subcategoryId !== null &&
            p.subcategoryId !== existing.subcategoryId
          ) {
            continue;
          }
          const hasMeta =
            p.customFieldMeta?.[existing.id] ||
            p.customFieldMeta?.[existing.attributeKey];
          const hasLegacy =
            (existing.attributeKey === "capacity" &&
              Boolean(p.capacity?.trim())) ||
            (existing.attributeKey === "size" && Boolean(p.size?.trim())) ||
            (existing.attributeKey === "material" &&
              Boolean(p.material?.trim())) ||
            Boolean(p.customAttributes?.[existing.attributeKey]);
          if (hasMeta || hasLegacy) persistedUsageCount += 1;
        }

        const affectedProductCount = Math.max(
          persistedUsageCount,
          input.affectedProductCount ?? 0,
        );

        const validation = validateCustomFieldInput(
          {
            id: existing.id,
            categoryId: existing.categoryId,
            subcategoryId: existing.subcategoryId,
            name: cleanName,
            type: input.type,
            unit: input.unit,
            units: input.units,
            options: input.options?.map((o, idx) => ({
              id: o.id ?? `tmp-${idx}`,
              label: o.label,
              archived: o.archived,
            })),
          },
          allFields,
          { affectedProductCount, previousField: existing },
        );
        if (validation.nameError) {
          throw new CategoryRepositoryError(
            "DUPLICATE_NAME",
            validation.nameError,
          );
        }
        if (validation.typeError) {
          throw new CategoryRepositoryError(
            "INVALID_DATA",
            validation.typeError,
          );
        }
        if (validation.unitError) {
          throw new CategoryRepositoryError(
            "INVALID_DATA",
            validation.unitError,
          );
        }
        if (validation.optionsError) {
          throw new CategoryRepositoryError(
            "INVALID_DATA",
            validation.optionsError,
          );
        }

        const unitData = supportsUnitFieldType(input.type)
          ? normalizeUnitsArray(input.unit, input.units)
          : { unit: null, units: undefined };

        const options = isOptionFieldType(input.type)
          ? buildNormalizedOptions(
              existing.id,
              input.options ?? [],
              existing.options ?? [],
            )
          : undefined;

        const updated: CustomFieldRecord = {
          ...existing,
          name: cleanName,
          nameKey,
          type: input.type,
          unit: unitData.unit,
          units: unitData.units,
          options,
          allowCustomOption:
            input.allowCustomOption ?? existing.allowCustomOption ?? false,
          allowFractions:
            input.allowFractions ?? existing.allowFractions ?? false,
          placeholder: input.placeholder?.trim() || null,
          helperText: input.helperText?.trim() || null,
          showInPreview: input.showInPreview,
          searchable: input.searchable,
          filterable: input.filterable,
          version: existing.version + 1,
          updatedAt: nowIso,
        };

        await db.customFields.put(updated);
        return updated;
      },
    );
  } catch (err) {
    throw mapStorageError(
      err,
      "Unable to update custom field. Please try again.",
    );
  }
}

export async function duplicateCustomFieldAtomic(
  db: ApartsDatabase,
  id: string,
): Promise<CustomFieldRecord> {
  const nowIso = new Date().toISOString();
  try {
    return await db.transaction("rw", db.customFields, async () => {
      const source = await db.customFields.get(id);
      if (!source) {
        throw new CategoryRepositoryError(
          "NOT_FOUND",
          "Custom field not found.",
        );
      }

      const allFields = await db.customFields.toArray();
      const existingIds = new Set(allFields.map((f) => f.id));

      let copyName = `${source.name} (Copy)`;
      let counter = 2;
      while (
        allFields.some(
          (f) =>
            f.categoryId === source.categoryId &&
            f.nameKey === normalizeFieldNameKey(copyName) &&
            (source.subcategoryId === null ||
              f.subcategoryId === null ||
              f.subcategoryId === source.subcategoryId),
        )
      ) {
        copyName = `${source.name} (Copy ${counter})`;
        counter += 1;
      }

      const attributeKey = toAttributeKey(copyName);
      const nextId = toStableFieldId(
        source.categoryId,
        source.subcategoryId,
        attributeKey,
        existingIds,
      );

      const scopeFields = allFields.filter(
        (f) =>
          f.categoryId === source.categoryId &&
          f.subcategoryId === source.subcategoryId,
      );
      const maxOrder = scopeFields.reduce(
        (max, f) => Math.max(max, f.displayOrder),
        0,
      );

      const nextOptions = source.options
        ? buildNormalizedOptions(
            nextId,
            source.options.map((o) => ({
              label: o.label,
              archived: o.archived,
            })),
          )
        : undefined;

      const copy: CustomFieldRecord = {
        ...source,
        id: nextId,
        attributeKey,
        name: copyName,
        nameKey: normalizeFieldNameKey(copyName),
        options: nextOptions,
        displayOrder: maxOrder + 10,
        archived: false,
        isDefault: false,
        isCoreField: false,
        version: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await db.customFields.add(copy);
      return copy;
    });
  } catch (err) {
    throw mapStorageError(
      err,
      "Unable to duplicate custom field. Please try again.",
    );
  }
}

export async function reorderCustomFieldsAtomic(
  db: ApartsDatabase,
  orderedIds: readonly string[],
): Promise<void> {
  const nowIso = new Date().toISOString();
  try {
    await db.transaction("rw", db.customFields, async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        const fieldId = orderedIds[i]!;
        const existing = await db.customFields.get(fieldId);
        if (!existing) continue;
        const nextOrder = (i + 1) * 10;
        if (existing.displayOrder !== nextOrder) {
          await db.customFields.put({
            ...existing,
            displayOrder: nextOrder,
            version: existing.version + 1,
            updatedAt: nowIso,
          });
        }
      }
    });
  } catch (err) {
    throw mapStorageError(err, "Unable to save field order. Please try again.");
  }
}

export async function setCustomFieldArchivedAtomic(
  db: ApartsDatabase,
  id: string,
  archived: boolean,
): Promise<CustomFieldRecord> {
  const nowIso = new Date().toISOString();
  try {
    return await db.transaction("rw", db.customFields, async () => {
      const existing = await db.customFields.get(id);
      if (!existing) {
        throw new CategoryRepositoryError(
          "NOT_FOUND",
          "Custom field not found.",
        );
      }
      if (existing.archived === archived) return existing;
      const updated: CustomFieldRecord = {
        ...existing,
        archived,
        version: existing.version + 1,
        updatedAt: nowIso,
      };
      await db.customFields.put(updated);
      return updated;
    });
  } catch (err) {
    throw mapStorageError(
      err,
      archived
        ? "Unable to archive custom field. Please try again."
        : "Unable to restore custom field. Please try again.",
    );
  }
}
