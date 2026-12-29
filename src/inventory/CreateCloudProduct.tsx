import { useRef, useState, type FormEvent } from "react";
import { processProductPhotoFile } from "../products/ImageCompressionService";
import { normalizeProductNameKey } from "../products/DuplicateProductDetector";
import { getSupabaseClient } from "../supabase/client";
import type { AuthSessionUser } from "../auth/authTypes";

const input =
  "mt-1 block w-full min-w-0 rounded-lg border border-edge-subtle p-3 text-base";
export function deviceId(userId: string) {
  const key = "aparts.cloud.device." + userId;
  const id = localStorage.getItem(key) ?? crypto.randomUUID();
  localStorage.setItem(key, id);
  return id;
}

export function CreateCloudProduct({
  user,
  products,
  onSaved,
  onCancel,
}: {
  user: AuthSessionUser;
  products: { name: string; sku: string }[];
  onSaved: (sku: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const pending = useRef<{
    id: string;
    time: string;
    uploaded: boolean;
  } | null>(null);
  const key = normalizeProductNameKey(name);
  const duplicate = products.some(
    (p) => normalizeProductNameKey(p.name) === key,
  );
  const similar =
    key.length >= 3
      ? products
          .filter((p) => normalizeProductNameKey(p.name).includes(key))
          .slice(0, 3)
      : [];

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current || duplicate || !key) return;
    const fields = new FormData(event.currentTarget);
    const file = fields.get("photo");
    if (!(file instanceof File) || !file.size) {
      setError("Choose a product photo.");
      return;
    }
    running.current = true;
    setBusy(true);
    setError("");
    let failure = "Could not access browser storage. Enable it and retry.";
    try {
      const db = getSupabaseClient()!;
      const device = deviceId(user.id);
      const op = (pending.current ??= {
        id: crypto.randomUUID(),
        time: new Date().toISOString(),
        uploaded: false,
      });
      if (!op.uploaded) {
        failure =
          "Choose a valid JPEG, PNG or WebP photo under 2 MB after compression.";
        const { processedBlob } = await processProductPhotoFile(file);
        if (processedBlob.size > 2097152) throw Error();
        failure =
          "Photo upload failed. Check your connection and storage setup, then retry.";
        const upload = await db.storage
          .from("aparts-products")
          .upload(user.id + "/" + op.id, processedBlob, {
            contentType: processedBlob.type,
            upsert: false,
          });
        if (upload.error && upload.error.statusCode !== "409")
          throw upload.error;
        op.uploaded = true;
      }
      failure =
        "Save not confirmed. Retry with the same details or refresh inventory to check.";
      const { data, error: issue } = await db.rpc("create_cloud_product", {
        p_command: op.id,
        p_device: device,
        p_time: op.time,
        p_name: name.trim(),
        p_mode: manual ? "manual" : "counted",
        p_qty: fields.get("qty") ? Number(fields.get("qty")) : null,
        p_limit: fields.get("limit") ? Number(fields.get("limit")) : null,
        p_level: fields.get("level"),
      });
      if (issue || !data?.sku) {
        if (issue?.code === "23505")
          failure =
            "A product with this name already exists, possibly archived.";
        if (issue?.code === "42501")
          failure = "Access denied. Check your account permissions.";
        if (issue?.code === "PGRST202")
          failure = "Cloud product setup is incomplete. Contact the owner.";
        throw Error();
      }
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
        <label className="block">
          Product photo
          <input
            type="file"
            required
            name="photo"
            accept="image/jpeg,image/png,image/webp"
            className={input}
          />
        </label>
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
        <p>Online only. This saves to Supabase. SKU is assigned on save.</p>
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
