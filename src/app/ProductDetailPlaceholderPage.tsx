import { setLocalArchive } from "../data/localProductChanges";
import { useAuth } from "../auth/AuthContext";
import { ArrowLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { resolveProductFieldDisplayValues } from "../categories/customFieldRules";
import {
  ProductRepositoryError,
  useCustomFieldCatalog,
  useProductCatalog,
} from "../data";
import { Button, Card, StatusBadge } from "../design-system/components";
import { findSampleProductBySku, ProductThumbnail } from "../home";
import {
  getProductPhotos,
  ProductImageViewer,
  useProductImageViewer,
} from "../image-viewer";
import { ProductStockBadge } from "../inventory/ProductStockBadge";
import { StockInformationSheet } from "../inventory/StockInformationSheet";
import { useStockInfoSheet } from "../inventory/useStockInfoSheet";
import { OpeningStockSheet } from "../products/OpeningStockSheet";
import { isStockAlreadyConfigured } from "../products/stockTrackingLogic";
import { hasInternalHistory } from "./routes";

/**
 * Product details route (/inventory/:sku).
 * Never exposes purchase prices or supplier costs.
 * Allows configuring Opening Stock later for persisted products still "Stock not set".
 */
export function ProductDetailPlaceholderPage() {
  const { sku = "" } = useParams();
  const navigate = useNavigate();
  const decodedSku = decodeURIComponent(sku);
  const role = useAuth().session!.user.role;
  const { findProductBySku, recordOpeningStock, refreshCatalog } =
    useProductCatalog();
  const { customFields } = useCustomFieldCatalog();

  const catalogProduct = findProductBySku(decodedSku);
  const product = catalogProduct ?? findSampleProductBySku(decodedSku);

  const resolvedSpecs = useMemo(
    () =>
      catalogProduct
        ? resolveProductFieldDisplayValues(catalogProduct, customFields)
        : [],
    [catalogProduct, customFields],
  );

  const [restoreError, setRestoreError] = useState("");
  const [openingOpen, setOpeningOpen] = useState(false);
  const [openingSaving, setOpeningSaving] = useState(false);
  const [openingError, setOpeningError] = useState<string | null>(null);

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

  const canSetOpeningStock = Boolean(
    catalogProduct?.isPersistedLocal &&
    !catalogProduct.archived &&
    catalogProduct.id &&
    !isStockAlreadyConfigured(catalogProduct.stock),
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
              size={80}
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
          {catalogProduct && (
            <span className="text-[12px] text-fg-secondary">
              {[
                catalogProduct.category,
                catalogProduct.subcategory,
                catalogProduct.brand,
                catalogProduct.modelNumber,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {product && (
            <ProductStockBadge
              product={product}
              onClick={(_p, el) => openStockInfo(product.sku, el)}
            />
          )}
          {!catalogProduct?.isPersistedLocal && (
            <StatusBadge variant="info" dot>
              Product unavailable
            </StatusBadge>
          )}
        </div>

        {catalogProduct?.archived && role === "owner" && (
          <Button
            onClick={async () => {
              try {
                await setLocalArchive(catalogProduct, false);
                await refreshCatalog();
              } catch {
                setRestoreError("Could not restore this product.");
              }
            }}
          >
            Restore Product
          </Button>
        )}
        {restoreError && <p role="alert">{restoreError}</p>}
        {canSetOpeningStock && catalogProduct && (
          <Button
            type="button"
            variant="primary"
            data-testid="detail-set-opening-stock"
            onClick={() => {
              setOpeningError(null);
              setOpeningOpen(true);
            }}
            className="mt-1 min-h-touch"
          >
            Set Opening Stock
          </Button>
        )}

        {catalogProduct?.isPersistedLocal && (
          <div
            data-testid="product-detail-specs"
            className="mt-2 flex w-full max-w-md flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface-subtle p-3 text-left text-[12px] text-fg-secondary"
          >
            {resolvedSpecs.length > 0 ? (
              resolvedSpecs.map((spec) => (
                <p key={spec.fieldId}>
                  <strong className="text-fg-primary">{spec.label}:</strong>{" "}
                  {spec.displayValue}
                </p>
              ))
            ) : (
              <>
                {catalogProduct.capacity && (
                  <p>
                    <strong className="text-fg-primary">Capacity:</strong>{" "}
                    {catalogProduct.capacity}
                  </p>
                )}
                {catalogProduct.size && (
                  <p>
                    <strong className="text-fg-primary">Size:</strong>{" "}
                    {catalogProduct.size}
                  </p>
                )}
                {catalogProduct.material && (
                  <p>
                    <strong className="text-fg-primary">Material:</strong>{" "}
                    {catalogProduct.material}
                  </p>
                )}
              </>
            )}
            {catalogProduct.compatibleModels &&
              (typeof catalogProduct.compatibleModels === "string"
                ? catalogProduct.compatibleModels.trim().length > 0
                : catalogProduct.compatibleModels.length > 0) && (
                <p>
                  <strong className="text-fg-primary">Compatible:</strong>{" "}
                  {typeof catalogProduct.compatibleModels === "string"
                    ? catalogProduct.compatibleModels
                    : catalogProduct.compatibleModels.join(", ")}
                </p>
              )}
            <p className="text-fg-muted">Saved on this device.</p>
          </div>
        )}

        {!catalogProduct?.isPersistedLocal && (
          <p className="max-w-sm text-[14px] leading-5 text-fg-secondary">
            This SKU is unavailable in the current catalog.
          </p>
        )}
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
            revokeBlobUrlsOnUnmount={false}
          />
          <StockInformationSheet
            product={stockSheetSku ? product : null}
            onClose={closeStockInfo}
          />
        </>
      )}

      {catalogProduct && (
        <OpeningStockSheet
          open={openingOpen}
          product={catalogProduct}
          saving={openingSaving}
          errorMessage={openingError}
          onCancel={() => setOpeningOpen(false)}
          onSave={async (payload) => {
            if (!catalogProduct.id) return;
            setOpeningSaving(true);
            setOpeningError(null);
            try {
              await recordOpeningStock({
                operationId: payload.operationId,
                productId: catalogProduct.id,
                countedQty: payload.countedQty,
                manualLevel: payload.manualLevel,
                openingDate: payload.openingDate,
              });
              setOpeningOpen(false);
            } catch (err) {
              setOpeningError(
                err instanceof ProductRepositoryError
                  ? err.userMessage
                  : "Unable to save opening stock. Please try again.",
              );
            } finally {
              setOpeningSaving(false);
            }
          }}
        />
      )}
    </div>
  );
}
