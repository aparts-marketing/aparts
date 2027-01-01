import { matchingCategories } from "./CloudAttributes";
import { referenceFile, type SparePart } from "./PartBrowser";
import { VoiceAssistant } from "./VoiceAssistant";
import {
  FormActions,
  FormPanel,
  FormTitle,
  formFields,
  formInput as input,
} from "./ProductFormUI";
import { deviceId } from "../offline/device";
import { useOffline } from "../offline/Offline";
import { useRef, useState, type FormEvent } from "react";
import { Attributes, detailsPayload } from "./CloudAttributes";
import type { Category } from "./CloudDetails";
import { GalleryEditor, type GalleryRef } from "./CloudGallery";
import { normalizeProductNameKey } from "../products/DuplicateProductDetector";
import { getSupabaseClient } from "../supabase/client";
import type { AuthSessionUser } from "../auth/authTypes";

export { deviceId };

export function CreateCloudProduct({
  part,
  chat = false,
  aboveNav,
  user,
  products,
  categories,
  onSaved,
  onCancel,
}: {
  part?: SparePart;
  chat?: boolean;
  aboveNav: boolean;
  user: AuthSessionUser;
  categories: Category[];
  products: { name: string; sku: string }[];
  onSaved: (sku: string) => void;
  onCancel: () => void;
}) {
  const live = useOffline();
  const [name, setName] = useState(part?.name ?? "");
  const [illustrated, markIllustrated] = useState(false);
  async function useIllustration() {
    if (!part || busy || illustrated) return;
    setBusy(true);
    try {
      setError("");
      await gallery.current?.addFiles([await referenceFile(part)]);
      markIllustrated(true);
    } catch {
      setError("Reference unavailable. Choose a product photo.");
    } finally {
      setBusy(false);
    }
  }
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
    await persist(fields, name, manual);
  }
  async function persist(fields: FormData, name: string, manual: boolean) {
    if (busy || running.current) return;
    const newName = String(fields.get("newCategory") ?? "")
      .trim()
      .toLowerCase();
    if (
      part &&
      live?.cached?.queue.some(
        (job) =>
          job.kind === "catalog" &&
          ((newName &&
            String(job.input.values.newCategory ?? "")
              .trim()
              .toLowerCase() === newName) ||
            (fields.has("valueref") &&
              fields.get("category") !== "new" &&
              job.input.values.category === fields.get("category") &&
              Array.isArray(job.input.values.addFields) &&
              job.input.values.addFields.some(
                (f) => f.label === "Part reference",
              ))),
      )
    ) {
      setError(
        "Sync the pending category or part reference before adding another item here.",
      );
      return;
    }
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
  if (chat)
    return (
      <VoiceAssistant
        actor={user.id}
        owner={user.role === "owner"}
        products={products}
        categories={categories}
        gallery={gallery}
        busy={busy}
        setBusy={setBusy}
        error={error}
        close={onCancel}
        save={persist}
        queued={!!live?.cached}
      />
    );
  return (
    <form
      onSubmit={save}
      onChange={() => {
        pending.current = null;
        setError("");
      }}
      aria-label="Add product"
    >
      <fieldset disabled={busy} className={formFields}>
        <FormPanel>
          <FormTitle section="Product details" />
          <label className="block">
            Product name
            <input
              className={input}
              required
              maxLength={160}
              name="name"
              placeholder="e.g. Fan motor"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {duplicate ? (
            <p role="alert" className="text-red-700 font-medium">
              This product already exists.
            </p>
          ) : (
            similar.length > 0 && (
              <p className="rounded-lg bg-amber-50 p-2 text-amber-900">
                Similar products:{" "}
                {similar.map((p) => p.name + " (" + p.sku + ")").join(", ")}
              </p>
            )
          )}
          {part && (
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p>{part.check}</p>
              <p className="mt-2">
                {part.photo
                  ? "Choose your own photo or use the catalog photo if authorised."
                  : "Choose your own photo or attach a labelled AI illustration."}
              </p>
              {!illustrated && (
                <button
                  type="button"
                  className="min-h-11 font-bold text-teal-800"
                  onClick={useIllustration}
                >
                  {part.photo ? "Use catalog photo" : "Use AI illustration"}
                </button>
              )}
            </div>
          )}
          <GalleryEditor ref={gallery} actor={user.id} onBusy={setBusy} />
          <Attributes
            categories={categories}
            owner={user.role === "owner"}
            draft={part ? { category: part.category } : undefined}
            newCategory={
              part && !matchingCategories(categories, part.category).length
                ? part.category
                : undefined
            }
            reference={
              part
                ? [part.code, part.fit].filter(Boolean).join(" · ")
                : undefined
            }
          />
        </FormPanel>
        <FormPanel>
          <FormTitle section="Stock" />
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
            <div className="grid gap-3 sm:grid-cols-2">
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
            </div>
          )}
        </FormPanel>
        <p className="text-xs text-slate-600 px-1">
          {live?.cached
            ? "A temporary SKU will be replaced after sync."
            : "Your SKU will be assigned when you save online."}
        </p>
        <FormActions
          error={error}
          aboveNav={aboveNav}
          disabled={!key || duplicate}
          onCancel={onCancel}
        >
          {busy ? "Saving…" : part ? "Confirm & add product" : "Save product"}
        </FormActions>
      </fieldset>
    </form>
  );
}
