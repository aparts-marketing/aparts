import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Card, StatusBadge } from "../design-system/components";
import {
  evaluateProductStock,
  findSampleProductBySku,
  ProductThumbnail,
  StockStatusBadge,
} from "../home";
import { hasInternalHistory } from "./routes";

/**
 * Temporary product details placeholder route (/inventory/:sku).
 * Never exposes purchase prices or supplier costs and provides no stock editing.
 */
export function ProductDetailPlaceholderPage() {
  const { sku = "" } = useParams();
  const navigate = useNavigate();
  const decodedSku = decodeURIComponent(sku);
  const product = findSampleProductBySku(decodedSku);
  const evaluation = product ? evaluateProductStock(product) : null;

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
        <ProductThumbnail
          photo={product?.photo ?? null}
          alt={product?.name ?? decodedSku}
          className="h-16 w-16"
        />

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
          {evaluation && (
            <StockStatusBadge
              severity={evaluation.severity}
              label={evaluation.label}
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
    </div>
  );
}
