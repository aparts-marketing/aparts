import type { ProductPhotoItem } from "./photoViewer.ts";

/**
 * Isolated fictional preview photo sets for Phase 05.4 testing.
 * Every multi-image gallery uses honest views/crops of the SAME spare part
 * from the bundled /parts.png sprite sheet — never unrelated products.
 *
 * Coverage:
 * - AP-1001: 5 photos (mixed square/landscape/portrait views of the same burner)
 * - AP-1002: 3 photos (mixed square/landscape/portrait views of the same gasket)
 * - AP-1004: 1 square photo
 * - AP-1016: 1 portrait photo
 * - AP-1014: 1 landscape photo
 * - AP-1007: 2 photos (valid photo + failing photo to test multi-photo error recovery)
 * - AP-1015: 1 failing photo (to test standalone error state & Retry)
 */
const SAMPLE_GALLERIES_BY_SKU: Record<string, readonly ProductPhotoItem[]> = {
  "AP-1001": [
    {
      id: "ap-1001-1",
      src: "/sample-photos/ap-1001-1-full.jpg",
      thumbnailSrc: 0,
      alt: "Brass Gas Stove Burner – Large, full view",
      label: "Full view",
    },
    {
      id: "ap-1001-2",
      src: "/sample-photos/ap-1001-2-holes.jpg",
      thumbnailSrc: "/sample-photos/ap-1001-2-holes.jpg",
      alt: "Brass Gas Stove Burner – Large, flame hole close-up",
      label: "Flame holes",
    },
    {
      id: "ap-1001-3",
      src: "/sample-photos/ap-1001-3-base.jpg",
      thumbnailSrc: "/sample-photos/ap-1001-3-base.jpg",
      alt: "Brass Gas Stove Burner – Large, base collar detail",
      label: "Base collar",
    },
    {
      id: "ap-1001-4",
      src: "/sample-photos/ap-1001-4-ring.jpg",
      thumbnailSrc: "/sample-photos/ap-1001-4-ring.jpg",
      alt: "Brass Gas Stove Burner – Large, top lug ring detail",
      label: "Top ring",
    },
    {
      id: "ap-1001-5",
      src: "/sample-photos/ap-1001-5-center.jpg",
      thumbnailSrc: "/sample-photos/ap-1001-5-center.jpg",
      alt: "Brass Gas Stove Burner – Large, center bore detail",
      label: "Center bore",
    },
  ],
  "AP-1002": [
    {
      id: "ap-1002-1",
      src: "/sample-photos/ap-1002-1-full.jpg",
      thumbnailSrc: 1,
      alt: "Pressure Cooker Gasket 5L, full ring view",
      label: "Full ring",
    },
    {
      id: "ap-1002-2",
      src: "/sample-photos/ap-1002-2-profile.jpg",
      thumbnailSrc: "/sample-photos/ap-1002-2-profile.jpg",
      alt: "Pressure Cooker Gasket 5L, profile close-up",
      label: "Profile",
    },
    {
      id: "ap-1002-3",
      src: "/sample-photos/ap-1002-3-edge.jpg",
      thumbnailSrc: "/sample-photos/ap-1002-3-edge.jpg",
      alt: "Pressure Cooker Gasket 5L, outer rim edge detail",
      label: "Rim edge",
    },
  ],
  "AP-1004": [
    {
      id: "ap-1004-1",
      src: "/sample-photos/ap-1004-square.jpg",
      thumbnailSrc: 3,
      alt: "Refrigerator Compressor, square view",
      label: "Square",
    },
  ],
  "AP-1016": [
    {
      id: "ap-1016-1",
      src: "/sample-photos/ap-1016-portrait.jpg",
      thumbnailSrc: 15,
      alt: "Gas Lighter, portrait view",
      label: "Portrait",
    },
  ],
  "AP-1014": [
    {
      id: "ap-1014-1",
      src: "/sample-photos/ap-1014-landscape.jpg",
      thumbnailSrc: 13,
      alt: "Washing Machine Drain Hose, landscape view",
      label: "Landscape",
    },
  ],
  "AP-1007": [
    {
      id: "ap-1007-1",
      src: "/sample-photos/ap-1007-1-full.jpg",
      thumbnailSrc: 6,
      alt: "Refrigerator Thermostat – Single Door Capillary Type, full view",
      label: "Full view",
    },
    {
      id: "ap-1007-2",
      src: "/sample-photos/missing-thermostat-side.jpg",
      thumbnailSrc: "/sample-photos/missing-thermostat-side.jpg",
      alt: "Refrigerator Thermostat – Single Door Capillary Type, side view",
      label: "Side view",
    },
  ],
  "AP-1015": [
    {
      id: "ap-1015-1",
      src: "/sample-photos/missing-bulb-preview.jpg",
      thumbnailSrc: 14,
      alt: "Fridge Bulb – 15W, preview photo",
      label: "Full view",
    },
  ],
};

export interface ProductPhotoSource {
  sku: string;
  name: string;
  photo: number | string | null;
  galleryPhotos?: readonly ProductPhotoItem[];
}

/**
 * Resolves preview photos for a product without mutating or duplicating
 * underlying saved inventory records.
 * Prefers real persisted Blob-backed `galleryPhotos` when present.
 */
export function getProductPhotos(
  product: ProductPhotoSource,
): ProductPhotoItem[] {
  if (product.galleryPhotos && product.galleryPhotos.length > 0) {
    return product.galleryPhotos.map((item) => ({ ...item }));
  }

  const sample = SAMPLE_GALLERIES_BY_SKU[product.sku.toUpperCase()];
  if (sample) {
    return sample.map((item) => ({ ...item }));
  }

  if (product.photo === null) {
    return [
      {
        id: `${product.sku}-unavailable`,
        src: "",
        alt: product.name,
      },
    ];
  }

  return [
    {
      id: `${product.sku}-1`,
      src: product.photo,
      thumbnailSrc: product.photo,
      alt: product.name,
    },
  ];
}
