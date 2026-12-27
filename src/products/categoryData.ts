import { normalize } from "../model.ts";
import { INVENTORY_CATEGORIES } from "../inventory/inventoryData.ts";

/**
 * Stable category and subcategory catalog structures (Phase 07.1).
 *
 * - Uses stable string IDs (ready for future database UUID mapping).
 * - Excludes archived records from new selection while keeping historical lookups safe.
 * - Prevents duplicate category records per parent via NFKC normalization.
 * - Enforces parent-child integrity so incompatible subcategories are never paired.
 */

export interface ProductCategory {
  id: string;
  name: string;
  archived?: boolean;
}

export interface ProductSubcategory {
  id: string;
  parentId: string;
  name: string;
  archived?: boolean;
}

export interface CategoryCatalog {
  categories: readonly ProductCategory[];
  subcategories: readonly ProductSubcategory[];
}

function toStableId(value: string): string {
  return normalize(value).replace(/\s+/g, "-");
}

/**
 * Default subcategories mapped by parent category ID.
 * Mirrors the illustrative spare-parts hierarchy; "others" intentionally has
 * zero subcategories so the empty subcategory state works naturally.
 */
const DEFAULT_SUBCATEGORY_NAMES_BY_CATEGORY_ID: Readonly<
  Record<string, readonly string[]>
> = {
  "pressure-cooker": [
    "Gasket",
    "Safety Valve",
    "Pressure Regulator",
    "Handle",
    "Lid",
    "Vent Tube",
  ],
  "gas-stove": ["Burner", "Control Knob", "Pan Support", "Gas Valve"],
  "washing-machine": ["Motor", "Inlet Valve", "Drain Pump", "Belt", "Hose"],
  refrigerator: ["Compressor", "Thermostat", "Relay", "Fan Motor"],
  others: [],
};

/**
 * Deduplicates categories by normalized name, keeping the first occurrence.
 */
export function deduplicateCategories(
  categories: readonly ProductCategory[],
): ProductCategory[] {
  const seen = new Set<string>();
  const result: ProductCategory[] = [];
  for (let i = 0; i < categories.length; i++) {
    const category = categories[i]!;
    const key = normalize(category.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(category);
  }
  return result;
}

/**
 * Deduplicates subcategories by (parentId + normalized name).
 */
export function deduplicateSubcategories(
  subcategories: readonly ProductSubcategory[],
): ProductSubcategory[] {
  const seen = new Set<string>();
  const result: ProductSubcategory[] = [];
  for (let i = 0; i < subcategories.length; i++) {
    const sub = subcategories[i]!;
    const nameKey = normalize(sub.name);
    if (!nameKey || !sub.parentId) continue;
    const key = `${sub.parentId}::${nameKey}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(sub);
  }
  return result;
}

/**
 * Derives the active category & subcategory catalog dynamically from the
 * repository's shared INVENTORY_CATEGORIES source (excluding "All").
 */
export function buildDefaultCategoryCatalog(
  sourceCategoryNames: readonly string[] = INVENTORY_CATEGORIES,
): CategoryCatalog {
  const categories = deduplicateCategories(
    sourceCategoryNames
      .filter((name) => name !== "All" && name.trim().length > 0)
      .map((name) => ({
        id: toStableId(name),
        name,
        archived: false,
      })),
  );

  const rawSubcategories: ProductSubcategory[] = [];
  for (let i = 0; i < categories.length; i++) {
    const cat = categories[i]!;
    const childNames = DEFAULT_SUBCATEGORY_NAMES_BY_CATEGORY_ID[cat.id] ?? [];
    for (let j = 0; j < childNames.length; j++) {
      const subName = childNames[j]!;
      rawSubcategories.push({
        id: `${cat.id}--${toStableId(subName)}`,
        parentId: cat.id,
        name: subName,
        archived: false,
      });
    }
  }

  return {
    categories,
    subcategories: deduplicateSubcategories(rawSubcategories),
  };
}

export const defaultCategoryCatalog: CategoryCatalog =
  buildDefaultCategoryCatalog();

/**
 * Returns non-archived, deduplicated categories eligible for new selection.
 */
export function getSelectableCategories(
  categories: readonly ProductCategory[],
): ProductCategory[] {
  return deduplicateCategories(categories.filter((c) => !c.archived));
}

/**
 * Returns non-archived, deduplicated subcategories belonging to the given
 * parent category ID. Returns [] when no parent category is selected.
 */
export function getSelectableSubcategories(
  subcategories: readonly ProductSubcategory[],
  parentCategoryId: string | null,
): ProductSubcategory[] {
  if (!parentCategoryId) return [];
  return deduplicateSubcategories(
    subcategories.filter(
      (sub) => sub.parentId === parentCategoryId && !sub.archived,
    ),
  );
}

/**
 * Finds a category by stable ID (includes archived records for safe editing).
 */
export function findCategoryById(
  categories: readonly ProductCategory[],
  categoryId: string | null,
): ProductCategory | undefined {
  if (!categoryId) return undefined;
  return categories.find((c) => c.id === categoryId);
}

/**
 * Finds a subcategory by stable ID (includes archived records for safe editing).
 */
export function findSubcategoryById(
  subcategories: readonly ProductSubcategory[],
  subcategoryId: string | null,
): ProductSubcategory | undefined {
  if (!subcategoryId) return undefined;
  return subcategories.find((s) => s.id === subcategoryId);
}

/**
 * Verifies whether a (categoryId, subcategoryId) pair is valid and compatible.
 * - Both null -> valid (both are optional).
 * - categoryId set, subcategoryId null -> valid.
 * - categoryId null, subcategoryId set -> INVALID.
 * - subcategory.parentId !== categoryId -> INVALID.
 */
export function isValidCategorySubcategoryPair(
  subcategories: readonly ProductSubcategory[],
  categoryId: string | null,
  subcategoryId: string | null,
): boolean {
  if (!subcategoryId) return true;
  if (!categoryId) return false;
  const sub = findSubcategoryById(subcategories, subcategoryId);
  return Boolean(sub && sub.parentId === categoryId);
}

/**
 * Case-insensitive NFKC search filter for category / subcategory sheets.
 */
export function filterSelectableItems<T extends { name: string }>(
  items: readonly T[],
  query: string,
): T[] {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return [...items];
  return items.filter((item) => normalize(item.name).includes(normalizedQuery));
}
