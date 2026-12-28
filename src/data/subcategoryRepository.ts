import { resolveCategoryIconKey } from "../categories/categoryIcons.ts";
import {
  DEFAULT_SEED_SUBCATEGORIES,
  normalizeSubcategoryDescription,
  normalizeSubcategoryName,
  normalizeSubcategoryNameKey,
  toStableSubcategoryId,
  validateSubcategoryDescription,
  validateSubcategoryName,
} from "../categories/subcategoryRules.ts";
import type { ApartsDatabase, SubcategoryRecord } from "./apartsDb.ts";
import { CategoryRepositoryError } from "./categoryRepository.ts";

export interface CreateSubcategoryInput {
  parentId: string;
  name: string;
  iconKey?: string | null;
  description?: string | null;
}

export interface UpdateSubcategoryInput {
  id: string;
  parentId: string;
  name: string;
  iconKey?: string | null;
  description?: string | null;
  /** Live count of linked products (including sample products) preventing parent move. */
  linkedProductCount?: number;
}

function mapSubcategoryStorageError(
  err: unknown,
  fallbackMessage: string,
): CategoryRepositoryError {
  if (err instanceof CategoryRepositoryError) return err;
  const name =
    err && typeof err === "object" && "name" in err
      ? String((err as { name?: unknown }).name)
      : "";
  const msg =
    err && typeof err === "object" && "message" in err
      ? String((err as { message?: unknown }).message)
      : "";
  if (name === "QuotaExceededError" || /quota/i.test(msg)) {
    return new CategoryRepositoryError(
      "QUOTA_EXCEEDED",
      "Not enough storage on this device.",
      err,
    );
  }
  if (name === "ConstraintError") {
    return new CategoryRepositoryError(
      "DUPLICATE_NAME",
      "A subcategory with this name already exists in this category.",
      err,
    );
  }
  return new CategoryRepositoryError("STORAGE_FAILURE", fallbackMessage, err);
}

/**
 * Seeds default sample subcategories exactly once inside a single read-write
 * transaction. Only seeds records whose parent category exists (preventing
 * orphan records), and recovers any subcategories already linked on existing
 * `catalogProducts`.
 */
export async function seedSubcategoriesIfNeeded(
  db: ApartsDatabase,
): Promise<SubcategoryRecord[]> {
  try {
    return await db.transaction(
      "rw",
      [db.categories, db.subcategories, db.catalogProducts],
      async () => {
        const existingCount = await db.subcategories.count();
        if (existingCount > 0) {
          return db.subcategories.toArray();
        }

        const existingCategories = await db.categories.toArray();
        const validParentIds = new Set(existingCategories.map((c) => c.id));
        const nowIso = new Date().toISOString();

        const seeded: SubcategoryRecord[] = [];
        const knownIds = new Set<string>();
        const knownCompositeKeys = new Set<string>();

        for (let i = 0; i < DEFAULT_SEED_SUBCATEGORIES.length; i++) {
          const item = DEFAULT_SEED_SUBCATEGORIES[i]!;
          if (!validParentIds.has(item.parentId)) continue;
          const nameKey = normalizeSubcategoryNameKey(item.name);
          const composite = `${item.parentId}::${nameKey}`;
          if (knownCompositeKeys.has(composite) || knownIds.has(item.id)) {
            continue;
          }
          knownIds.add(item.id);
          knownCompositeKeys.add(composite);
          seeded.push({
            id: item.id,
            parentId: item.parentId,
            name: item.name,
            nameKey,
            iconKey: item.iconKey,
            description: item.description,
            archived: false,
            isDefault: true,
            version: 1,
            createdAt: new Date(Date.now() + i).toISOString(),
            updatedAt: nowIso,
          });
        }

        // Preserve any subcategory already referenced by existing v2/v3 products.
        const existingProducts = await db.catalogProducts.toArray();
        for (const product of existingProducts) {
          if (!product.categoryId || !product.subcategoryName) continue;
          if (!validParentIds.has(product.categoryId)) continue;
          const cleanName = normalizeSubcategoryName(product.subcategoryName);
          const nameKey = normalizeSubcategoryNameKey(cleanName);
          if (!nameKey) continue;
          const composite = `${product.categoryId}::${nameKey}`;
          if (knownCompositeKeys.has(composite)) continue;

          const id =
            product.subcategoryId && !knownIds.has(product.subcategoryId)
              ? product.subcategoryId
              : toStableSubcategoryId(product.categoryId, cleanName, knownIds);

          knownIds.add(id);
          knownCompositeKeys.add(composite);
          seeded.push({
            id,
            parentId: product.categoryId,
            name: cleanName,
            nameKey,
            iconKey: "tag",
            description: null,
            archived: false,
            isDefault: false,
            version: 1,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }

        if (seeded.length > 0) {
          await db.subcategories.bulkPut(seeded);
        }
        return seeded;
      },
    );
  } catch (err) {
    throw mapSubcategoryStorageError(
      err,
      "Unable to initialize subcategories on this device.",
    );
  }
}

/**
 * Creates a new subcategory under a valid parent category.
 * Prevents orphan records and normalized duplicate names inside the same parent.
 */
export async function createSubcategoryAtomic(
  db: ApartsDatabase,
  input: CreateSubcategoryInput,
): Promise<SubcategoryRecord> {
  const descError = validateSubcategoryDescription(input.description);
  if (descError) {
    throw new CategoryRepositoryError("INVALID_DATA", descError);
  }

  try {
    return await db.transaction(
      "rw",
      [db.categories, db.subcategories],
      async () => {
        const parent = await db.categories.get(input.parentId);
        if (!parent) {
          throw new CategoryRepositoryError(
            "NOT_FOUND",
            "Parent category could not be found.",
          );
        }

        const existing = await db.subcategories.toArray();
        const validation = validateSubcategoryName(
          input.name,
          input.parentId,
          existing,
        );
        if (!validation.valid) {
          throw new CategoryRepositoryError(
            validation.duplicateSubcategory ? "DUPLICATE_NAME" : "INVALID_DATA",
            validation.error ?? "Subcategory name is invalid.",
          );
        }

        const existingIds = new Set(existing.map((s) => s.id));
        const nowIso = new Date().toISOString();
        const record: SubcategoryRecord = {
          id: toStableSubcategoryId(
            input.parentId,
            validation.trimmed,
            existingIds,
          ),
          parentId: input.parentId,
          name: validation.trimmed,
          nameKey: validation.nameKey,
          iconKey: input.iconKey ? resolveCategoryIconKey(input.iconKey) : null,
          description: normalizeSubcategoryDescription(input.description),
          archived: false,
          isDefault: false,
          version: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        await db.subcategories.add(record);
        return record;
      },
    );
  } catch (err) {
    throw mapSubcategoryStorageError(
      err,
      "Unable to save subcategory. Please try again.",
    );
  }
}

/**
 * Updates an existing subcategory while preserving its stable ID.
 * Blocks changing parentId when products are already linked to the subcategory.
 * Atomically syncs `subcategoryName` on linked `catalogProducts` rows on rename.
 */
export async function updateSubcategoryAtomic(
  db: ApartsDatabase,
  input: UpdateSubcategoryInput,
): Promise<SubcategoryRecord> {
  const descError = validateSubcategoryDescription(input.description);
  if (descError) {
    throw new CategoryRepositoryError("INVALID_DATA", descError);
  }

  try {
    return await db.transaction(
      "rw",
      [db.categories, db.subcategories, db.catalogProducts],
      async () => {
        const current = await db.subcategories.get(input.id);
        if (!current) {
          throw new CategoryRepositoryError(
            "NOT_FOUND",
            "Subcategory could not be found.",
          );
        }

        const targetParent = await db.categories.get(input.parentId);
        if (!targetParent) {
          throw new CategoryRepositoryError(
            "NOT_FOUND",
            "Parent category could not be found.",
          );
        }

        const linkedPersisted = await db.catalogProducts
          .filter((p) => p.subcategoryId === current.id)
          .toArray();
        const hasLinkedProducts =
          linkedPersisted.length > 0 || (input.linkedProductCount ?? 0) > 0;

        if (current.parentId !== input.parentId && hasLinkedProducts) {
          throw new CategoryRepositoryError(
            "INVALID_DATA",
            "Cannot change parent category while products are linked to this subcategory.",
          );
        }

        const existing = await db.subcategories.toArray();
        const validation = validateSubcategoryName(
          input.name,
          input.parentId,
          existing,
          input.id,
        );
        if (!validation.valid) {
          throw new CategoryRepositoryError(
            validation.duplicateSubcategory ? "DUPLICATE_NAME" : "INVALID_DATA",
            validation.error ?? "Subcategory name is invalid.",
          );
        }

        const nowIso = new Date().toISOString();
        const updated: SubcategoryRecord = {
          ...current,
          parentId: input.parentId,
          name: validation.trimmed,
          nameKey: validation.nameKey,
          iconKey: input.iconKey ? resolveCategoryIconKey(input.iconKey) : null,
          description: normalizeSubcategoryDescription(input.description),
          version: current.version + 1,
          updatedAt: nowIso,
        };

        await db.subcategories.put(updated);

        if (current.name !== updated.name && linkedPersisted.length > 0) {
          await db.catalogProducts.bulkPut(
            linkedPersisted.map((product) => ({
              ...product,
              subcategoryName: updated.name,
              updatedAt: nowIso,
            })),
          );
        }

        return updated;
      },
    );
  } catch (err) {
    throw mapSubcategoryStorageError(
      err,
      "Unable to update subcategory. Please try again.",
    );
  }
}

/**
 * Archives or restores a subcategory individually without ever deleting it
 * or altering its parent category or sibling subcategories.
 */
export async function setSubcategoryArchivedAtomic(
  db: ApartsDatabase,
  id: string,
  archived: boolean,
): Promise<SubcategoryRecord> {
  try {
    return await db.transaction("rw", [db.subcategories], async () => {
      const current = await db.subcategories.get(id);
      if (!current) {
        throw new CategoryRepositoryError(
          "NOT_FOUND",
          "Subcategory could not be found.",
        );
      }

      if (current.archived === archived) {
        return current;
      }

      const updated: SubcategoryRecord = {
        ...current,
        archived,
        version: current.version + 1,
        updatedAt: new Date().toISOString(),
      };

      await db.subcategories.put(updated);
      return updated;
    });
  } catch (err) {
    throw mapSubcategoryStorageError(
      err,
      archived
        ? "Unable to archive subcategory. Please try again."
        : "Unable to restore subcategory. Please try again.",
    );
  }
}
