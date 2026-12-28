import type { InventoryProduct } from "../inventory/inventoryData";
import { getAddToBillAvailability } from "../inventory/productQuickActions";
import { loadPostingStore } from "./postingService";
import {
  addProductToCart,
  loadBillingDraft,
  saveBillingDraft,
} from "./billingLogic";

export function addFromInventory(product: InventoryProduct): string | null {
  if (product.archived) return "This product is archived.";
  const current = loadBillingDraft();
  const stock = loadPostingStore().stockOverrides[product.sku] ?? product.stock;
  const qty = current.items.find((i) => i.sku === product.sku)?.quantity ?? 0;
  const check = getAddToBillAvailability(
    { ...product, stock },
    qty,
    current.priceMode,
  );
  if (!check.allowed)
    return check.disabledReason ?? "Check stock before billing.";
  const items = addProductToCart(current.items, product, current.priceMode);
  return saveBillingDraft({ ...current, items })
    ? null
    : "Could not save the bill. Check browser storage.";
}
