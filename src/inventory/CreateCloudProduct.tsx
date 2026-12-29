import { deviceId } from "../offline/device";
import { useOffline } from "../offline/Offline";
import { useRef, useState, type FormEvent } from "react";
import { Attributes, detailsPayload } from "./CloudAttributes";
import type { Category } from "./CloudDetails";
import { GalleryEditor, type GalleryRef } from "./CloudGallery";
import { normalizeProductNameKey } from "../products/DuplicateProductDetector";
import { getSupabaseClient } from "../supabase/client";
import type { AuthSessionUser } from "../auth/authTypes";

const input =
  "mt-1 block w-full min-w-0 rounded-lg border border-edge-subtle p-3 text-base";
export { deviceId };

export function CreateCloudProduct({
  user,
  products,
  categories,
  onSaved,
  onCancel,
}: {
  user: AuthSessionUser;
  categories: Category[];
  products: { name: string; sku: string }[];
  onSaved: (sku: string) => void;
  onCancel: () => void;
}) {
  const live = useOffline();
  const [name, setName] = useState("");
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const gallery = useRef<GalleryRef>(null);
  const pending = useRef<{ key: string; time: string } | null>(null);
  const key = normalizeProductNameKey(name);
  const duplicate = products.some(
    (p) => normalizeProductNameKey(p.name) === key,
  );
  const similar =
    key.length >= 3
      ? products
          .filter(
            (p) =>
              key
                .split(" ")
                .every((t) => normalizeProductNameKey(p.name).includes(t)) ||
              key.includes(normalizeProductNameKey(p.name)),
          )
          .slice(0, 3)
      : [];

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current || duplicate || !key) return;
    const fields = new FormData(event.currentTarget);
    running.current = true;
    setBusy(true);
    setError("");
    let failure = "Could not save. Check your connection and retry.";
    try {
      const db = getSupabaseClient()!;
      const files = live?.cached ? {} : undefined;
      let photos: string[];
      try {
        photos = await gallery.current!.upload(files);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Photo upload failed.");
        return;
      }
      const values = {
        ...detailsPayload(fields, categories),
        photos,
        mode: manual ? "manual" : "counted",
        qty: fields.get("qty") ? Number(fields.get("qty")) : null,
        threshold: fields.get("limit") ? Number(fields.get("limit")) : null,
        level: fields.get("level"),
      };
      const command = photos[0].split("/")[1];
      if (files) {
        failure = "Device save failed. Check storage and retry.";
        await live!.enqueue({
          id: command,
          kind: "catalog",
          title: name,
          files,
          input: { values },
        });
        onSaved("TEMP-" + command.slice(0, 8));
        return;
      }
      const fingerprint = JSON.stringify(values);
      if (pending.current?.key !== fingerprint)
        pending.current = { key: fingerprint, time: new Date().toISOString() };
      failure =
        "Save not confirmed. Retry with the same details or refresh inventory to check.";
      const { data, error: issue } = await db.rpc("save_cloud_catalog", {
        p_command: command,
        p_device: deviceId(user.id),
        p_time: pending.current.time,
        p_product: null,
        p_version: null,
        p_stock_version: null,
        p_values: values,
      });
      if (issue || !data?.sku) {
        if (issue?.code === "23505")
          failure =
            "Product, category or field already exists. Check archived products too.";
        if (issue?.code === "42501")
          failure = "Access denied. Check your account permissions.";
        if (issue?.code === "PGRST202")
          failure = "Cloud product setup is incomplete. Contact the owner.";
        throw Error();
      }
      void live?.sync();
      onSaved(data.sku);
    } catch {
      setError(failure);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={save}
      onChange={() => {
        pending.current = null;
        setError("");
      }}
      className="rounded-xl bg-white border border-edge-subtle p-4"
    >
      <fieldset disabled={busy} className="min-w-0 space-y-4 text-sm">
        <legend className="text-lg font-bold">Add cloud product</legend>
        <label className="block">
          Product name
          <input
            className={input}
            required
            maxLength={160}
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {duplicate ? (
          <p role="alert">This product already exists.</p>
        ) : (
          similar.length > 0 && (
            <p>
              Similar products:{" "}
              {similar.map((p) => p.name + " (" + p.sku + ")").join(", ")}
            </p>
          )
        )}
        <GalleryEditor ref={gallery} actor={user.id} onBusy={setBusy} />
        <Attributes categories={categories} owner={user.role === "owner"} />
        <label className="block">
          Stock tracking
          <select
            className={input}
            value={manual ? "manual" : "counted"}
            onChange={(e) => setManual(e.target.value === "manual")}
          >
            <option value="counted">Counted pieces</option>
            <option value="manual">Manual status</option>
          </select>
        </label>
        {manual ? (
          <label className="block">
            Opening status
            <select required className={input} name="level" defaultValue="">
              <option disabled value="">
                Choose status
              </option>
              {["Very Low", "Low", "Medium", "High", "Out of Stock"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
        ) : (
          <>
            <label className="block">
              Opening stock (pieces)
              <input
                className={input}
                type="number"
                min="0"
                max="2147483647"
                inputMode="numeric"
                name="qty"
                placeholder="Leave blank if unknown"
              />
            </label>
            {user.role === "owner" && (
              <label className="block">
                Low stock threshold (optional)
                <input
                  className={input}
                  type="number"
                  min="0"
                  max="2147483647"
                  inputMode="numeric"
                  name="limit"
                />
              </label>
            )}
          </>
        )}
        <p>
          {live?.cached
            ? "A temporary SKU will be replaced after sync."
            : "Your SKU will be assigned when you save online."}
        </p>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <button
            className="min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50"
            disabled={!key || duplicate}
          >
            {busy ? "Saving…" : "Save product"}
          </button>
          <button type="button" className="min-h-11 px-3" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </fieldset>
    </form>
  );
}
