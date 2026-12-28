import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import {
  formatTrackedStockShort,
  getTodayDateInputValue,
  parseNonNegativeInt,
} from "./stockRules";
import { compressDamagePhotoFile, createOperationId } from "./storage";
import {
  DAMAGE_REASONS,
  type DamagePhotoItem,
  type RecordDamageInput,
  type StockManagedProduct,
  type StockPermissionRole,
} from "./types";

export interface DamagedStockModalProps {
  open: boolean;
  products: readonly StockManagedProduct[];
  initialSku?: string | null;
  role: StockPermissionRole;
  actorName: string;
  onClose: () => void;
  onSubmit: (input: RecordDamageInput) => { ok: boolean; error?: string };
}

export function DamagedStockModal({
  open,
  products,
  initialSku,
  role,
  actorName,
  onClose,
  onSubmit,
}: DamagedStockModalProps) {
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [query, setQuery] = useState("");
  const [selectedSku, setSelectedSku] = useState("");
  const [qtyInput, setQtyInput] = useState("");
  const [damageDate, setDamageDate] = useState(getTodayDateInputValue());
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<DamagePhotoItem[]>([]);
  const [confirmNegative, setConfirmNegative] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef<string>(createOperationId("dmg"));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep("edit");
    setQuery("");
    const preset = initialSku
      ? products.find((p) => p.sku.toLowerCase() === initialSku.toLowerCase())
      : undefined;
    setSelectedSku(preset?.sku ?? "");
    setQtyInput("");
    setDamageDate(getTodayDateInputValue());
    setReason("");
    setNotes("");
    setPhotos([]);
    setConfirmNegative(false);
    setProcessingPhoto(false);
    setError(null);
    setSubmitting(false);
    opIdRef.current = createOperationId("dmg");
  }, [initialSku, open, products]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, open]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.sku === selectedSku) ?? null,
    [products, selectedSku],
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => !p.archived)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [products, query]);

  const parsedQty = parseNonNegativeInt(qtyInput);
  const willGoNegative =
    selectedProduct?.stock.mode === "counted" &&
    selectedProduct.stock.qty !== null &&
    parsedQty !== null &&
    parsedQty > 0 &&
    selectedProduct.stock.qty - parsedQty < 0;

  const handlePhotoChange = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setProcessingPhoto(true);
    setError(null);
    const added: DamagePhotoItem[] = [];
    for (const file of Array.from(fileList).slice(0, 3 - photos.length)) {
      const res = await compressDamagePhotoFile(file);
      if (res.ok) added.push(res.item);
      else setError(res.error);
    }
    if (added.length > 0) setPhotos((prev) => [...prev, ...added]);
    setProcessingPhoto(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleReview = () => {
    if (!selectedProduct) {
      setError("Select a product first.");
      return;
    }
    if (!parsedQty || parsedQty <= 0) {
      setError("Enter a whole damaged quantity greater than zero.");
      return;
    }
    if (!damageDate) {
      setError("Select damage date.");
      return;
    }
    if (!reason.trim()) {
      setError("Select a damage reason.");
      return;
    }
    if (willGoNegative && !confirmNegative) {
      setError("Confirm negative sellable stock before continuing.");
      return;
    }
    setError(null);
    setStep("review");
  };

  const handleConfirm = () => {
    if (submitting || !selectedProduct || !parsedQty) return;
    setSubmitting(true);
    const res = onSubmit({
      operationId: opIdRef.current,
      sku: selectedProduct.sku,
      quantity: parsedQty,
      damageDate,
      reason,
      notes,
      photos,
      confirmNegative,
      actor: actorName,
      actorRole: role,
    });
    if (!res.ok) {
      setError(res.error ?? "Unable to record damaged stock.");
      setSubmitting(false);
      setStep("edit");
      return;
    }
    setSubmitting(false);
    onClose();
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Record Damaged Stock"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] [@media(max-height:480px)]:max-h-dvh w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[56px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {step === "review" && (
              <button
                type="button"
                aria-label="Back to edit"
                onClick={() => setStep("edit")}
                className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-secondary hover:bg-bg-subtle"
              >
                <ArrowLeft size={19} aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-bold text-fg-primary">
                {step === "edit" ? "Record Damaged Stock" : "Review Damage"}
              </h2>
              <p className="text-[12px] text-fg-muted">
                Quarantined separately from sellable stock
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-py-3 px-4 py-4">
          {error && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium text-error-text"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === "edit" ? (
            <div className="flex flex-col gap-4">
              {!selectedProduct ? (
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-fg-primary">
                    Select Product <span className="text-error-solid">*</span>
                  </label>
                  <div className="relative">
                    <Search
                      size={16}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted"
                    />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search by product name or SKU"
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface py-2 pr-3 pl-9 text-[15px] text-fg-primary placeholder:text-fg-muted"
                    />
                  </div>
                  <ul className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle">
                    {filteredProducts.map((p) => (
                      <li key={p.sku}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSku(p.sku);
                            setError(null);
                          }}
                          className="ds-focus-ring flex min-h-[60px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-subtle"
                        >
                          <ProductThumbnail photo={p.photo} size={48} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14px] font-semibold text-fg-primary">
                              {p.name}
                            </p>
                            <p className="ds-numeric text-[12px] text-fg-muted">
                              {p.sku} · Available:{" "}
                              {formatTrackedStockShort(p.stock, p.unit)}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3 rounded-lg border border-edge-subtle bg-surface-subtle/60 p-3">
                    <ProductThumbnail photo={selectedProduct.photo} size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-fg-primary">
                        {selectedProduct.name}
                      </p>
                      <p className="ds-numeric text-[12px] text-fg-muted">
                        {selectedProduct.sku} · Sellable:{" "}
                        <strong className="text-fg-primary">
                          {formatTrackedStockShort(
                            selectedProduct.stock,
                            selectedProduct.unit,
                          )}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSku("")}
                      className="ds-focus-ring min-h-touch rounded-md px-2.5 text-[13px] font-semibold text-fg-brand hover:bg-brand-primary-soft"
                    >
                      Change
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="dmg-qty-input"
                        className="text-[13px] font-semibold text-fg-primary"
                      >
                        Damaged Qty <span className="text-error-solid">*</span>
                      </label>
                      <input
                        id="dmg-qty-input"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={qtyInput}
                        placeholder="e.g. 2"
                        onChange={(e) => {
                          setQtyInput(e.target.value);
                          setConfirmNegative(false);
                          setError(null);
                        }}
                        className="ds-focus-ring ds-numeric min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[16px] text-fg-primary"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="dmg-date-input"
                        className="text-[13px] font-semibold text-fg-primary"
                      >
                        Date <span className="text-error-solid">*</span>
                      </label>
                      <input
                        id="dmg-date-input"
                        type="date"
                        value={damageDate}
                        onChange={(e) => setDamageDate(e.target.value)}
                        className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-2.5 text-[14px] text-fg-primary"
                      />
                    </div>
                  </div>

                  {willGoNegative && (
                    <label className="flex min-h-touch cursor-pointer items-start gap-2.5 rounded-lg border border-error-border bg-error-soft p-3 text-[13px] text-error-text">
                      <input
                        type="checkbox"
                        checked={confirmNegative}
                        onChange={(e) => setConfirmNegative(e.target.checked)}
                        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--ds-error-solid)]"
                      />
                      <span>
                        Damaged quantity exceeds sellable stock. Confirm to
                        preserve negative balance for review.
                      </span>
                    </label>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="dmg-reason-select"
                      className="text-[13px] font-semibold text-fg-primary"
                    >
                      Damage Reason <span className="text-error-solid">*</span>
                    </label>
                    <select
                      id="dmg-reason-select"
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value);
                        setError(null);
                      }}
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[15px] text-fg-primary"
                    >
                      <option value="">Select reason</option>
                      {DAMAGE_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="dmg-notes-input"
                      className="text-[13px] font-semibold text-fg-primary"
                    >
                      Notes{" "}
                      <span className="font-normal text-fg-muted">
                        (Optional)
                      </span>
                    </label>
                    <textarea
                      id="dmg-notes-input"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Describe condition or packaging damage"
                      className="ds-focus-ring w-full resize-y rounded-md border border-edge-default bg-surface px-3 py-2 text-[15px] text-fg-primary placeholder:text-fg-muted"
                    />
                  </div>

                  {/* Optional compressed photos */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-fg-primary">
                        Damage Photos{" "}
                        <span className="font-normal text-fg-muted">
                          (Optional, up to 3)
                        </span>
                      </span>
                      {photos.length < 3 && (
                        <button
                          type="button"
                          disabled={processingPhoto}
                          onClick={() => fileInputRef.current?.click()}
                          className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md border border-edge-default bg-surface px-3 text-[13px] font-semibold text-fg-primary hover:bg-surface-subtle"
                        >
                          <Camera size={16} />
                          <span>
                            {processingPhoto ? "Compressing..." : "Add Photo"}
                          </span>
                        </button>
                      )}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => void handlePhotoChange(e.target.files)}
                      />
                    </div>
                    {photos.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {photos.map((photo) => (
                          <div
                            key={photo.id}
                            className="relative h-20 w-20 overflow-hidden rounded-lg border border-edge-subtle"
                          >
                            <img
                              src={photo.dataUrl}
                              alt="Damage evidence"
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              aria-label="Remove photo"
                              onClick={() =>
                                setPhotos((prev) =>
                                  prev.filter((p) => p.id !== photo.id),
                                )
                              }
                              className="absolute top-1 right-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            selectedProduct && (
              <div className="flex flex-col gap-3 rounded-lg border border-edge-subtle bg-surface-subtle/50 p-4">
                <div className="flex items-center gap-3">
                  <ProductThumbnail photo={selectedProduct.photo} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-fg-primary">
                      {selectedProduct.name}
                    </p>
                    <p className="ds-numeric text-[12px] text-fg-muted">
                      {selectedProduct.sku} · Date: {damageDate}
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-3 border-t border-edge-subtle pt-3 text-[13px]">
                  <div>
                    <dt className="text-fg-muted">Quarantined Qty</dt>
                    <dd className="ds-numeric font-bold text-warning-text">
                      {parsedQty} {selectedProduct.unit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-fg-muted">Reason</dt>
                    <dd className="font-semibold text-fg-primary">{reason}</dd>
                  </div>
                  {selectedProduct.stock.mode === "counted" &&
                    selectedProduct.stock.qty !== null &&
                    parsedQty !== null && (
                      <div className="col-span-2">
                        <dt className="text-fg-muted">Sellable Stock Impact</dt>
                        <dd className="ds-numeric font-semibold text-fg-primary">
                          {selectedProduct.stock.qty} →{" "}
                          {selectedProduct.stock.qty - parsedQty}{" "}
                          {selectedProduct.unit}
                        </dd>
                      </div>
                    )}
                  {notes.trim() && (
                    <div className="col-span-2">
                      <dt className="text-fg-muted">Notes</dt>
                      <dd className="text-fg-primary">{notes.trim()}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {step === "edit" ? (
            <Button variant="primary" onClick={handleReview}>
              Review
            </Button>
          ) : (
            <Button
              variant="primary"
              leadingIcon={<CheckCircle2 />}
              disabled={submitting}
              onClick={handleConfirm}
            >
              {submitting ? "Saving..." : "Confirm Damage"}
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
