import type { CategoryRecord, SubcategoryRecord } from "../data/apartsDb.ts";
import { normalize } from "../model.ts";
import type {
  CategoryCatalog,
  ProductCategory,
  ProductSubcategory,
} from "../products/categoryData.ts";
import type {
  CategorySortDirection,
  CategoryStatusFilter,
} from "./categoryRules.ts";

/**
 * Pure business logic for Subcategory Management (validation, normalization,
 * scoped per-parent duplicate prevention, stable IDs, filtering/sorting,
 * product counts, parent-archive inheritance, and URL parameter resolution).
 *
 * Keeps zero React/DOM dependencies so unit tests execute directly under Node.
 */

export const MAX_SUBCATEGORY_NAME_LENGTH = 60;
export const MAX_SUBCATEGORY_DESCRIPTION_LENGTH = 240;

export interface SeedSubcategoryDefinition {
  id: string;
  parentId: string;
  name: string;
  iconKey: string;
  description: string | null;
}

/**
 * Realistic sample subcategories for home appliance spare parts.
 * Preserves existing stable IDs ("pressure-cooker--gasket", etc.).
 * Deliberately keeps "others" empty so empty subcategory states remain testable.
 * Intentionally includes "Motor" under BOTH Mixer Grinder and Washing Machine
 * to demonstrate identical subcategory names under different parent categories.
 */
export const DEFAULT_SEED_SUBCATEGORIES: readonly SeedSubcategoryDefinition[] =
  [
    // Pressure Cooker (6 — matches existing IDs)
    {
      id: "pressure-cooker--gasket",
      parentId: "pressure-cooker",
      name: "Gasket",
      iconKey: "gauge",
      description: "Rubber and silicone sealing rings.",
    },
    {
      id: "pressure-cooker--safety-valve",
      parentId: "pressure-cooker",
      name: "Safety Valve",
      iconKey: "shield-check",
      description: "Fusible safety plugs and valves.",
    },
    {
      id: "pressure-cooker--pressure-regulator",
      parentId: "pressure-cooker",
      name: "Pressure Regulator",
      iconKey: "gauge",
      description: "Whistle weights and regulators.",
    },
    {
      id: "pressure-cooker--handle",
      parentId: "pressure-cooker",
      name: "Handle",
      iconKey: "wrench",
      description: "Side and main cooker handles.",
    },
    {
      id: "pressure-cooker--lid",
      parentId: "pressure-cooker",
      name: "Lid",
      iconKey: "cooking-pot",
      description: "Outer and inner cooker lids.",
    },
    {
      id: "pressure-cooker--vent-tube",
      parentId: "pressure-cooker",
      name: "Vent Tube",
      iconKey: "settings",
      description: "Steam vent nozzles and tubes.",
    },

    // Gas Stove (4 — matches existing IDs)
    {
      id: "gas-stove--burner",
      parentId: "gas-stove",
      name: "Burner",
      iconKey: "flame",
      description: "Brass and cast iron stove burners.",
    },
    {
      id: "gas-stove--control-knob",
      parentId: "gas-stove",
      name: "Control Knob",
      iconKey: "settings",
      description: "Flame control knobs and spindles.",
    },
    {
      id: "gas-stove--pan-support",
      parentId: "gas-stove",
      name: "Pan Support",
      iconKey: "layers",
      description: "Square and round burner pan stands.",
    },
    {
      id: "gas-stove--gas-valve",
      parentId: "gas-stove",
      name: "Gas Valve",
      iconKey: "gauge",
      description: "Gas inlet valves and nozzles.",
    },

    // Washing Machine (5 — matches existing IDs)
    {
      id: "washing-machine--motor",
      parentId: "washing-machine",
      name: "Motor",
      iconKey: "cog",
      description: "Wash and spin motors.",
    },
    {
      id: "washing-machine--inlet-valve",
      parentId: "washing-machine",
      name: "Inlet Valve",
      iconKey: "droplets",
      description: "Single and double solenoid water valves.",
    },
    {
      id: "washing-machine--drain-pump",
      parentId: "washing-machine",
      name: "Drain Pump",
      iconKey: "droplets",
      description: "Drain pump assemblies and motors.",
    },
    {
      id: "washing-machine--belt",
      parentId: "washing-machine",
      name: "Belt",
      iconKey: "settings",
      description: "Drive belts and pulleys.",
    },
    {
      id: "washing-machine--hose",
      parentId: "washing-machine",
      name: "Hose",
      iconKey: "layers",
      description: "Inlet and drain hoses.",
    },

    // Refrigerator (4 — matches existing IDs)
    {
      id: "refrigerator--compressor",
      parentId: "refrigerator",
      name: "Compressor",
      iconKey: "refrigerator",
      description: "Single and double door compressors.",
    },
    {
      id: "refrigerator--thermostat",
      parentId: "refrigerator",
      name: "Thermostat",
      iconKey: "thermometer",
      description: "Capillary and electronic thermostats.",
    },
    {
      id: "refrigerator--relay",
      parentId: "refrigerator",
      name: "Relay",
      iconKey: "plug",
      description: "Starter relays and overload protectors.",
    },
    {
      id: "refrigerator--fan-motor",
      parentId: "refrigerator",
      name: "Fan Motor",
      iconKey: "fan",
      description: "Condenser and evaporator fan motors.",
    },

    // Mixer Grinder (5 — includes "Motor" matching Washing Machine safely)
    {
      id: "mixer-grinder--motor",
      parentId: "mixer-grinder",
      name: "Motor",
      iconKey: "cog",
      description: "Armature and mixer grinder motors.",
    },
    {
      id: "mixer-grinder--coupler",
      parentId: "mixer-grinder",
      name: "Coupler",
      iconKey: "settings",
      description: "Motor and jar drive couplers.",
    },
    {
      id: "mixer-grinder--blade",
      parentId: "mixer-grinder",
      name: "Blade",
      iconKey: "wrench",
      description: "Grinding, chutney, and liquidizer blades.",
    },
    {
      id: "mixer-grinder--carbon-brush",
      parentId: "mixer-grinder",
      name: "Carbon Brush",
      iconKey: "plug",
      description: "Replacement motor carbon brushes.",
    },
    {
      id: "mixer-grinder--jar",
      parentId: "mixer-grinder",
      name: "Jar",
      iconKey: "package",
      description: "Mixer jars, lids, and bushes.",
    },

    // Electric Iron (4)
    {
      id: "electric-iron--heating-element",
      parentId: "electric-iron",
      name: "Heating Element",
      iconKey: "zap",
      description: "Dry and steam iron heating coils.",
    },
    {
      id: "electric-iron--thermostat",
      parentId: "electric-iron",
      name: "Thermostat",
      iconKey: "thermometer",
      description: "Temperature control thermostats.",
    },
    {
      id: "electric-iron--power-cord",
      parentId: "electric-iron",
      name: "Power Cord",
      iconKey: "plug",
      description: "Braided iron power cords.",
    },
    {
      id: "electric-iron--indicator",
      parentId: "electric-iron",
      name: "Indicator",
      iconKey: "zap",
      description: "Neon indicator lamps and covers.",
    },

    // Water Purifier (4)
    {
      id: "water-purifier--ro-membrane",
      parentId: "water-purifier",
      name: "RO Membrane",
      iconKey: "droplets",
      description: "Reverse osmosis membrane cartridges.",
    },
    {
      id: "water-purifier--filter",
      parentId: "water-purifier",
      name: "Filter",
      iconKey: "droplets",
      description: "Sediment and carbon inline filters.",
    },
    {
      id: "water-purifier--solenoid-valve",
      parentId: "water-purifier",
      name: "Solenoid Valve",
      iconKey: "gauge",
      description: "24V RO solenoid shut-off valves.",
    },
    {
      id: "water-purifier--adapter",
      parentId: "water-purifier",
      name: "Adapter",
      iconKey: "plug",
      description: "SMPS power adapters for purifiers.",
    },

    // Fan (4)
    {
      id: "fan--capacitor",
      parentId: "fan",
      name: "Capacitor",
      iconKey: "zap",
      description: "Ceiling and pedestal fan condensers.",
    },
    {
      id: "fan--bearing",
      parentId: "fan",
      name: "Bearing",
      iconKey: "cog",
      description: "Ball bearings for fan rotors.",
    },
    {
      id: "fan--regulator",
      parentId: "fan",
      name: "Regulator",
      iconKey: "gauge",
      description: "Step and electronic fan regulators.",
    },
    {
      id: "fan--coil",
      parentId: "fan",
      name: "Coil",
      iconKey: "settings",
      description: "Replacement stator winding coils.",
    },

    // Other Accessories (3)
    {
      id: "other-accessories--connector",
      parentId: "other-accessories",
      name: "Connector",
      iconKey: "plug",
      description: "Wire connectors and terminals.",
    },
    {
      id: "other-accessories--wire",
      parentId: "other-accessories",
      name: "Wire",
      iconKey: "layers",
      description: "Insulated appliance hookup wires.",
    },
    {
      id: "other-accessories--switch",
      parentId: "other-accessories",
      name: "Switch",
      iconKey: "zap",
      description: "Rocker, push, and rotary switches.",
    },
  ];

/**
 * Maps existing sample product SKUs to their matching stable subcategory IDs.
 * Leaves items without a clear subcategory (e.g. Gas Lighter, Fridge Bulb) unset.
 */
export const SAMPLE_SUBCATEGORY_ID_BY_SKU: Readonly<Record<string, string>> = {
  "AP-1001": "gas-stove--burner",
  "AP-1002": "pressure-cooker--gasket",
  "AP-1003": "washing-machine--inlet-valve",
  "AP-1004": "refrigerator--compressor",
  "AP-1005": "pressure-cooker--pressure-regulator",
  "AP-1006": "washing-machine--drain-pump",
  "AP-1007": "refrigerator--thermostat",
  "AP-1008": "gas-stove--pan-support",
  "AP-1011": "refrigerator--fan-motor",
  "AP-1012": "gas-stove--control-knob",
  "AP-1013": "pressure-cooker--safety-valve",
  "AP-1014": "washing-machine--hose",
};

export function normalizeSubcategoryName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function normalizeSubcategoryNameKey(raw: string): string {
  return normalize(normalizeSubcategoryName(raw));
}

export function normalizeSubcategoryDescription(
  raw?: string | null,
): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, " ");
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Generates a stable URL-safe subcategory ID scoped under its parent category.
 * Never call this on rename — existing subcategory IDs are strictly immutable.
 */
export function toStableSubcategoryId(
  parentId: string,
  name: string,
  existingIds: ReadonlySet<string>,
): string {
  const slug = normalizeSubcategoryNameKey(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const root = `${parentId}--${slug || "subcategory"}`;
  if (!existingIds.has(root)) return root;

  let counter = 2;
  while (existingIds.has(`${root}-${counter}`)) {
    counter += 1;
  }
  return `${root}-${counter}`;
}

export interface SubcategoryNameValidationResult {
  valid: boolean;
  trimmed: string;
  nameKey: string;
  error?: string;
  isArchivedDuplicate?: boolean;
  duplicateSubcategory?: SubcategoryRecord;
}

/**
 * Validates a subcategory name for emptiness, length, and normalized
 * case-insensitive duplicates **within the same parent category only**.
 * Identical names under different parent categories are explicitly allowed.
 */
export function validateSubcategoryName(
  raw: string,
  parentId: string | null | undefined,
  existingSubcategories: readonly SubcategoryRecord[],
  excludeId?: string,
): SubcategoryNameValidationResult {
  const trimmed = normalizeSubcategoryName(raw);
  const nameKey = normalizeSubcategoryNameKey(raw);

  if (!parentId || !parentId.trim()) {
    return {
      valid: false,
      trimmed,
      nameKey,
      error: "Select a parent category first.",
    };
  }

  if (!trimmed || !nameKey) {
    return {
      valid: false,
      trimmed,
      nameKey,
      error: "Subcategory name is required.",
    };
  }

  if (trimmed.length > MAX_SUBCATEGORY_NAME_LENGTH) {
    return {
      valid: false,
      trimmed,
      nameKey,
      error: `Subcategory name must be ${MAX_SUBCATEGORY_NAME_LENGTH} characters or fewer.`,
    };
  }

  const duplicate = existingSubcategories.find(
    (sub) =>
      sub.id !== excludeId &&
      sub.parentId === parentId &&
      sub.nameKey === nameKey,
  );

  if (duplicate) {
    return {
      valid: false,
      trimmed,
      nameKey,
      isArchivedDuplicate: duplicate.archived,
      duplicateSubcategory: duplicate,
      error: duplicate.archived
        ? `An archived subcategory named "${duplicate.name}" already exists in this category. Restore it instead.`
        : `Subcategory "${duplicate.name}" already exists in this category.`,
    };
  }

  return { valid: true, trimmed, nameKey };
}

export function validateSubcategoryDescription(
  raw?: string | null,
): string | undefined {
  const trimmed = (raw ?? "").trim();
  if (trimmed.length > MAX_SUBCATEGORY_DESCRIPTION_LENGTH) {
    return `Description must be ${MAX_SUBCATEGORY_DESCRIPTION_LENGTH} characters or fewer.`;
  }
  return undefined;
}

export interface SubcategoryFilterOptions {
  parentId?: string;
  query?: string;
  status?: CategoryStatusFilter;
  sortDirection?: CategorySortDirection;
}

const collator = new Intl.Collator("en", { sensitivity: "base" });

export function filterAndSortSubcategories(
  subcategories: readonly SubcategoryRecord[],
  {
    parentId,
    query = "",
    status = "all",
    sortDirection = "asc",
  }: SubcategoryFilterOptions = {},
): SubcategoryRecord[] {
  const normalizedQuery = normalizeSubcategoryNameKey(query);
  const filtered = subcategories.filter((sub) => {
    if (parentId && sub.parentId !== parentId) return false;
    if (status === "active" && sub.archived) return false;
    if (status === "archived" && !sub.archived) return false;
    if (!normalizedQuery) return true;
    const inName = normalizeSubcategoryNameKey(sub.name).includes(
      normalizedQuery,
    );
    const inDesc = sub.description
      ? normalizeSubcategoryNameKey(sub.description).includes(normalizedQuery)
      : false;
    return inName || inDesc;
  });

  filtered.sort((a, b) => {
    const cmp = collator.compare(a.name, b.name);
    if (cmp !== 0) return sortDirection === "asc" ? cmp : -cmp;
    return a.id.localeCompare(b.id);
  });

  return filtered;
}

export interface ProductSubcategoryLinkLike {
  categoryId?: string | null;
  subcategoryId?: string | null;
  subcategory?: string;
  archived?: boolean;
}

export interface SubcategoryProductCounts {
  activeCount: number;
  archivedCount: number;
  totalCount: number;
}

/**
 * Computes active, archived, and total product counts for a subcategory.
 * Matches by stable `subcategoryId` first, falling back to parent category +
 * normalized subcategory name.
 */
export function countProductsForSubcategory(
  subcategory: Pick<SubcategoryRecord, "id" | "parentId" | "name" | "nameKey">,
  products: readonly ProductSubcategoryLinkLike[],
): SubcategoryProductCounts {
  let activeCount = 0;
  let archivedCount = 0;
  const targetNameKey =
    subcategory.nameKey || normalizeSubcategoryNameKey(subcategory.name);

  for (let i = 0; i < products.length; i++) {
    const product = products[i]!;
    let matches = false;
    if (product.subcategoryId) {
      matches = product.subcategoryId === subcategory.id;
    } else if (
      product.subcategory &&
      product.categoryId === subcategory.parentId
    ) {
      matches =
        normalizeSubcategoryNameKey(product.subcategory) === targetNameKey;
    }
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
 * Builds the unified live CategoryCatalog for Add Product and forms.
 * - Preserves individual `archived` flags on CategoryRecord & SubcategoryRecord.
 * - Marks subcategories under an archived parent as effectively unavailable
 *   for new product selection without altering each subcategory's own archive flag.
 */
export function buildCategoryCatalogWithSubcategories(
  categoryRecords: readonly CategoryRecord[],
  subcategoryRecords: readonly SubcategoryRecord[],
): CategoryCatalog {
  const sortedCats = [...categoryRecords].sort((a, b) => {
    const cmp = collator.compare(a.name, b.name);
    if (cmp !== 0) return cmp;
    return a.id.localeCompare(b.id);
  });
  const archivedParentIds = new Set(
    sortedCats.filter((c) => c.archived).map((c) => c.id),
  );
  const validParentIds = new Set(sortedCats.map((c) => c.id));

  const categories: ProductCategory[] = sortedCats.map((c) => ({
    id: c.id,
    name: c.name,
    archived: c.archived,
  }));

  const sortedSubs = [...subcategoryRecords]
    .filter((s) => validParentIds.has(s.parentId))
    .sort((a, b) => {
      const cmp = collator.compare(a.name, b.name);
      if (cmp !== 0) return cmp;
      return a.id.localeCompare(b.id);
    });

  const subcategories: ProductSubcategory[] = sortedSubs.map((s) => ({
    id: s.id,
    parentId: s.parentId,
    name: s.name,
    archived: s.archived || archivedParentIds.has(s.parentId),
  }));

  return { categories, subcategories };
}

/**
 * Resolves a URL `?subcategory=` parameter against live subcategories,
 * scoped to `parentCategoryId` when provided so identical names across
 * different categories (e.g. Mixer Grinder -> Motor vs Washing Machine -> Motor)
 * always resolve unambiguously.
 */
export function resolveSubcategoryFromUrlParam(
  param: string | null | undefined,
  subcategories: readonly SubcategoryRecord[],
  parentCategoryId?: string | null,
): SubcategoryRecord | undefined {
  if (!param) return undefined;
  const trimmed = param.trim();
  if (!trimmed) return undefined;

  const byId = subcategories.find((sub) => sub.id === trimmed);
  if (byId) return byId;

  const key = normalizeSubcategoryNameKey(trimmed);
  return subcategories.find(
    (sub) =>
      sub.nameKey === key &&
      (!parentCategoryId || sub.parentId === parentCategoryId),
  );
}

export function resolveProductSubcategoryId(
  sku: string | undefined,
  subcategoryId: string | null | undefined,
): string | null {
  if (subcategoryId && subcategoryId.trim().length > 0) {
    return subcategoryId.trim();
  }
  if (!sku) return null;
  return SAMPLE_SUBCATEGORY_ID_BY_SKU[sku] ?? null;
}

export function hasSubcategoryFormChanges(
  current: {
    parentId: string;
    name: string;
    iconKey: string | null;
    description: string;
  },
  initial: {
    parentId: string;
    name: string;
    iconKey: string | null;
    description: string;
  },
): boolean {
  return (
    current.parentId !== initial.parentId ||
    current.name !== initial.name ||
    (current.iconKey ?? null) !== (initial.iconKey ?? null) ||
    current.description !== initial.description
  );
}
