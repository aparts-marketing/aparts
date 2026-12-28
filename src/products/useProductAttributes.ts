import { useCallback, useMemo, useRef, useState } from "react";
import {
  buildFilterableSpecificationsPayload,
  createEmptySpecificationsState,
  deduplicateOptionLabels,
  getFieldsForCategory,
  getIncompatiblePopulatedFields,
  hasSpecificationChanges,
  normalizeCompatibleModelKey,
  pruneIncompatibleAttributes,
  SAMPLE_BRAND_OPTIONS,
  SAMPLE_MATERIAL_OPTIONS,
  validateMeasurementValue,
  type AttributeFieldDefinition,
  type CompatibleModelEntry,
  type CustomAttributeValue,
  type MeasurementValue,
  type ProductSpecificationsState,
  DEFAULT_ATTRIBUTE_DEFINITIONS,
} from "./CategoryAttributeConfig";

function createEntryId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface UseProductAttributesOptions {
  categoryId: string | null;
  subcategoryId: string | null;
  initialValues?: ProductSpecificationsState;
  /** Optional dynamic catalog brands merged with sample defaults. */
  existingBrands?: readonly string[];
  /** Optional custom attribute definitions (defaults to prototype category config). */
  definitions?: readonly AttributeFieldDefinition[];
}

export interface UseProductAttributesResult {
  values: ProductSpecificationsState;
  activeDefinitions: AttributeFieldDefinition[];
  brandOptions: string[];
  materialOptions: string[];
  fieldErrors: Record<string, string>;
  hasErrors: boolean;
  isDirty: boolean;
  setBrand: (brand: string) => void;
  setModelNumber: (modelNumber: string) => void;
  setCapacity: (next: MeasurementValue) => void;
  setSize: (next: MeasurementValue) => void;
  setMaterial: (material: string) => void;
  setCustomAttribute: (fieldId: string, value: CustomAttributeValue) => void;
  addCompatibleModel: (
    brand: string,
    modelNumber: string,
  ) => { ok: boolean; error?: string };
  updateCompatibleModel: (
    id: string,
    brand: string,
    modelNumber: string,
  ) => { ok: boolean; error?: string };
  removeCompatibleModel: (id: string) => void;
  getIncompatibleForCategoryChange: (
    nextCategoryId: string | null,
    nextSubcategoryId: string | null,
    nextAllowedDefinitions?: readonly AttributeFieldDefinition[],
  ) => AttributeFieldDefinition[];
  pruneForCategoryChange: (
    nextCategoryId: string | null,
    nextSubcategoryId: string | null,
    nextAllowedDefinitions?: readonly AttributeFieldDefinition[],
  ) => void;
  buildSearchFilterPayload: () => ReturnType<
    typeof buildFilterableSpecificationsPayload
  >;
  resetAttributes: () => void;
}

/**
 * Controlled hook managing optional dynamic product specifications,
 * compatible appliance models, and custom attributes (Phase 07.4).
 *
 * - Keeps new brands/materials strictly in temporary form state until saved.
 * - Never mutates saved inventory or creates duplicate compatible entries.
 * - Warns & prunes incompatible hidden fields when category changes.
 */
export function useProductAttributes({
  categoryId,
  subcategoryId,
  initialValues,
  existingBrands = [],
  definitions = DEFAULT_ATTRIBUTE_DEFINITIONS,
}: UseProductAttributesOptions): UseProductAttributesResult {
  const initialRef = useRef<ProductSpecificationsState>(
    initialValues ?? createEmptySpecificationsState(),
  );
  const [values, setValues] = useState<ProductSpecificationsState>(
    () => initialRef.current,
  );

  const activeDefinitions = useMemo(
    () => getFieldsForCategory(categoryId, subcategoryId, definitions),
    [categoryId, definitions, subcategoryId],
  );

  const brandOptions = useMemo(
    () =>
      deduplicateOptionLabels([
        ...existingBrands,
        ...SAMPLE_BRAND_OPTIONS,
        ...(values.brand ? [values.brand] : []),
      ]),
    [existingBrands, values.brand],
  );

  const materialOptions = useMemo(
    () =>
      deduplicateOptionLabels([
        ...SAMPLE_MATERIAL_OPTIONS,
        ...(values.material ? [values.material] : []),
      ]),
    [values.material],
  );

  const fieldErrors = useMemo<Record<string, string>>(() => {
    const errors: Record<string, string> = {};
    for (const def of activeDefinitions) {
      if (def.id === "capacity") {
        const err = validateMeasurementValue(values.capacity.value, {
          allowFractions: def.allowFractions,
        });
        if (err) errors[def.id] = err;
      } else if (def.id === "size") {
        const err = validateMeasurementValue(values.size.value, {
          allowFractions: def.allowFractions,
        });
        if (err) errors[def.id] = err;
      } else if (def.type === "measurement") {
        const raw = values.customAttributes[def.id];
        if (raw && typeof raw === "object" && !Array.isArray(raw)) {
          const err = validateMeasurementValue(raw.value, {
            allowFractions: def.allowFractions,
          });
          if (err) errors[def.id] = err;
        }
      } else if (def.type === "number") {
        const raw = values.customAttributes[def.id];
        if (typeof raw === "string" && raw.trim()) {
          if (!/^\d+$/.test(raw.trim())) {
            errors[def.id] = "Enter a valid whole number.";
          }
        }
      } else if (def.type === "decimal") {
        const raw = values.customAttributes[def.id];
        if (typeof raw === "string" && raw.trim()) {
          if (!/^\d+(?:\.\d+)?$/.test(raw.trim())) {
            errors[def.id] = "Enter a valid positive number.";
          }
        }
      }
    }
    return errors;
  }, [activeDefinitions, values]);

  const hasErrors = Object.keys(fieldErrors).length > 0;

  const isDirty = useMemo(
    () => hasSpecificationChanges(values, initialRef.current),
    [values],
  );

  const setBrand = useCallback((brand: string) => {
    setValues((prev) => ({ ...prev, brand }));
  }, []);

  const setModelNumber = useCallback((modelNumber: string) => {
    setValues((prev) => ({ ...prev, modelNumber }));
  }, []);

  const setCapacity = useCallback((capacity: MeasurementValue) => {
    setValues((prev) => ({ ...prev, capacity }));
  }, []);

  const setSize = useCallback((size: MeasurementValue) => {
    setValues((prev) => ({ ...prev, size }));
  }, []);

  const setMaterial = useCallback((material: string) => {
    setValues((prev) => ({ ...prev, material }));
  }, []);

  const setCustomAttribute = useCallback(
    (fieldId: string, value: CustomAttributeValue) => {
      setValues((prev) => ({
        ...prev,
        customAttributes: {
          ...prev.customAttributes,
          [fieldId]: value,
        },
      }));
    },
    [],
  );

  const addCompatibleModel = useCallback(
    (brand: string, modelNumber: string) => {
      const cleanBrand = brand.trim();
      const cleanModel = modelNumber.trim();
      if (!cleanBrand || !cleanModel) {
        return {
          ok: false,
          error: "Enter both appliance brand and model number.",
        };
      }
      const key = normalizeCompatibleModelKey(cleanBrand, cleanModel);
      const exists = values.compatibleModels.some(
        (entry) =>
          normalizeCompatibleModelKey(entry.brand, entry.modelNumber) === key,
      );
      if (exists) {
        return {
          ok: false,
          error: "This compatible model has already been added.",
        };
      }
      const entry: CompatibleModelEntry = {
        id: createEntryId(),
        brand: cleanBrand,
        modelNumber: cleanModel,
      };
      setValues((prev) => ({
        ...prev,
        compatibleModels: [...prev.compatibleModels, entry],
      }));
      return { ok: true };
    },
    [values.compatibleModels],
  );

  const updateCompatibleModel = useCallback(
    (id: string, brand: string, modelNumber: string) => {
      const cleanBrand = brand.trim();
      const cleanModel = modelNumber.trim();
      if (!cleanBrand || !cleanModel) {
        return {
          ok: false,
          error: "Enter both appliance brand and model number.",
        };
      }
      const key = normalizeCompatibleModelKey(cleanBrand, cleanModel);
      const exists = values.compatibleModels.some(
        (entry) =>
          entry.id !== id &&
          normalizeCompatibleModelKey(entry.brand, entry.modelNumber) === key,
      );
      if (exists) {
        return {
          ok: false,
          error: "This compatible model has already been added.",
        };
      }
      setValues((prev) => ({
        ...prev,
        compatibleModels: prev.compatibleModels.map((entry) =>
          entry.id === id
            ? { ...entry, brand: cleanBrand, modelNumber: cleanModel }
            : entry,
        ),
      }));
      return { ok: true };
    },
    [values.compatibleModels],
  );

  const removeCompatibleModel = useCallback((id: string) => {
    setValues((prev) => ({
      ...prev,
      compatibleModels: prev.compatibleModels.filter((e) => e.id !== id),
    }));
  }, []);

  const getIncompatibleForCategoryChange = useCallback(
    (
      nextCategoryId: string | null,
      nextSubcategoryId: string | null,
      nextAllowedDefinitions?: readonly AttributeFieldDefinition[],
    ) => {
      if (nextAllowedDefinitions) {
        const nextIds = new Set(nextAllowedDefinitions.map((d) => d.id));
        const affected: AttributeFieldDefinition[] = [];
        for (const def of activeDefinitions) {
          if (def.archived || nextIds.has(def.id)) continue;
          if (def.id === "capacity" && values.capacity.value.trim()) {
            affected.push(def);
          } else if (def.id === "size" && values.size.value.trim()) {
            affected.push(def);
          } else if (def.id === "material" && values.material.trim()) {
            affected.push(def);
          } else if (!def.isCoreField) {
            const raw = values.customAttributes[def.id];
            const populated =
              typeof raw === "boolean" ||
              (typeof raw === "string" && raw.trim().length > 0) ||
              (Array.isArray(raw) && raw.length > 0) ||
              (typeof raw === "object" &&
                raw !== null &&
                "value" in raw &&
                raw.value.trim().length > 0);
            if (populated) affected.push(def);
          }
        }
        return affected;
      }
      return getIncompatiblePopulatedFields(
        values,
        nextCategoryId,
        nextSubcategoryId,
        definitions,
      );
    },
    [activeDefinitions, definitions, values],
  );

  const pruneForCategoryChange = useCallback(
    (
      nextCategoryId: string | null,
      nextSubcategoryId: string | null,
      nextAllowedDefinitions?: readonly AttributeFieldDefinition[],
    ) => {
      if (nextAllowedDefinitions) {
        const nextIds = new Set(nextAllowedDefinitions.map((d) => d.id));
        setValues((prev) => {
          const nextCustom: Record<string, CustomAttributeValue> = {};
          for (const [k, v] of Object.entries(prev.customAttributes)) {
            if (nextIds.has(k)) nextCustom[k] = v;
          }
          return {
            ...prev,
            capacity: nextIds.has("capacity")
              ? prev.capacity
              : { value: "", unit: prev.capacity.unit },
            size: nextIds.has("size")
              ? prev.size
              : { value: "", unit: prev.size.unit },
            material: nextIds.has("material") ? prev.material : "",
            customAttributes: nextCustom,
          };
        });
        return;
      }
      setValues((prev) =>
        pruneIncompatibleAttributes(
          prev,
          nextCategoryId,
          nextSubcategoryId,
          definitions,
        ),
      );
    },
    [definitions],
  );

  const buildSearchFilterPayload = useCallback(
    () => buildFilterableSpecificationsPayload(values, activeDefinitions),
    [activeDefinitions, values],
  );

  const resetAttributes = useCallback(() => {
    setValues(createEmptySpecificationsState());
  }, []);

  return {
    values,
    activeDefinitions,
    brandOptions,
    materialOptions,
    fieldErrors,
    hasErrors,
    isDirty,
    setBrand,
    setModelNumber,
    setCapacity,
    setSize,
    setMaterial,
    setCustomAttribute,
    addCompatibleModel,
    updateCompatibleModel,
    removeCompatibleModel,
    getIncompatibleForCategoryChange,
    pruneForCategoryChange,
    buildSearchFilterPayload,
    resetAttributes,
  };
}
