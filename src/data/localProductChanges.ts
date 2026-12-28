import { getApartsDb } from "./apartsDb";
import type { InventoryProduct } from "../inventory/inventoryData";
import { normalizeProductNameKey } from "../products/DuplicateProductDetector";
import type { UserRole } from "../more/menuConfig";

export async function setLocalArchive(
  product: InventoryProduct,
  archived: boolean,
) {
  const db = getApartsDb();
  await db.transaction("rw", db.catalogProducts, async () => {
    const p = await db.catalogProducts.get(product.id!);
    if (!p || p.updatedAt !== product.updatedAt)
      throw Error("Product changed. Refresh and try again.");
    await db.catalogProducts.update(p.id, {
      archived,
      updatedAt: new Date().toISOString(),
      version: p.version + 1,
    });
  });
}

export async function editLocalProduct(
  product: InventoryProduct,
  role: UserRole,
  name: string,
  retailPricePaise: number | null,
  wholesalePricePaise: number | null,
) {
  const db = getApartsDb();
  const nameKey = normalizeProductNameKey(name);
  if (!nameKey) throw Error("Enter a product name.");
  await db.transaction("rw", db.catalogProducts, db.priceHistory, async () => {
    const p = await db.catalogProducts.get(product.id!);
    if (!p || p.archived || p.updatedAt !== product.updatedAt)
      throw Error("Product changed. Refresh and try again.");
    const updatedAt = new Date().toISOString();
    const changes = {
      name,
      nameKey,
      retailPricePaise,
      wholesalePricePaise,
      updatedAt,
      version: p.version + 1,
    };
    await db.catalogProducts.update(p.id, changes);
    for (const priceType of ["retail", "wholesale"] as const) {
      const key = `${priceType}PricePaise` as const;
      if (p[key] !== changes[key])
        await db.priceHistory.add({
          id: crypto.randomUUID(),
          sku: p.sku,
          productId: p.id,
          priceType,
          previousPaise: p[key],
          newPaise: changes[key],
          timestamp: updatedAt,
          actor: role === "owner" ? "Owner" : "Admin",
          source: "Product Edit",
        });
    }
  });
}
