import { useState } from "react";
import { useProductCatalog } from "../data";
import { editLocalProduct } from "../data/localProductChanges";
import type { InventoryProduct } from "../inventory/inventoryData";
import { normalizeProductNameKey } from "../products/DuplicateProductDetector";
import { parseOptionalPriceToPaise } from "../products/productPricing";
import { Button, TextInput } from "../design-system";
import type { UserRole } from "../more/menuConfig";

const price = (value: number | null) =>
  value === null ? "" : (value / 100).toFixed(2);
export function LocalProductEditor({
  product,
  role,
  pricing,
  onDone,
}: {
  product: InventoryProduct;
  role: UserRole;
  pricing: boolean;
  onDone: () => void;
}) {
  const { products, refreshCatalog } = useProductCatalog();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mx-auto flex max-w-lg flex-col gap-4 rounded-xl border border-edge-subtle bg-surface p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget);
        const name = String(data.get("name")).trim();
        const retail = parseOptionalPriceToPaise(String(data.get("retail")));
        const wholesale = parseOptionalPriceToPaise(
          String(data.get("wholesale")),
        );
        if (retail.error || wholesale.error)
          return setError(retail.error || wholesale.error || "Check prices.");
        if (
          products.some(
            (p) =>
              p.sku !== product.sku &&
              normalizeProductNameKey(p.name) === normalizeProductNameKey(name),
          )
        )
          return setError("A product with that name already exists.");
        setBusy(true);
        try {
          await editLocalProduct(
            product,
            role,
            name,
            retail.paise,
            wholesale.paise,
          );
          await refreshCatalog();
          onDone();
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Unable to save product.",
          );
          setBusy(false);
        }
      }}
    >
      <h1 className="font-bold">
        {pricing ? "Update Price" : "Edit Product"} · {product.sku}
      </h1>
      <TextInput
        label="Product name"
        name="name"
        required
        readOnly={pricing}
        defaultValue={product.name}
      />
      <TextInput
        label="Retail Price (₹)"
        name="retail"
        inputMode="decimal"
        defaultValue={price(product.retailPricePaise)}
      />
      <TextInput
        label="Wholesale Price (₹)"
        name="wholesale"
        inputMode="decimal"
        defaultValue={price(product.wholesalePricePaise)}
      />
      <p className="text-sm text-fg-muted">
        Leave a price blank to mark it as not set.
      </p>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>
        Save Changes
      </Button>
      <Button type="button" variant="outline" disabled={busy} onClick={onDone}>
        Cancel
      </Button>
    </form>
  );
}
