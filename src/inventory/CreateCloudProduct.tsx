import { Mic } from "lucide-react";
import { VoiceAssistant } from "./VoiceAssistant";
import type { Draft } from "./voiceDraft";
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
  aboveNav,
  user,
  products,
  categories,
  onSaved,
  onCancel,
}: {
  aboveNav: boolean;
  user: AuthSessionUser;
  categories: Category[];
  products: { name: string; sku: string }[];
  onSaved: (sku: string) => void;
  onCancel: () => void;
}) {
  const [chat, setChat] = useState(false);
  const [draft, setDraft] = useState<Draft>();
  const dirty = useRef(false);
  const top = useRef<HTMLFormElement>(null);
  function showChat(next: boolean) {
    if (
      dirty.current &&
      !window.confirm("Discard entered details? Selected photos will be kept.")
    )
      return;
    dirty.current = false;
    setError("");
    setName("");
    setManual(false);
    setDraft(undefined);
    setChat(next);
  }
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
    if (chat || busy || running.current || duplicate || !key) return;
    const fields = new FormData(event.currentTarget);
    if (draft) {
      const v = (k: string) => String(fields.get(k) ?? "").trim() || "Not set";
      const category =
        categories.find((c) => c.id === fields.get("category"))?.name ??
        (fields.get("category") === "new" ? v("newCategory") : "Uncategorized");
      const details = [
        name.trim(),
        category,
        ...["retail", "wholesale", "purchase"]
          .filter((k) => fields.has(k))
          .map((k) => k + " (₹): " + v(k)),
        manual
          ? "Status: " + v("level")
          : "Opening stock: " +
            (v("qty") === "Not set" ? "Unknown" : v("qty") + " pcs"),
      ];
      if (fields.has("limit"))
        details.push("Low stock threshold: " + v("limit"));
      if (
        !window.confirm(
          details.join("\n") +
            "\n\n" +
            (live?.cached
              ? "Save this product to the sync queue?"
              : "Save this product to cloud inventory?"),
        )
      )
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
  return (
    <form
      ref={top}
      onSubmit={save}
      onChange={(event) => {
        if (!(
          event.target instanceof HTMLInputElement &&
          event.target.type === "file"
        ))
          dirty.current = true;
        pending.current = null;
        setError("");
      }}
      aria-label="Add product"
    >
      <fieldset
        disabled={busy}
        className={formFields + " lg:[&>section]:space-y-2 lg:[&>section]:py-3"}
      >
        <FormPanel>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <FormTitle section="Product details" />
            <button
              type="button"
              className="flex min-h-11 items-center gap-1 rounded-xl bg-teal-50 px-3 font-semibold text-teal-800"
              onClick={() => showChat(!chat)}
            >
              <Mic size={17} />
              {chat ? "Manual entry" : "Voice assistant"}
            </button>
          </div>
          {draft && (
            <p
              role="status"
              className="rounded-xl bg-teal-50 p-3 text-teal-900"
            >
              Review the photo, name, prices and stock. Correct any mistakes
              before confirming.
            </p>
          )}
          {!chat && (
            <>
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
            </>
          )}
          <GalleryEditor ref={gallery} actor={user.id} onBusy={setBusy} />
          {chat ? (
            <VoiceAssistant
              owner={user.role === "owner"}
              categories={categories}
              apply={(values) => {
                setDraft(values);
                setName(values.name ?? "");
                setChat(false);
                dirty.current = true;
                requestAnimationFrame(() =>
                  top.current
                    ?.querySelector<HTMLInputElement>("[name=name]")
                    ?.scrollIntoView({ block: "center" }),
                );
              }}
            />
          ) : (
            <Attributes
              draft={draft}
              categories={categories}
              owner={user.role === "owner"}
            />
          )}
        </FormPanel>
        {!chat && (
          <>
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
                  <select
                    required
                    className={input}
                    name="level"
                    defaultValue=""
                  >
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
                      defaultValue={draft?.qty}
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
                        defaultValue={draft?.limit}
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
              {busy ? "Saving…" : draft ? "Confirm product" : "Save product"}
            </FormActions>
          </>
        )}
      </fieldset>
    </form>
  );
}
