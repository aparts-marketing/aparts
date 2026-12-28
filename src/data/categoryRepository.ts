import {
  DEFAULT_SEED_CATEGORIES,
  normalizeCategoryDescription,
  normalizeCategoryName,
  normalizeCategoryNameKey,
  toStableCategoryId,
  validateCategoryDescription,
  validateCategoryName,
} from "../categories/categoryRules.ts";
import { resolveCategoryIconKey } from "../categories/categoryIcons.ts";
import type { ApartsDatabase, CategoryRecord } from "./apartsDb.ts";

export type CategoryRepositoryErrorCode =
  | "DUPLICATE_NAME"
  | "INVALID_DATA"
  | "NOT_FOUND"
  | "QUOTA_EXCEEDED"
  | "STORAGE_FAILURE";

export class CategoryRepositoryError extends Error {
  code: CategoryRepositoryErrorCode;
  userMessage: string;

  constructor(
    code: CategoryRepositoryErrorCode,
    userMessage: string,
    cause?: unknown,
  ) {
    super(userMessage, cause ? { cause } : undefined);
    this.name = "CategoryRepositoryError";
    this.code = code;
    this.userMessage = userMessage;
  }
}

export interface CreateCategoryInput {
  name: string;
  iconKey?: string | null;
  description?: string | null;
}

export interface UpdateCategoryInput {
  id: string;
  name: string;
  iconKey?: string | null;
  description?: string | null;
}

function mapCategoryStorageError(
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
      "A category with this name already exists.",
      err,
    );
  }
  return new CategoryRepositoryError("STORAGE_FAILURE", fallbackMessage, err);
}

/**
 * Seeds default sample categories exactly once inside a single read-write
 * transaction. Never duplicates records on refresh and never overwrites user
 * edits or archive status.
 *
 * Also recovers any category referenced by existing `catalogProducts` rows
 * created before v3 so no product-category link is ever orphaned.
 */
export async function seedCategoriesIfNeeded(
  db: ApartsDatabase,
): Promise<CategoryRecord[]> {
  try {
    return await db.transaction(
      "rw",
      [db.categories, db.catalogProducts],
      async () => {
        const existingCount = await db.categories.count();
        if (existingCount > 0) {
          return db.categories.toArray();
        }

        const nowIso = new Date().toISOString();
        const seeded: CategoryRecord[] = DEFAULT_SEED_CATEGORIES.map(
          (item, index) => {
            const ts = new Date(Date.now() + index).toISOString();
            return {
              id: item.id,
              name: item.name,
              nameKey: normalizeCategoryNameKey(item.name),
              iconKey: item.iconKey,
              description: item.description,
              archived: false,
              isDefault: true,
              version: 1,
              createdAt: ts,
              updatedAt: nowIso,
            };
          },
        );

        const knownIds = new Set(seeded.map((c) => c.id));
        const knownKeys = new Set(seeded.map((c) => c.nameKey));

        // Preserve any category linked to existing v2 catalog products.
        const existingProducts = await db.catalogProducts.toArray();
        for (const product of existingProducts) {
          if (!product.categoryName) continue;
          const cleanName = normalizeCategoryName(product.categoryName);
          const key = normalizeCategoryNameKey(cleanName);
          if (!key || knownKeys.has(key)) continue;

          const id =
            product.categoryId && !knownIds.has(product.categoryId)
              ? product.categoryId
              : toStableCategoryId(cleanName, knownIds);

          knownIds.add(id);
          knownKeys.add(key);
          seeded.push({
            id,
            name: cleanName,
            nameKey: key,
            iconKey: "tag",
            description: null,
            archived: false,
            isDefault: false,
            version: 1,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }

        await db.categories.bulkPut(seeded);
        return seeded;
      },
    );
  } catch (err) {
    throw mapCategoryStorageError(
      err,
      "Unable to initialize categories on this device.",
    );
  }
}

/**
 * Creates a new category with normalized case-insensitive duplicate protection
 * across both active and archived records.
 */
export async function createCategoryAtomic(
  db: ApartsDatabase,
  input: CreateCategoryInput,
): Promise<CategoryRecord> {
  const descError = validateCategoryDescription(input.description);
  if (descError) {
    throw new CategoryRepositoryError("INVALID_DATA", descError);
  }

  try {
    return await db.transaction("rw", [db.categories], async () => {
      const existing = await db.categories.toArray();
      const validation = validateCategoryName(input.name, existing);
      if (!validation.valid) {
        throw new CategoryRepositoryError(
          validation.duplicateCategory ? "DUPLICATE_NAME" : "INVALID_DATA",
          validation.error ?? "Category name is invalid.",
        );
      }

      const existingIds = new Set(existing.map((c) => c.id));
      const nowIso = new Date().toISOString();
      const record: CategoryRecord = {
        id: toStableCategoryId(validation.trimmed, existingIds),
        name: validation.trimmed,
        nameKey: validation.nameKey,
        iconKey: input.iconKey ? resolveCategoryIconKey(input.iconKey) : null,
        description: normalizeCategoryDescription(input.description),
        archived: false,
        isDefault: false,
        version: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await db.categories.add(record);
      return record;
    });
  } catch (err) {
    throw mapCategoryStorageError(
      err,
      "Unable to save category. Please try again.",
    );
  }
}

/**
 * Updates an existing category while preserving its stable ID.
 * If the category name changed, updates `categoryName` on all linked
 * `catalogProducts` inside the same atomic transaction so historical and
 * projected references remain consistent.
 */
export async function updateCategoryAtomic(
  db: ApartsDatabase,
  input: UpdateCategoryInput,
): Promise<CategoryRecord> {
  const descError = validateCategoryDescription(input.description);
  if (descError) {
    throw new CategoryRepositoryError("INVALID_DATA", descError);
  }

  try {
    return await db.transaction(
      "rw",
      [db.categories, db.catalogProducts],
      async () => {
        const current = await db.categories.get(input.id);
        if (!current) {
          throw new CategoryRepositoryError(
            "NOT_FOUND",
            "Category could not be found.",
          );
        }

        const existing = await db.categories.toArray();
        const validation = validateCategoryName(input.name, existing, input.id);
        if (!validation.valid) {
          throw new CategoryRepositoryError(
            validation.duplicateCategory ? "DUPLICATE_NAME" : "INVALID_DATA",
            validation.error ?? "Category name is invalid.",
          );
        }

        const nowIso = new Date().toISOString();
        const updated: CategoryRecord = {
          ...current,
          name: validation.trimmed,
          nameKey: validation.nameKey,
          iconKey: input.iconKey ? resolveCategoryIconKey(input.iconKey) : null,
          description: normalizeCategoryDescription(input.description),
          version: current.version + 1,
          updatedAt: nowIso,
        };

        await db.categories.put(updated);

        // Keep linked product category names synchronized when renamed.
        if (current.name !== updated.name) {
          const linkedProducts = await db.catalogProducts
            .where("categoryId")
            .equals(current.id)
            .toArray();
          if (linkedProducts.length > 0) {
            await db.catalogProducts.bulkPut(
              linkedProducts.map((product) => ({
                ...product,
                categoryName: updated.name,
                updatedAt: nowIso,
              })),
            );
          }
        }

        return updated;
      },
    );
  } catch (err) {
    throw mapCategoryStorageError(
      err,
      "Unable to update category. Please try again.",
    );
  }
}

/**
 * Archives or restores a category without ever deleting it.
 * Linked products and historical references remain completely untouched.
 */
export async function setCategoryArchivedAtomic(
  db: ApartsDatabase,
  id: string,
  archived: boolean,
): Promise<CategoryRecord> {
  try {
    return await db.transaction("rw", [db.categories], async () => {
      const current = await db.categories.get(id);
      if (!current) {
        throw new CategoryRepositoryError(
          "NOT_FOUND",
          "Category could not be found.",
        );
      }

      if (current.archived === archived) {
        return current;
      }

      const updated: CategoryRecord = {
        ...current,
        archived,
        version: current.version + 1,
        updatedAt: new Date().toISOString(),
      };

      await db.categories.put(updated);
      return updated;
    });
  } catch (err) {
    throw mapCategoryStorageError(
      err,
      archived
        ? "Unable to archive category. Please try again."
        : "Unable to restore category. Please try again.",
    );
  }
}
