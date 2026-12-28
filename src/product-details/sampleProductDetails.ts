import {
  sampleInventoryProducts,
  type InventoryProduct,
} from "../inventory/inventoryData.ts";
import {
  extractProductDynamicAttributes,
  resolveProductGalleryPhotos,
} from "./productDetailsUtils.ts";
import type { ProductDetailsRecord, ProductOwnerOnlyDetails } from "./types.ts";

/**
 * Isolated read-only sample metadata overlay for testing Product Details states:
 * - Multi-photo gallery (AP-1001: 5 views, AP-1002: 3 views)
 * - Healthy counted stock (AP-1001: 24 pcs, threshold 5)
 * - Low stock counted (AP-1002: 2 pcs, threshold 5)
 * - Out of stock counted (AP-1004: 0 pcs)
 * - Manual High / Medium / Low / Very Low (AP-1005, AP-1008, AP-1014, AP-1012)
 * - Unconfigured opening stock & missing prices (AP-1015)
 * - Decimal selling prices (AP-1014)
 * - Archived product (AP-1010)
 * - Negative stock review state (AP-9901, preview-only edge case)
 * - Missing image fallback (AP-9902, preview-only edge case)
 * - Genuine ₹0 retail price example vs "Not set" (AP-9902)
 *
 * ZERO real personal, supplier, or shop data. Strictly fictional preview data.
 */

interface SampleDetailsOverlay {
  subcategory?: string;
  brand?: string;
  modelNumber?: string;
  partNumber?: string;
  capacity?: string;
  size?: string;
  material?: string;
  compatibleModels?: string[];
  description?: string;
  unit?: string;
  mrpPaise?: number | null;
  customAttributes?: Record<string, string | string[]>;
  publicNotes?: string;
  ownerOnly?: ProductOwnerOnlyDetails;
  createdAt?: string;
  updatedAt?: string;
  syncStatus?: "local" | "synced" | "pending" | "offline";
}

const SAMPLE_OVERLAY_BY_SKU: Record<string, SampleDetailsOverlay> = {
  "AP-1001": {
    subcategory: "Burner",
    brand: "Universal Brass",
    modelNumber: "BR-L88",
    partNumber: "GS-BR-88L",
    size: "Large (88 mm)",
    material: "Solid Brass",
    compatibleModels: [
      "Prestige Marvel 3B",
      "Butterfly Smart 2B",
      "Sunflame GT",
    ],
    description:
      "Heavy-duty machined brass large gas stove burner with uniform flame holes.",
    unit: "pcs",
    mrpPaise: 32000,
    customAttributes: {
      burnerType: "Tri-pin",
      finish: "Natural Brass",
      holePattern: "28 Flame Ports",
    },
    publicNotes: "Check center lug alignment with customer mixing tube.",
    ownerOnly: {
      purchasePricePaise: 17500,
      internalNotes:
        "Fast-moving item. Keep at least 10 pcs before festival season.",
    },
    createdAt: "2026-08-12T05:30:00.000Z",
    updatedAt: "2026-12-20T11:15:00.000Z",
    syncStatus: "local",
  },
  "AP-1002": {
    subcategory: "Gasket",
    brand: "Prestige Compatible",
    modelNumber: "GSK-5L",
    partNumber: "PC-GSK-500",
    capacity: "5 L",
    material: "Food-grade Nitrile Rubber",
    compatibleModels: ["Prestige Popular 5L", "Prestige Deluxe Alpha 5L"],
    description:
      "Heat-resistant replacement sealing gasket ring for 5-litre outer-lid pressure cookers.",
    unit: "pcs",
    mrpPaise: 14000,
    customAttributes: {
      lidType: "Outer Lid",
      shape: "Round",
    },
    ownerOnly: {
      purchasePricePaise: 7200,
      internalNotes:
        "Verify outer diameter before packing for bulk wholesale orders.",
    },
    createdAt: "2026-09-03T06:00:00.000Z",
    updatedAt: "2026-12-22T09:40:00.000Z",
    syncStatus: "local",
  },
  "AP-1004": {
    subcategory: "Compressor",
    brand: "Embraco Compatible",
    modelNumber: "EMP-160",
    partNumber: "RF-CMP-160",
    capacity: "190 L – 260 L",
    compatibleModels: ["LG Single Door 190L", "Whirlpool IceMagic 215L"],
    description:
      "Hermetic reciprocating compressor assembly for single-door refrigerators.",
    unit: "pcs",
    mrpPaise: 360000,
    customAttributes: {
      voltage: "220V–240V",
      frequency: "50Hz",
      refrigerant: "R134a",
    },
    ownerOnly: {
      purchasePricePaise: 245000,
      internalNotes: "Test relay continuity prior to handover.",
    },
    createdAt: "2026-07-18T08:00:00.000Z",
    updatedAt: "2026-12-19T14:20:00.000Z",
    syncStatus: "local",
  },
  "AP-1005": {
    subcategory: "Pressure Regulator",
    brand: "Hawkins Compatible",
    modelNumber: "REG-STD",
    material: "Chrome-Plated Brass",
    description:
      "Standard dead-weight pressure whistle regulator (manual stock tracking).",
    ownerOnly: {
      purchasePricePaise: 6800,
    },
    createdAt: "2026-10-05T07:00:00.000Z",
    updatedAt: "2026-12-18T12:10:00.000Z",
    syncStatus: "local",
  },
  "AP-1007": {
    subcategory: "Thermostat",
    brand: "Ranco Compatible",
    modelNumber: "TH-SD-90",
    size: "90 cm capillary",
    description:
      "Mechanical capillary thermostat for single-door refrigerators.",
    unit: "pcs",
    ownerOnly: {
      purchasePricePaise: 16500,
    },
    createdAt: "2026-10-14T10:00:00.000Z",
    updatedAt: "2026-12-21T08:30:00.000Z",
    syncStatus: "local",
  },
  "AP-1010": {
    subcategory: "Pulsator",
    brand: "LG Compatible",
    modelNumber: "PLS-340",
    size: "340 mm",
    material: "Reinforced PP",
    description: "Archived semi-automatic washing machine pulsator plate.",
    unit: "pcs",
    ownerOnly: {
      purchasePricePaise: 31000,
      internalNotes:
        "Discontinued model — archived for historical sales reference.",
    },
    createdAt: "2026-06-01T09:00:00.000Z",
    updatedAt: "2026-11-30T16:45:00.000Z",
    syncStatus: "local",
  },
  "AP-1012": {
    subcategory: "Control Knob",
    brand: "Universal",
    modelNumber: "KN-06",
    material: "ABS Plastic",
    description:
      "D-shaft gas stove control knob (manual stock level tracking).",
    ownerOnly: {
      purchasePricePaise: 1800,
    },
    syncStatus: "local",
  },
  "AP-1014": {
    subcategory: "Drain Hose",
    brand: "Universal Flex",
    modelNumber: "DH-200",
    size: "2 m",
    material: "Flexible PVC",
    description:
      "Flexible corrugated drain hose demonstrating decimal selling prices.",
    customAttributes: {
      innerDiameter: "32 mm",
      foldable: "Yes",
    },
    ownerOnly: {
      purchasePricePaise: 5500,
    },
    createdAt: "2026-11-02T05:15:00.000Z",
    updatedAt: "2026-12-23T15:00:00.000Z",
    syncStatus: "local",
  },
  "AP-1015": {
    subcategory: "Bulb",
    description:
      "Unconfigured opening stock and missing selling prices example.",
    unit: "pcs",
    syncStatus: "local",
  },
};

const PREVIEW_ONLY_EDGE_PRODUCTS: readonly InventoryProduct[] = [
  {
    sku: "AP-9901",
    name: "Negative Stock Sample Valve",
    photo: 12,
    category: "Pressure Cooker",
    subcategory: "Safety Valve",
    brand: "Demo Spec",
    modelNumber: "SV-REV",
    stock: { mode: "counted", qty: -2, lowStockThreshold: 5 },
    retailPricePaise: 9000, // Deliberately below ₹100 cost -> demonstrates loss highlight
    wholesalePricePaise: 11000,
  },
  {
    sku: "AP-9902",
    name: "Missing Photo & Zero Retail Sample",
    photo: null,
    category: "Others",
    stock: { mode: "manual", level: "Out of Stock" },
    retailPricePaise: 0, // Genuine ₹0 example
    wholesalePricePaise: null, // "Not set" example
  },
];

const PREVIEW_ONLY_OVERLAY: Record<string, SampleDetailsOverlay> = {
  "AP-9901": {
    subcategory: "Safety Valve",
    brand: "Demo Spec",
    modelNumber: "SV-REV",
    partNumber: "PC-SV-REV",
    unit: "pcs",
    description:
      "Preview-only product demonstrating negative stock Review Required state and below-cost margin warning.",
    ownerOnly: {
      purchasePricePaise: 10000,
      internalNotes:
        "Review physical shelf count before making stock adjustments.",
    },
    createdAt: "2026-11-20T09:00:00.000Z",
    updatedAt: "2026-12-25T10:30:00.000Z",
    syncStatus: "pending",
  },
  "AP-9902": {
    description:
      "Preview-only product demonstrating missing photograph fallback, manual Out of Stock, genuine ₹0 retail price, and unset wholesale price.",
    ownerOnly: {
      purchasePricePaise: null,
    },
    syncStatus: "offline",
  },
};

export function buildSampleProductDetails(
  product: InventoryProduct,
  overlay?: SampleDetailsOverlay,
): ProductDetailsRecord {
  const mergedProduct: InventoryProduct = {
    ...product,
    subcategory: overlay?.subcategory ?? product.subcategory,
    brand: overlay?.brand ?? product.brand,
    modelNumber: overlay?.modelNumber ?? product.modelNumber,
    capacity: overlay?.capacity ?? product.capacity,
    size: overlay?.size ?? product.size,
    material: overlay?.material ?? product.material,
    compatibleModels: overlay?.compatibleModels ?? product.compatibleModels,
    customAttributes: overlay?.customAttributes ?? product.customAttributes,
  };

  return {
    product: mergedProduct,
    unit: overlay?.unit ?? null,
    partNumber: overlay?.partNumber ?? null,
    mrpPaise: overlay?.mrpPaise ?? null,
    description: overlay?.description ?? null,
    photos: resolveProductGalleryPhotos(mergedProduct),
    dynamicAttributes: extractProductDynamicAttributes(mergedProduct),
    ownerOnly: overlay?.ownerOnly ?? null,
    syncStatus: overlay?.syncStatus ?? "local",
    productReference: `REF-${mergedProduct.sku}`,
    createdAt: overlay?.createdAt ?? mergedProduct.createdAt ?? null,
    updatedAt: overlay?.updatedAt ?? mergedProduct.updatedAt ?? null,
    publicNotes: overlay?.publicNotes ?? null,
    isSampleData: true,
  };
}

export const sampleProductDetailsList: readonly ProductDetailsRecord[] = [
  ...sampleInventoryProducts.map((p) =>
    buildSampleProductDetails(p, SAMPLE_OVERLAY_BY_SKU[p.sku]),
  ),
  ...PREVIEW_ONLY_EDGE_PRODUCTS.map((p) =>
    buildSampleProductDetails(p, PREVIEW_ONLY_OVERLAY[p.sku]),
  ),
];

export function findSampleProductDetailsBySku(
  sku: string,
): ProductDetailsRecord | null {
  const normalized = sku.trim().toLowerCase();
  if (!normalized) return null;
  return (
    sampleProductDetailsList.find(
      (r) => r.product.sku.toLowerCase() === normalized,
    ) ?? null
  );
}
