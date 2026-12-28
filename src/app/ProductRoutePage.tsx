import { addFromInventory } from "../billing/addFromInventory";
import { useAuth } from "../auth/AuthContext";
import { useState } from "react";
import { LocalProductEditor } from "./LocalProductEditor";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useProductCatalog } from "../data";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { readPriceDisplayMode } from "../inventory/priceVisibility";
import { ProductStockBadge } from "../inventory/ProductStockBadge";
import { StockInformationSheet } from "../inventory/StockInformationSheet";
import { useStockInfoSheet } from "../inventory/useStockInfoSheet";
import { demoCatalog, demoCatalogChange } from "../product-details/catalogDemo";
import { EditProductScreen } from "../product-details/EditProductScreen";
import { ProductDetailsScreen } from "../product-details/ProductDetailsScreen";
import { ProductDetailPlaceholderPage } from "./ProductDetailPlaceholderPage";
import { hasInternalHistory } from "./routes";

export default function ProductRoutePage() {
  const { sku = "" } = useParams();
  return <ProductRoute key={sku} sku={sku} />;
}
function ProductRoute({ sku }: { sku: string }) {
  const { products, findProductBySku, isLoading } = useProductCatalog();
  const product = findProductBySku(sku);
  const [hidden] = useFinancialPrivacy();
  const mode = useLocation().state?.editMode;
  const [editing, edit] = useState(mode === "price" || mode === "edit");
  const [message, notify] = useState("");
  const navigate = useNavigate();
  const { openSku, openStockInfo, closeStockInfo } = useStockInfoSheet();
  const record = demoCatalog.getProductBySku(sku);
  const role = useAuth().session!.user.role;
  function changed(text: string) {
    window.dispatchEvent(new Event(demoCatalogChange));
    notify(text);
  }
  if (isLoading) return <p role="status">Loading product…</p>;
  // Never route a Dexie item through the demo mutation repository.
  if (product?.isPersistedLocal && editing && !product.archived)
    return (
      <LocalProductEditor
        product={product}
        role={role}
        pricing={mode === "price"}
        onDone={() => {
          edit(false);
          navigate("/inventory/" + encodeURIComponent(sku), { replace: true });
        }}
      />
    );
  if (product?.isPersistedLocal || !record || !product)
    return <ProductDetailPlaceholderPage />;
  const current = { ...record, product };
  if (editing && !product.archived)
    return (
      <div className="max-lg:[--edit-bottom:calc(69px+env(safe-area-inset-bottom))]">
        <EditProductScreen
          focusPricing={mode === "price"}
          record={current}
          role={role}
          allCatalogProducts={products}
          onCancel={() => {
            edit(false);
            if (mode) navigate(-1);
          }}
          onSave={(values) => {
            const result = demoCatalog.saveProductEdit({ sku, values, role });
            edit(false);
            if (mode)
              navigate("/inventory/" + encodeURIComponent(sku), {
                replace: true,
              });
            changed(
              result.sessionOnlyPhotosCount
                ? "Product updated. New photos last for this session only."
                : "Product updated successfully",
            );
          }}
        />
      </div>
    );
  return (
    <>
      <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-fg-secondary">
        <span className="flex flex-wrap items-center gap-2">
          <span>Sample product · This browser only</span>
          {!product.archived && (
            <button
              type="button"
              data-testid="pd-open-stock-movements"
              onClick={() => {
                const params = new URLSearchParams({
                  sku,
                  action: "view_movements",
                });
                navigate(`/stock-movements?${params.toString()}`);
              }}
              className="ds-focus-ring inline-flex min-h-touch items-center rounded-md px-1.5 font-semibold text-fg-brand hover:underline"
            >
              Stock movements
            </button>
          )}
        </span>
        <ProductStockBadge
          product={product}
          onClick={(_, el) => openStockInfo(sku, el)}
        />
      </div>
      {message && <p role="status">{message}</p>}
      <ProductDetailsScreen
        record={current}
        role={role}
        priceDisplayMode={readPriceDisplayMode()}
        hideFinancialAmounts={hidden}
        historyEntries={demoCatalog.getHistoryForSku(sku)}
        onBack={() =>
          hasInternalHistory()
            ? navigate(-1)
            : navigate("/inventory", { replace: true })
        }
        actions={{
          onEditProduct: () => edit(true),
          onAddToBill: (p) => {
            if (role !== "owner") return;
            const error = addFromInventory(p);
            if (error) notify(error);
            else navigate("/billing");
          },
          onNewPurchase: (p) =>
            navigate("/purchases/new?" + new URLSearchParams({ sku: p.sku })),
          onAdjustStock: (p) => {
            const params = new URLSearchParams({
              sku: p.sku,
              action: "new_adjustment",
            });
            navigate(`/stock-adjustments?${params.toString()}`);
          },
          onMarkDamaged: (p) => {
            const params = new URLSearchParams({
              sku: p.sku,
              action: "record_damage",
            });
            navigate(`/damaged-stock?${params.toString()}`);
          },
          onViewStockHistory: (p) => {
            const params = new URLSearchParams({
              sku: p.sku,
              action: "view_movements",
            });
            navigate(`/stock-movements?${params.toString()}`);
          },
          onConfirmArchive: (_, reason) => {
            demoCatalog.archiveProduct({ sku, role, reason });
            changed("Product archived.");
          },
          onConfirmRestore: (_, reason) => {
            demoCatalog.restoreProduct({ sku, role, reason });
            changed("Product restored.");
          },
        }}
      />
      <StockInformationSheet
        product={openSku ? product : null}
        onClose={closeStockInfo}
      />
    </>
  );
}
