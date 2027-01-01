import type { Draft } from "./voiceDraft";
import { FormTitle, formInput as input } from "./ProductFormUI";
import { useOffline } from "../offline/Offline";
import { useState, useEffect } from "react";
import { getSupabaseClient } from "../supabase/client";
import type { Category, Product } from "./CloudDetails";
import { money } from "../cloud-sales/model";
import { usePriceVisibility } from "./PriceVisibilityProvider";

export type Definition = {
  id: string;
  label: string;
  kind: string;
  options: string[];
  archived: boolean;
};
export type FieldValue = { field_id: string; value: unknown };
const priceKeys = ["retail", "wholesale", "purchase"] as const;
export function detailsPayload(form: FormData, categories: Category[]) {
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const category = get("category");
  const prices: Record<string, number | null> = {};
  for (const k of priceKeys)
    if (form.has(k))
      prices[k] = get(k) === "" ? null : Math.round(Number(get(k)) * 100);
  const fields: Record<string, unknown> = {};
  function typed(key: string, kind: string) {
    const value = get(key);
    if (kind === "multiselect") return form.getAll(key);
    if (!value) return null;
    if (kind === "boolean") return value === "true";
    if (kind === "number" || kind === "decimal") return Number(value);
    if (kind === "measurement")
      return { value: Number(value), unit: get(key + "-unit") };
    return value;
  }
  for (const def of categories.find((c) => c.id === category)?.field_defs ??
    []) {
    if (!def.archived) fields[def.id] = typed(def.id, def.kind);
  }
  const addFields = form.getAll("added").map((id) => {
    const kind = get("kind" + id);
    return { kind, label: get("label" + id), value: typed("value" + id, kind) };
  });
  return {
    name: get("name"),
    category: category === "new" ? null : category || null,
    newCategory: get("newCategory"),
    ...prices,
    fields,
    addFields,
  };
}
function ValueInput({
  name,
  kind,
  value,
  options = [],
}: {
  name: string;
  kind: string;
  value?: unknown;
  options?: string[];
}) {
  const props = { name, className: input, defaultValue: String(value ?? "") };
  if (kind === "boolean" || kind === "dropdown")
    return (
      <select {...props}>
        <option value="">Not set</option>
        {kind === "boolean" ? (
          <>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </>
        ) : (
          options.map((o) => <option key={o}>{o}</option>)
        )}
      </select>
    );
  if (kind === "multiselect")
    return (
      <select
        multiple
        name={name}
        className={input}
        defaultValue={Array.isArray(value) ? value : []}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  if (kind === "textarea") return <textarea {...props} />;
  if (kind === "measurement") {
    const m = value as { value?: number; unit?: string } | undefined;
    return (
      <span className="flex gap-2">
        <input {...props} defaultValue={m?.value} type="number" step="any" />
        <input
          className={input}
          aria-label="Unit"
          placeholder="Unit"
          name={name + "-unit"}
          defaultValue={m?.unit}
        />
      </span>
    );
  }
  return (
    <input
      {...props}
      type={["number", "decimal"].includes(kind) ? "number" : "text"}
      step={kind === "decimal" ? "any" : "1"}
    />
  );
}
function ExtraFields() {
  const [added, setAdded] = useState<{ id: string; kind: string }[]>([]);
  return (
    <>
      {added.map(({ id, kind }) => (
        <div key={id} className="space-y-2 rounded-xl p-3 bg-slate-50">
          <input type="hidden" name="added" value={id} />
          <label className="block">
            Field name
            <input
              required
              name={"label" + id}
              maxLength={64}
              className={input}
              placeholder="e.g. Model"
            />
          </label>
          <label className="block">
            Field type
            <select
              name={"kind" + id}
              className={input}
              value={kind}
              onChange={(e) =>
                setAdded(
                  added.map((f) =>
                    f.id === id ? { id, kind: e.target.value } : f,
                  ),
                )
              }
            >
              <option value="text">Text</option>
              <option value="decimal">Number</option>
              <option value="boolean">Yes / No</option>
            </select>
          </label>
          <label className="block">
            Value
            <ValueInput key={kind} name={"value" + id} kind={kind} />
          </label>
          <button
            className="min-h-11 text-red-700"
            type="button"
            onClick={() => setAdded(added.filter((f) => f.id !== id))}
          >
            Remove field
          </button>
        </div>
      ))}
      <button
        type="button"
        className="min-h-11 text-teal-700 font-semibold"
        onClick={() =>
          setAdded([...added, { id: crypto.randomUUID(), kind: "text" }])
        }
      >
        + Add category field
      </button>
    </>
  );
}
export function matchingCategories(categories: Category[], name?: string) {
  const key = (s: string) =>
    s.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
  return name ? categories.filter((c) => key(c.name) === key(name)) : [];
}

export function Attributes({
  reference,
  newCategory,
  draft,
  categories,
  product,
  owner,
  cost,
}: {
  categories: Category[];
  draft?: Draft;
  newCategory?: string;
  reference?: string;
  product?: Product;
  owner: boolean;
  cost?: number | null;
}) {
  const matches = matchingCategories(categories, draft?.category);
  const [category, setCategory] = useState(
    product?.category_id ??
      (matches.length === 1 ? matches[0].id : newCategory ? "new" : ""),
  );
  const defs = categories.find((c) => c.id === category)?.field_defs ?? [];
  const refLabel = "Part reference";
  return (
    <>
      <label className="block">
        Category
        <select
          className={input}
          name="category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Uncategorized</option>
          {categories.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
          <option value="new">+ New category</option>
        </select>
      </label>
      {category === "new" && (
        <label className="block">
          New category
          <input
            className={input}
            name="newCategory"
            defaultValue={newCategory}
            maxLength={80}
            required
            pattern=".*\S.*"
          />
        </label>
      )}
      <h4 className="font-semibold">Custom attributes</h4>
      {!category && (
        <p className="text-xs text-slate-600">
          Choose or create a category to add fields.
        </p>
      )}
      {reference &&
        category &&
        !defs.some((d) => d.label.toLowerCase() === refLabel.toLowerCase()) && (
          <label className="block">
            {refLabel}
            <input type="hidden" name="added" value="ref" />
            <input type="hidden" name="labelref" value={refLabel} />
            <input type="hidden" name="kindref" value="text" />
            <input className={input} name="valueref" defaultValue={reference} />
          </label>
        )}
      {defs
        .filter((f) => !f.archived)
        .map((f) => (
          <label key={f.id} className="block">
            {f.label}
            <ValueInput
              name={f.id}
              kind={f.kind}
              options={f.options}
              value={
                product?.field_values?.find((x) => x.field_id === f.id)
                  ?.value ??
                (f.kind === "text" &&
                f.label.toLowerCase() === refLabel.toLowerCase()
                  ? reference
                  : undefined)
              }
            />
          </label>
        ))}
      {category && <ExtraFields key={category} />}
      <div className="space-y-3 border-t border-edge-subtle pt-3">
        <FormTitle section="Pricing" />
        <div className="grid grid-cols-2 gap-2 text-[13px] sm:text-sm">
          {priceKeys.map((k) => {
            if (k === "purchase" && !owner) return null;
            const value = k === "purchase" ? cost : product?.[k];
            if (k === "purchase" && product && cost === undefined)
              return (
                <p key={k} className="col-span-2 text-xs">
                  Purchase price unavailable. Existing cost will be kept.
                </p>
              );
            return (
              <label
                className={
                  "block min-w-0 capitalize " +
                  (k === "purchase" ? "col-span-2" : "")
                }
                key={k}
              >
                {k} price (₹)
                <input
                  key={String(value)}
                  type="number"
                  min="0"
                  step="0.01"
                  max="999999999.99"
                  inputMode="decimal"
                  className={input}
                  defaultValue={
                    draft?.[k] ??
                    (value == null ? "" : (value / 100).toFixed(2))
                  }
                  name={k}
                  placeholder="Not set"
                />
              </label>
            );
          })}
        </div>
      </div>
    </>
  );
}
export function usePurchasePrice(id: string, owner: boolean) {
  const cached = useOffline()?.cached;
  const [cost, setCost] = useState<number | null>();
  useEffect(() => {
    if (!owner) return;
    if (cached) {
      setCost(
        cached.products.find((p) => p.id === id)?.costs?.last_unit ?? null,
      );
      return;
    }
    const controller = new AbortController();
    void getSupabaseClient()!
      .from("costs")
      .select("last_unit")
      .eq("product_id", id)
      .abortSignal(controller.signal)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error && !controller.signal.aborted)
          setCost(data?.last_unit ?? null);
      });
    return () => controller.abort();
  }, [id, owner, cached]);
  return cost;
}
type Movement = {
  id: string;
  created_at: string;
  kind: string;
  delta: number | null;
  new_level: string | null;
};
function showValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value && typeof value === "object" && "value" in value && "unit" in value)
    return value.value + " " + value.unit;
  return String(value ?? "");
}
export function MoreDetails({
  p,
  categories,
  cost,
}: {
  p: Product;
  categories: Category[];
  cost?: number | null;
}) {
  const { mode } = usePriceVisibility();
  const [items, setItems] = useState<Movement[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(true);
  const [failed, setFailed] = useState(false);
  async function load() {
    setBusy(true);
    setFailed(false);
    try {
      const { error, data } = await getSupabaseClient()!.rpc(
        "cloud_stock_history",
        { p_product: p.id, p_offset: items?.length ?? 0 },
      );
      if (error || !data) throw Error();
      setItems([...(items ?? []), ...data]);
      setMore(data.length === 25);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 text-sm">
      {mode !== "hidden" && cost !== undefined && (
        <p>
          Purchase price ·{" "}
          <strong>{cost == null ? "Not set" : money(cost)}</strong>
        </p>
      )}
      {categories
        .find((c) => c.id === p.category_id)
        ?.field_defs?.filter((f) => !f.archived)
        .map((f) => {
          const value = showValue(
            p.field_values?.find((v) => v.field_id === f.id)?.value,
          );
          return value ? (
            <p key={f.id} className="break-words">
              <span className="text-slate-500">{f.label} · </span>
              {value}
            </p>
          ) : null;
        })}
      <details
        className="rounded-xl border border-edge-default px-3"
        onToggle={(e) => {
          if (e.currentTarget.open && !items && !busy) void load();
        }}
      >
        <summary className="cursor-pointer py-3 font-semibold">
          Stock movement history
        </summary>
        {items?.map((m) => (
          <div className="border-t border-edge-subtle py-2" key={m.id}>
            <div className="flex justify-between">
              <span className="capitalize">{m.kind}</span>
              <strong>
                {m.new_level ?? (m.delta! > 0 ? "+" : "") + m.delta + " pcs"}
              </strong>
            </div>
            <small>{new Date(m.created_at).toLocaleString("en-IN")}</small>
          </div>
        ))}
        {items?.length === 0 && <p className="pb-3">No stock changes yet.</p>}
        {failed && <p role="alert">History unavailable.</p>}
        {more && (
          <button
            type="button"
            disabled={busy}
            onClick={load}
            className="min-h-11 text-teal-700"
          >
            {busy ? "Loading…" : failed ? "Retry" : "Load more"}
          </button>
        )}
      </details>
    </div>
  );
}
