import { receiptProducts } from "../integration/records";
import { createProductDetailsPreviewRepository } from "./productDetailsRepository";
import { sampleInventoryProducts } from "../inventory/inventoryData";
import { sampleProductDetailsList } from "./sampleProductDetails";

// Keep the standalone QA preview and its reset control separate from the app.
export const demoCatalog = createProductDetailsPreviewRepository({
  extraProducts: () =>
    receiptProducts().map((product) => ({
      product,
      photos: [],
      dynamicAttributes: [],
      isSampleData: true,
    })),
  seed: sampleInventoryProducts.map((product) => ({
    ...sampleProductDetailsList.find((r) => r.product.sku === product.sku)!,
    product,
  })),
  storage: {
    getItem: (key) => localStorage.getItem("app." + key),
    setItem: (key, value) => localStorage.setItem("app." + key, value),
  },
});
export const demoCatalogChange = "aparts-demo-catalog-change";
