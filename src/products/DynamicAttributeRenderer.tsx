import type {
  CustomAttributeValue,
  MeasurementValue,
} from "./CategoryAttributeConfig";
import { DynamicAttributeField } from "./DynamicAttributeField";
import { MaterialSelector } from "./MaterialSelector";
import type { UseProductAttributesResult } from "./useProductAttributes";

export interface DynamicAttributeRendererProps {
  attributes: UseProductAttributesResult;
}

/**
 * Renders the ordered dynamic specification fields for the currently selected
 * category & subcategory without hardcoding category layouts inside the form.
 */
export function DynamicAttributeRenderer({
  attributes,
}: DynamicAttributeRendererProps) {
  if (attributes.activeDefinitions.length === 0) {
    return null;
  }

  return (
    <div
      data-testid="dynamic-attributes-grid"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
    >
      {attributes.activeDefinitions.map((def) => {
        if (def.id === "material") {
          return (
            <MaterialSelector
              key={def.id}
              options={attributes.materialOptions}
              value={attributes.values.material}
              onChange={attributes.setMaterial}
            />
          );
        }

        if (def.id === "capacity") {
          return (
            <DynamicAttributeField
              key={def.id}
              definition={def}
              value={attributes.values.capacity}
              error={attributes.fieldErrors[def.id]}
              onChange={(next) => {
                if (typeof next === "object" && !Array.isArray(next)) {
                  attributes.setCapacity(next as MeasurementValue);
                }
              }}
            />
          );
        }

        if (def.id === "size") {
          return (
            <DynamicAttributeField
              key={def.id}
              definition={def}
              value={attributes.values.size}
              error={attributes.fieldErrors[def.id]}
              onChange={(next) => {
                if (typeof next === "object" && !Array.isArray(next)) {
                  attributes.setSize(next as MeasurementValue);
                }
              }}
            />
          );
        }

        const value: CustomAttributeValue | undefined =
          attributes.values.customAttributes[def.id];

        return (
          <DynamicAttributeField
            key={def.id}
            definition={def}
            value={value}
            error={attributes.fieldErrors[def.id]}
            onChange={(next) => attributes.setCustomAttribute(def.id, next)}
          />
        );
      })}
    </div>
  );
}
