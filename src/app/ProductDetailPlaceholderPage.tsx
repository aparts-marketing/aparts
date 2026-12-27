import { ArrowLeft } from "lucide-react";
import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card, StatusBadge } from "../design-system/components";
import { findSampleProductBySku, ProductThumbnail } from "../home";
import {
  getProductPhotos,
  ProductImageViewer,
  useProductImageViewer,
} from "../image-viewer";
import { findInventoryProductBySku } from "../inventory/inventoryData";
import { ProductStockBadge } from "../inventory/ProductStockBadge";
import { StockInformationSheet } from "../inventory/StockInformationSheet";
import { useStockInfoSheet } from "../inventory/useStockInfoSheet";
import { hasInternalHistory } from "./routes";

/**
 * Temporary product details placeholder route (/inventory/:sku).
 * Never exposes purchase prices or supplier costs and provides no stock editing.
 */
export function ProductDetailPlaceholderPage() {
  const { sku = "" } = useParams();
  const navigate = useNavigate();
  const decodedSku = decodeURIComponent(sku);
  const product =
    findInventoryProductBySku(decodedSku) ?? findSampleProductBySku(decodedSku);

  const {
    openSku: viewerSku,
    initialIndex: viewerInitialIndex,
    triggerElRef: viewerTriggerRef,
    openViewer,
    closeViewer,
  } = useProductImageViewer();

  const {
    openSku: stockSheetSku,
    openStockInfo,
    closeStockInfo,
  } = useStockInfoSheet();

  const viewerPhotos = useMemo(
    () => (product ? getProductPhotos(product) : []),
    [product],
  );

  function handleBack() {
    if (hasInternalHistory()) {
      navigate(-1);
      return;
    }
    navigate("/inventory", { replace: true });
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="ds-focus-ring -ml-2 inline-flex min-h-touch items-center gap-1.5 rounded-md px-2 text-[14px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft/60 active:bg-brand-primary-soft"
        >
          <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      <Card
        padding="lg"
        className="flex flex-col items-center gap-3 text-center"
      >
        {product ? (
          <button
            type="button"
            data-testid="product-detail-image"
            aria-label={`Preview photo of ${product.name}`}
            onClick={(e) => openViewer(product.sku, 0, e.currentTarget)}
            className="ds-focus-ring inline-flex rounded-lg transition-transform duration-100 active:scale-[0.98] motion-reduce:transition-none"
          >
            <ProductThumbnail
              photo={product.photo}
              alt={product.name}
              size={64}
            />
          </button>
        ) : (
          <ProductThumbnail photo={null} alt={decodedSku} size={64} />
        )}

        <div className="flex flex-col items-center gap-1">
          <h1
            data-testid="product-detail-title"
            className="text-[20px] font-bold leading-7 tracking-[-0.02em] text-fg-primary sm:text-[22px]"
          >
            {product?.name ?? "Product Details"}
          </h1>
          <span className="ds-numeric text-[13px] font-medium text-fg-muted">
            SKU: {product?.sku ?? decodedSku}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {product && (
            <ProductStockBadge
              product={product}
              onClick={(_p, el) => openStockInfo(product.sku, el)}
            />
          )}
          <StatusBadge variant="info" dot>
            Coming soon
          </StatusBadge>
        </div>

        <p className="max-w-sm text-[14px] leading-5 text-fg-secondary">
          Full product details and stock management will be implemented in an
          upcoming phase.
        </p>
      </Card>

      {product && (
        <>
          <ProductImageViewer
            open={Boolean(viewerSku)}
            productName={product.name}
            sku={product.sku}
            photos={viewerPhotos}
            initialIndex={viewerInitialIndex}
            onClose={closeViewer}
            returnFocusTo={viewerTriggerRef.current}
          />
          <StockInformationSheet
            product={stockSheetSku ? product : null}
            onClose={closeStockInfo}
          />
        </>
      )}
    </div>
  );
}
