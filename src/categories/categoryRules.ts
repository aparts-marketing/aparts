import type { CategoryRecord } from "../data/apartsDb.ts";
import { normalize } from "../model.ts";
import type {
  CategoryCatalog,
  ProductCategory,
  ProductSubcategory,
} from "../products/categoryData.ts";

/**
 * Pure business logic for Category Management (validation, normalization,
 * stable IDs, one-time seed definitions, filtering, sorting, and live counts).
 *
 * Keeps zero React/DOM dependencies so unit tests execute directly under Node.
 */

export const MAX_CATEGORY_NAME_LENGTH = 60;
export const MAX_CATEGORY_DESCRIPTION_LENGTH = 240;

export type CategoryStatusFilter = "all" | "active" | "archived";
export type CategorySortDirection = "asc" | "desc";

export interface SeedCategoryDefinition {
  id: string;
  name: string;
  iconKey: string;
  description: string;
}

/**
 * Default categories seeded once on first open.
 * Preserves existing stable IDs ("pressure-cooker", "gas-stove",
 * "washing-machine", "refrigerator", "others") so existing sample products,
 * subcategories, and CategoryAttributeConfig mappings remain completely intact.
 */
export const DEFAULT_SEED_CATEGORIES: readonly SeedCategoryDefinition[] = [
  {
    id: "pressure-cooker",
    name: "Pressure Cooker",
    iconKey: "cooking-pot",
    description: "Gaskets, safety valves, regulators, handles, and lids.",
  },
  {
    id: "gas-stove",
    name: "Gas Stove",
    iconKey: "flame",
    description: "Burners, control knobs, pan supports, and gas valves.",
  },
  {
    id: "washing-machine",
    name: "Washing Machine",
    iconKey: "washing-machine",
    description: "Motors, inlet valves, drain pumps, belts, and hoses.",
  },
  {
    id: "refrigerator",
    name: "Refrigerator",
    iconKey: "refrigerator",
    description: "Compressors, thermostats, relays, and fan motors.",
  },
  {
    id: "others",
    name: "Others",
    iconKey: "boxes",
    description: "General spare parts not assigned to a specific appliance.",
  },
  {
    id: "mixer-grinder",
    name: "Mixer Grinder",
    iconKey: "cog",
    description: "Couplers, blades, bushes, carbon brushes, and jars.",
  },
  {
    id: "electric-iron",
    name: "Electric Iron",
    iconKey: "zap",
    description: "Heating elements, thermostats, cords, and indicators.",
  },
  {
    id: "water-purifier",
    name: "Water Purifier",
    iconKey: "droplets",
    description: "RO membranes, filters, solenoid valves, and adapters.",
  },
  {
    id: "fan",
    name: "Fan",
    iconKey: "fan",
    description: "Capacitors, bearings, regulators, and coils.",
  },
  {
    id: "other-accessories",
    name: "Other Accessories",
    iconKey: "package",
    description: "Connectors, wires, switches, and mounting accessories.",
  },
];

/**
 * Maps legacy / sample display category names to their stable category IDs
 * so existing sample products automatically follow category renames.
 */
export const SAMPLE_CATEGORY_ID_BY_NAME: ReadonlyMap<string, string> = new Map(
  DEFAULT_SEED_CATEGORIES.map((cat) => [normalize(cat.name), cat.id]),
);

/**
 * Trims leading/trailing whitespace and collapses internal whitespace runs
 * while preserving the user's intended casing and technical symbols.
 */
export function normalizeCategoryName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/**
 * Normalized NFKC case-insensitive uniqueness key (matches repo convention).
 */
export function normalizeCategoryNameKey(raw: string): string {
  return normalize(normalizeCategoryName(raw));
}

/**
 * Normalizes optional description text (empty/whitespace becomes null).
 */
export function normalizeCategoryDescription(
  raw?: string | null,
): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, " ");
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Generates a stable URL-safe category ID for newly created categories.
 * Never call this during rename — existing IDs are strictly immutable.
 */
export function toStableCategoryId(
  name: string,
  existingIds: ReadonlySet<string>,
): string {
  const baseSlug = normalizeCategoryNameKey(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const root = baseSlug || "category";
  if (!existingIds.has(root)) return root;

  let counter = 2;
  while (existingIds.has(`${root}-${counter}`)) {
    counter += 1;
  }
  return `${root}-${counter}`;
}

export interface CategoryNameValidationResult {
  valid: boolean;
  trimmed: string;
  nameKey: string;
  error?: string;
  isArchivedDuplicate?: boolean;
  duplicateCategory?: CategoryRecord;
}

/**
 * Validates a category name against emptiness, length, and normalized
 * case-insensitive duplicates across both active and archived categories.
 */
export function validateCategoryName(
  raw: string,
  existingCategories: readonly CategoryRecord[],
  excludeId?: string,
): CategoryNameValidationResult {
  const trimmed = normalizeCategoryName(raw);
  const nameKey = normalizeCategoryNameKey(raw);

  if (!trimmed || !nameKey) {
    return {
      valid: false,
      trimmed,
      nameKey,
      error: "Category name is required.",
    };
  }

  if (trimmed.length > MAX_CATEGORY_NAME_LENGTH) {
    return {
      valid: false,
      trimmed,
      nameKey,
      error: `Category name must be ${MAX_CATEGORY_NAME_LENGTH} characters or fewer.`,
    };
  }

  const duplicate = existingCategories.find(
    (cat) => cat.id !== excludeId && cat.nameKey === nameKey,
  );

  if (duplicate) {
    return {
      valid: false,
      trimmed,
      nameKey,
      isArchivedDuplicate: duplicate.archived,
      duplicateCategory: duplicate,
      error: duplicate.archived
        ? `An archived category named "${duplicate.name}" already exists. Restore it instead.`
        : `Category "${duplicate.name}" already exists.`,
    };
  }

  return { valid: true, trimmed, nameKey };
}

export function validateCategoryDescription(
  raw?: string | null,
): string | undefined {
  const trimmed = (raw ?? "").trim();
  if (trimmed.length > MAX_CATEGORY_DESCRIPTION_LENGTH) {
    return `Description must be ${MAX_CATEGORY_DESCRIPTION_LENGTH} characters or fewer.`;
  }
  return undefined;
}

export interface CategoryListFilterOptions {
  query?: string;
  status?: CategoryStatusFilter;
  sortDirection?: CategorySortDirection;
}

const categoryCollator = new Intl.Collator("en", { sensitivity: "base" });

/**
 * Filters categories by search query (name or description) and active/archived
 * status, then sorts alphabetically.
 */
export function filterAndSortCategories(
  categories: readonly CategoryRecord[],
  {
    query = "",
    status = "all",
    sortDirection = "asc",
  }: CategoryListFilterOptions = {},
): CategoryRecord[] {
  const normalizedQuery = normalizeCategoryNameKey(query);
  const filtered = categories.filter((cat) => {
    if (status === "active" && cat.archived) return false;
    if (status === "archived" && !cat.archived) return false;
    if (!normalizedQuery) return true;
    const inName = normalizeCategoryNameKey(cat.name).includes(normalizedQuery);
    const inDesc = cat.description
      ? normalizeCategoryNameKey(cat.description).includes(normalizedQuery)
      : false;
    return inName || inDesc;
  });

  filtered.sort((a, b) => {
    const cmp = categoryCollator.compare(a.name, b.name);
    if (cmp !== 0) return sortDirection === "asc" ? cmp : -cmp;
    return a.id.localeCompare(b.id);
  });

  return filtered;
}

export interface ProductCategoryLinkLike {
  categoryId?: string | null;
  category: string;
  archived?: boolean;
}

export interface CategoryProductCounts {
  activeCount: number;
  archivedCount: number;
  totalCount: number;
}

/**
 * Computes active, archived, and total product counts for a category.
 * Matches by stable `categoryId` first, falling back to normalized name lookup.
 */
export function countProductsForCategory(
  category: Pick<CategoryRecord, "id" | "name" | "nameKey">,
  products: readonly ProductCategoryLinkLike[],
): CategoryProductCounts {
  let activeCount = 0;
  let archivedCount = 0;
  const targetNameKey =
    category.nameKey || normalizeCategoryNameKey(category.name);

  for (let i = 0; i < products.length; i++) {
    const product = products[i]!;
    const matches = product.categoryId
      ? product.categoryId === category.id
      : normalizeCategoryNameKey(product.category) === targetNameKey;

    if (!matches) continue;
    if (product.archived) {
      archivedCount += 1;
    } else {
      activeCount += 1;
    }
  }

  return {
    activeCount,
    archivedCount,
    totalCount: activeCount + archivedCount,
  };
}

/**
 * Counts active (non-archived) subcategories belonging to a category ID.
 */
export function countSubcategoriesForCategory(
  categoryId: string,
  subcategories: readonly ProductSubcategory[],
): number {
  let count = 0;
  for (let i = 0; i < subcategories.length; i++) {
    const sub = subcategories[i]!;
    if (sub.parentId === categoryId && !sub.archived) {
      count += 1;
    }
  }
  return count;
}

/**
 * Resolves a stable category ID for a sample or persisted product.
 */
export function resolveProductCategoryId(
  categoryId: string | null | undefined,
  categoryName: string | null | undefined,
): string | null {
  if (categoryId && categoryId.trim().length > 0) return categoryId.trim();
  if (!categoryName) return null;
  return SAMPLE_CATEGORY_ID_BY_NAME.get(normalize(categoryName)) ?? null;
}

/**
 * Converts persisted CategoryRecord items into a CategoryCatalog compatible
 * with AddProductPage and useProductForm (archived records preserved with
 * `archived: true` so selectors exclude them from new product selection).
 */
export function buildCategoryCatalogFromRecords(
  records: readonly CategoryRecord[],
  subcategories: readonly ProductSubcategory[],
): CategoryCatalog {
  const sorted = filterAndSortCategories(records, {
    status: "all",
    sortDirection: "asc",
  });
  const categories: ProductCategory[] = sorted.map((record) => ({
    id: record.id,
    name: record.name,
    archived: record.archived,
  }));
  return {
    categories,
    subcategories,
  };
}

/**
 * Resolves a URL `?category=` parameter against live categories by stable ID
 * first, then by normalized category name.
 */
export function resolveCategoryFromUrlParam(
  param: string | null | undefined,
  categories: readonly CategoryRecord[],
): CategoryRecord | undefined {
  if (!param) return undefined;
  const trimmed = param.trim();
  if (!trimmed) return undefined;

  const byId = categories.find((cat) => cat.id === trimmed);
  if (byId) return byId;

  const key = normalizeCategoryNameKey(trimmed);
  return categories.find((cat) => cat.nameKey === key);
}

/**
 * Checks whether a category form has meaningful unsaved edits compared to its
 * initial snapshot.
 */
export function hasCategoryFormChanges(
  current: { name: string; iconKey: string | null; description: string },
  initial: { name: string; iconKey: string | null; description: string },
): boolean {
  return (
    current.name !== initial.name ||
    (current.iconKey ?? null) !== (initial.iconKey ?? null) ||
    current.description !== initial.description
  );
}
