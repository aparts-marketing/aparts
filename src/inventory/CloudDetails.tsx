import { FormActions, FormPanel, formFields, formInput } from "./ProductFormUI";
import { useOffline } from "../offline/Offline";
import {
  Attributes,
  detailsPayload,
  MoreDetails,
  usePurchasePrice,
  type Definition,
  type FieldValue,
} from "./CloudAttributes";
import { GalleryView, GalleryEditor, type GalleryRef } from "./CloudGallery";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { ImageOff, X } from "lucide-react";
import { getSupabaseClient } from "../supabase/client";
import { deviceId } from "./CreateCloudProduct";
import type { AuthSessionUser } from "../auth/authTypes";
import { usePriceVisibility } from "./PriceVisibilityProvider";
import { money } from "../cloud-sales/model";
import { normalizeProductNameKey } from "../products/DuplicateProductDetector";

export type Category = {
  field_defs?: Definition[];
  id: string;
  name: string;
  parent_id: string | null;
};
export type Product = {
  field_values?: FieldValue[];
  id: string;
  sku: string;
  name: string;
  version: number;
  archived: boolean;
  category_id: string | null;
  retail: number | null;
  wholesale: number | null;
  photos: { object_key: string; position: number }[];
  inventory: {
    version: number;
    mode: "counted" | "manual";
    qty: number | null;
    low_limit: number | null;
    level: string | null;
  } | null;
};
export function stockText(p: Pick<Product, "inventory">) {
  const s = p.inventory;
  if (s?.mode === "manual") return s.level ?? "Status unknown";
  if (s?.qty == null) return "Stock unknown";
  if (s.qty < 0) return "Negative stock · " + s.qty;
  if (!s.qty) return "Out of stock";
  return (
    s.qty +
    " in stock" +
    (s.low_limit !== null && s.qty <= s.low_limit ? " · Low stock" : "")
  );
}
export function Prices({
  p,
  compact = false,
}: {
  p: Product;
  compact?: boolean;
}) {
  const { mode } = usePriceVisibility();
  if (mode === "hidden") return null;
  return (
    <div
      className={
        compact
          ? "flex flex-wrap gap-x-4 gap-y-1 mt-auto"
          : "flex flex-wrap gap-x-5 gap-y-1 pt-1 mt-auto"
      }
    >
      {(["retail", "wholesale"] as const).map((kind) =>
        mode === "both" || mode === kind ? (
          <div key={kind} className="min-w-0">
            <div className="text-xs font-medium text-slate-600 capitalize">
              {kind}
            </div>
            <div className="font-bold text-sm tabular-nums [overflow-wrap:anywhere]">
              {p[kind] == null ? "Not set" : money(p[kind])}
            </div>
          </div>
        ) : null,
      )}
    </div>
  );
}
export function Photo({
  p,
  large = false,
  grid = false,
}: {
  p: Product;
  large?: boolean;
  grid?: boolean;
}) {
  const path =
    p.photos?.find((x) => x.position === 0)?.object_key ??
    p.photos?.[0]?.object_key;
  const local = useOffline()?.cached?.queue.find((q) => q.files?.[path])
    ?.files?.[path];
  const ref = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (local) {
      setFailed(false);
      setUrl(local);
      return;
    }
    if (!path) return;
    let active = true,
      src = "";
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        getSupabaseClient()!
          .storage.from("aparts-products")
          .download(path)
          .then(({ data, error }) => {
            if (!active) return;
            if (error || !data) {
              setFailed(true);
              return;
            }
            src = URL.createObjectURL(data);
            setUrl(src);
          })
          .catch(() => {
            if (active) setFailed(true);
          });
      },
      { rootMargin: "100px" },
    );
    observer.observe(ref.current!);
    return () => {
      active = false;
      observer.disconnect();
      if (src) URL.revokeObjectURL(src);
    };
  }, [path, local]);
  return (
    <div
      ref={ref}
      className={
        "grid shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-50 text-slate-400 " +
        (large
          ? "h-48 w-full"
          : grid
            ? "h-28 w-full"
            : "w-[25%] max-w-24 aspect-square")
      }
    >
      {url && !failed ? (
        <img
          src={url}
          className="h-full w-full object-contain min-h-0"
          alt={p.name}
          onError={() => setFailed(true)}
        />
      ) : (
        <ImageOff aria-label="Photo unavailable" />
      )}
    </div>
  );
}
const field =
  "block w-full min-h-11 mt-1 rounded-lg border border-edge-default p-2 bg-white text-base";
const button =
  "min-h-11 px-3 rounded-lg border border-edge-default font-semibold text-sm";
type Action = "edit" | "stock" | "archive" | "restore";
export function CloudDetails({
  p,
  products,
  user,
  categories,
  close,
  saved,
}: {
  p: Product;
  products: Product[];
  user: AuthSessionUser;
  categories: Category[];
  close: () => void;
  saved: (action: Action) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [action, setAction] = useState<Action | null>(null);
  const gallery = useRef<GalleryRef>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<{ key: string; id: string; time: string } | null>(
    null,
  );
  const lock = useRef(false);
  const stock = p.inventory;
  const owner = user.role === "owner";
  const live = useOffline();
  const cost = usePurchasePrice(p.id, owner);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function switchTo(next: Action | null) {
    setAction(next);
    setError("");
    dialog.current?.scrollTo(0, 0);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!action || lock.current || !stock) return;
    const form = new FormData(e.currentTarget);
    const val = (key: string) => String(form.get(key) ?? "").trim();
    const values: Record<string, unknown> = {};
    if (action === "edit") {
      const name = val("name");
      const key = normalizeProductNameKey(name);
      if (
        !key ||
        products.some(
          (other) =>
            other.id !== p.id && normalizeProductNameKey(other.name) === key,
        )
      ) {
        setError("Choose a unique product name.");
        return;
      }
      Object.assign(values, detailsPayload(form, categories));
    } else if (action === "stock") {
      values.reason = val("reason");
      if (!values.reason) {
        setError("Enter a reason for the change.");
        return;
      }
      if (stock.mode === "manual") values.level = val("level");
      else {
        values.qty = Number(val("qty"));
        if (owner)
          values.threshold = val("threshold") ? Number(val("threshold")) : null;
      }
    }
    const files = live?.cached ? {} : undefined;
    if (files && action !== "stock" && action !== "edit") {
      setError("Reconnect and sync before changing archive status.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (action === "edit") {
        try {
          values.photos = await gallery.current!.upload(files);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Photo upload failed.");
          return;
        }
      }
      const key = JSON.stringify([action, values]);
      if (pending.current?.key !== key)
        pending.current = {
          key,
          id: crypto.randomUUID(),
          time: new Date().toISOString(),
        };
      const op = pending.current;
      if (files) {
        try {
          await live!.enqueue({
            id: op.id,
            kind: action === "edit" ? "catalog" : "count",
            files,
            title: p.sku + " · " + action,
            input: {
              product: p.id,
              version: p.version,
              stockVersion: stock.version,
              values,
            },
          });
          saved(action);
        } catch {
          setError("Device save failed. Check storage and reload the product.");
        }
        return;
      }
      const { data, error: issue } = await getSupabaseClient()!.rpc(
        action === "edit" ? "save_cloud_catalog" : "change_cloud_product",
        {
          p_command: op.id,
          p_device: deviceId(user.id),
          p_time: op.time,
          p_product: p.id,
          p_version: p.version,
          p_stock_version: stock.version,
          ...(action === "edit" ? {} : { p_action: action }),
          p_values: values,
        },
      );
      if (issue || data?.id !== p.id) {
        setError(
          (
            {
              PT409:
                "Product changed. Close this window and refresh before trying again.",
              PGRST202: "Product updates require the latest database update.",
              "42501": "Your account cannot make this change.",
              "23505": "Product, category or field already exists.",
              "22023": "Check the fields and make sure the stock has changed.",
            } as Record<string, string>
          )[issue?.code ?? ""] ??
            "Save not confirmed. Check your connection and retry.",
        );
        return;
      }
      void live?.sync();
      saved(action);
    } catch {
      setError("Save not confirmed. Check your connection and retry.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Product details"
      onCancel={(e) => {
        // File-picker cancellation bubbles from the input inside this dialog.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (!busy) close();
      }}
      className={
        "mx-auto mt-auto mb-0 sm:my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-b-3xl text-slate-900 backdrop:bg-slate-900/50 " +
        (action === "edit"
          ? "bg-canvas px-3 pt-3"
          : "bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]")
      }
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div className="text-sm text-slate-500">{p.sku}</div>
          <h2 className="text-lg font-bold break-words">
            {action === "edit" ? "Edit product" : p.name}
          </h2>
        </div>
        <button
          aria-label="Close details"
          disabled={busy}
          className="grid size-11 shrink-0 place-items-center"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {!action ? (
        <div className="space-y-4">
          <GalleryView p={p} />
          <div className="text-sm text-slate-600">
            {categories.find((c) => c.id === p.category_id)?.name ??
              "Uncategorized"}{" "}
            · {p.archived ? "Archived" : "Active"}
          </div>
          <div className="rounded-xl bg-teal-50 p-3 text-teal-900">
            <strong>{stockText(p)}</strong>
            <p className="text-sm">
              {stock?.mode === "manual" ? "Manual status" : "Counted pieces"}
              {stock?.low_limit != null
                ? " · Low at " + stock.low_limit + " pcs"
                : ""}
            </p>
          </div>
          <Prices p={p} />
          <MoreDetails
            p={p}
            categories={categories}
            cost={owner ? cost : undefined}
          />
          <div className="flex flex-wrap gap-2">
            {!p.archived && (
              <>
                <button className={button} onClick={() => switchTo("edit")}>
                  Edit product
                </button>
                <button
                  className={button + " bg-teal-700 text-white"}
                  onClick={() => switchTo("stock")}
                >
                  Update stock
                </button>
              </>
            )}
            {owner && (
              <button
                className={button + " text-red-700 border-transparent"}
                onClick={() => switchTo(p.archived ? "restore" : "archive")}
              >
                {p.archived ? "Restore" : "Archive"}
              </button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={busy} className={formFields}>
            {action === "edit" ? (
              <FormPanel>
                <div className="rounded-xl bg-teal-50 p-3 text-sm">
                  <strong>
                    Stock tracking ·{" "}
                    {stock?.mode === "manual"
                      ? "Manual status"
                      : "Counted pieces"}
                  </strong>
                  {owner && stock?.mode === "counted" && (
                    <>
                      <p>
                        Low stock threshold ·{" "}
                        {stock.low_limit == null
                          ? "Not set"
                          : stock.low_limit + " pcs"}
                      </p>
                      <button
                        type="button"
                        className="min-h-11 font-semibold text-teal-800"
                        onClick={() => {
                          if (
                            window.confirm(
                              "Leave product editing and open Update stock? Unsaved product changes will be lost.",
                            )
                          )
                            switchTo("stock");
                        }}
                      >
                        Edit threshold in Update stock →
                      </button>
                    </>
                  )}
                </div>
                <label className="block">
                  Product name
                  <input
                    className={formInput}
                    required
                    maxLength={160}
                    name="name"
                    defaultValue={p.name}
                  />
                </label>
                <GalleryEditor
                  ref={gallery}
                  actor={user.id}
                  product={p}
                  container={dialog.current}
                  onBusy={setBusy}
                />
                <Attributes
                  product={p}
                  categories={categories}
                  owner={owner}
                  cost={cost}
                />
              </FormPanel>
            ) : action === "stock" ? (
              <>
                <p>Current · {stockText(p)}</p>
                {stock?.mode === "manual" ? (
                  <label className="block">
                    New status
                    <select
                      className={field}
                      name="level"
                      required
                      defaultValue={stock.level ?? ""}
                    >
                      <option value="" disabled>
                        Choose status
                      </option>
                      {[
                        "Out of Stock",
                        "Very Low",
                        "Low",
                        "Medium",
                        "High",
                      ].map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <>
                    <label className="block">
                      New total count (pieces)
                      <input
                        className={field}
                        type="number"
                        name="qty"
                        inputMode="numeric"
                        min="0"
                        max="2147483647"
                        required
                        defaultValue={stock?.qty ?? ""}
                      />
                    </label>
                    {owner && (
                      <label className="block">
                        Low stock threshold
                        <input
                          className={field}
                          type="number"
                          min="0"
                          max="2147483647"
                          inputMode="numeric"
                          name="threshold"
                          defaultValue={stock?.low_limit ?? ""}
                        />
                      </label>
                    )}
                  </>
                )}
                <label className="block">
                  Reason
                  <input
                    name="reason"
                    required
                    maxLength={240}
                    className={field}
                  />
                </label>
              </>
            ) : (
              <p>
                {action === "archive"
                  ? "Move this product to Archived? Stock and history will be kept."
                  : "Return this product to active inventory?"}
              </p>
            )}
            <FormActions error={error} onCancel={() => switchTo(null)}>
              {busy
                ? "Saving…"
                : action === "archive"
                  ? "Confirm archive"
                  : action === "restore"
                    ? "Confirm restore"
                    : "Save changes"}
            </FormActions>
          </fieldset>
        </form>
      )}
    </dialog>
  );
}
