import { AlertCircle, ArrowLeft, PackageX, RefreshCw } from "lucide-react";
import { Button } from "../../design-system";

export function ProductDetailsLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading product details"
      data-testid="pd-loading-state"
      className="mx-auto flex w-full max-w-5xl animate-pulse flex-col gap-4"
    >
      <div className="h-16 rounded-xl border border-edge-subtle bg-surface p-3" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-72 rounded-xl border border-edge-subtle bg-surface lg:col-span-5" />
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="h-40 rounded-xl border border-edge-subtle bg-surface" />
          <div className="h-44 rounded-xl border border-edge-subtle bg-surface" />
        </div>
      </div>
    </div>
  );
}

export function ProductDetailsNotFoundState({
  requestedSku,
  onBack,
}: {
  requestedSku?: string;
  onBack: () => void;
}) {
  return (
    <div
      data-testid="pd-not-found-state"
      className="mx-auto flex w-full max-w-lg flex-col items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-6 py-12 text-center shadow-xs"
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-neutral-soft text-neutral-text">
        <PackageX size={24} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h1 className="text-[19px] font-bold text-fg-primary">
        Product Not Found
      </h1>
      <p className="text-[13px] leading-5 text-fg-secondary">
        {requestedSku
          ? `We could not find a product matching SKU "${requestedSku}".`
          : "The requested product could not be found in inventory."}
      </p>
      <Button
        variant="primary"
        leadingIcon={<ArrowLeft aria-hidden="true" />}
        onClick={onBack}
        className="mt-1"
      >
        Back to Inventory
      </Button>
    </div>
  );
}

export function ProductDetailsErrorState({
  message,
  onRetry,
  onBack,
}: {
  message: string;
  onRetry?: () => void;
  onBack: () => void;
}) {
  return (
    <div
      role="alert"
      data-testid="pd-error-state"
      className="mx-auto flex w-full max-w-lg flex-col items-center gap-3 rounded-xl border border-error-border bg-error-soft/50 px-6 py-10 text-center"
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface text-error-text">
        <AlertCircle size={24} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h1 className="text-[18px] font-bold text-error-text">
        Unable to Load Product
      </h1>
      <p className="text-[13px] leading-5 text-fg-secondary">{message}</p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <Button
          variant="outline"
          leadingIcon={<ArrowLeft aria-hidden="true" />}
          onClick={onBack}
        >
          Back
        </Button>
        {onRetry && (
          <Button
            variant="primary"
            leadingIcon={<RefreshCw aria-hidden="true" />}
            onClick={onRetry}
          >
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
