import { useCallback, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getProductPhotos,
  ProductImageViewer,
  useProductImageViewer,
} from "../image-viewer";
import { GlobalSearchOverlay } from "./GlobalSearchOverlay";
import {
  sampleInventoryProducts,
  type InventoryProduct,
} from "./inventoryData";
import { ProductQuickPreview } from "./ProductQuickPreview";

interface GlobalPreviewHistoryState {
  apartsPreviewSku?: string;
  apartsPreviewSession?: string;
  [key: string]: unknown;
}

export interface GlobalProductSearchProps {
  open: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  onCloseSearch: () => void;
  products?: readonly InventoryProduct[];
}

/**
 * Complete history-layered Global Product Search orchestrator (Phase 06.4).
 *
 * Keeps the underlying route (Home, Billing, Sales, forms, drafts) mounted and
 * untouched while supporting single-layer Back navigation:
 *   Photo Viewer -> Product Quick Preview -> Global Search -> Original Page
 */
export function GlobalProductSearch({
  open,
  query,
  onQueryChange,
  onCloseSearch,
  products = sampleInventoryProducts,
}: GlobalProductSearchProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );
  const previewTriggerRef = useRef<HTMLElement | null>(null);

  const historyState = (location.state ??
    null) as GlobalPreviewHistoryState | null;
  const previewSku =
    open && historyState?.apartsPreviewSession === sessionIdRef.current
      ? (historyState.apartsPreviewSku ?? null)
      : null;

  const {
    openSku: viewerSku,
    initialIndex: viewerInitialIndex,
    triggerElRef: viewerTriggerRef,
    openViewer,
    closeViewer,
  } = useProductImageViewer();

  const productBySku = useMemo(() => {
    const map = new Map<string, InventoryProduct>();
    for (let i = 0; i < products.length; i++) {
      const p = products[i]!;
      map.set(p.sku.toLowerCase(), p);
    }
    return map;
  }, [products]);

  const previewProduct = previewSku
    ? (productBySku.get(previewSku.toLowerCase()) ?? null)
    : null;
  const viewerProduct = viewerSku
    ? (productBySku.get(viewerSku.toLowerCase()) ?? null)
    : null;
  const viewerPhotos = useMemo(
    () => (viewerProduct ? getProductPhotos(viewerProduct) : []),
    [viewerProduct],
  );

  const handleSelectProduct = useCallback(
    (product: InventoryProduct, triggerEl?: HTMLElement | null) => {
      previewTriggerRef.current = triggerEl ?? null;
      const nextState: GlobalPreviewHistoryState = {
        ...((location.state as Record<string, unknown> | null) ?? {}),
        apartsPreviewSku: product.sku,
        apartsPreviewSession: sessionIdRef.current,
      };
      navigate(
        {
          pathname: location.pathname,
          search: location.search,
          hash: location.hash,
        },
        { state: nextState },
      );
    },
    [
      location.hash,
      location.pathname,
      location.search,
      location.state,
      navigate,
    ],
  );

  const handleClosePreview = useCallback(() => {
    if (!previewSku) return;
    navigate(-1);
    requestAnimationFrame(() =>
      previewTriggerRef.current?.focus({ preventScroll: true }),
    );
  }, [navigate, previewSku]);

  const handleOpenImagePreview = useCallback(
    (product: InventoryProduct, triggerEl?: HTMLElement | null) => {
      openViewer(product.sku, 0, triggerEl);
    },
    [openViewer],
  );

  const handleViewDetails = useCallback(
    (product: InventoryProduct) => {
      navigate(`/inventory/${encodeURIComponent(product.sku)}`);
    },
    [navigate],
  );

  const handleViewAllResults = useCallback(
    (submittedQuery: string) => {
      const encoded = encodeURIComponent(submittedQuery);
      navigate(`/inventory?q=${encoded}`);
    },
    [navigate],
  );

  return (
    <>
      <GlobalSearchOverlay
        open={open}
        query={query}
        onQueryChange={onQueryChange}
        onSelectProduct={handleSelectProduct}
        onViewAllResults={handleViewAllResults}
        onClose={onCloseSearch}
        suspendDismiss={Boolean(previewProduct) || Boolean(viewerProduct)}
        products={products}
      />

      <ProductQuickPreview
        open={Boolean(previewProduct)}
        product={previewProduct}
        onOpenImagePreview={handleOpenImagePreview}
        onViewDetails={handleViewDetails}
        onClose={handleClosePreview}
      />

      <ProductImageViewer
        open={Boolean(viewerProduct)}
        productName={viewerProduct?.name ?? ""}
        sku={viewerProduct?.sku ?? ""}
        photos={viewerPhotos}
        initialIndex={viewerInitialIndex}
        onClose={closeViewer}
        returnFocusTo={viewerTriggerRef.current}
      />
    </>
  );
}
