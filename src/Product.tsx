import { useState } from "react";
import { Camera, Pencil, Plus, PackageOpen } from "lucide-react";
import {
  categories,
  levels,
  normalize,
  similar,
  skuFor,
  amount,
  money,
  validMoney,
  paise,
  status,
  type Stock,
  type Product,
  type Store,
} from "./model";
import { Dialog, Photo, Badge, Identity, Field, Select } from "./ui";

async function compress(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}
type Props = {
  product?: Product;
  products: Product[];
  close: () => void;
  view: (p: Product) => void;
  save: (p: Product, reason?: string) => void;
};
export function ProductForm({
  product: p,
  products,
  close,
  view,
  save,
}: Props) {
  const [name, setName] = useState(p?.name ?? ""),
    [category, setCategory] = useState(p?.category ?? categories[0]),
    [photo, setPhoto] = useState(p?.photo),
    [purchase, cost] = useState(amount(p?.cost ?? null)),
    [wholesale, trade] = useState(amount(p?.Wholesale ?? null)),
    [retail, sell] = useState(amount(p?.Retail ?? null)),
    [mode, setMode] = useState("Counted"),
    [error, fail] = useState(""),
    [loading, busy] = useState(false),
    [samples, choose] = useState(false);
  const others = products.filter((o) => o.sku !== p?.sku);
  const exact = others.find((o) => normalize(o.name) === normalize(name));
  const matches = exact ? [exact] : others.filter((o) => similar(name, o.name));
  function submit() {
    if (!normalize(name)) return fail("Enter a product name.");
    if (photo === undefined) return fail("Add a product photo.");
    if (exact) return;
    if ([purchase, wholesale, retail].some((v) => v && !validMoney(v)))
      return fail("Use non-negative prices with up to two decimal places.");
    const stock: Stock =
      p?.stock ??
      (mode === "Counted"
        ? { mode, qty: null, limit: 5 }
        : { mode: "Manual", level: null });
    save({
      sku: p?.sku ?? skuFor(products.length),
      name: name.trim(),
      category,
      photo,
      stock,
      cost: purchase ? paise(purchase) : null,
      Wholesale: wholesale ? paise(wholesale) : null,
      Retail: retail ? paise(retail) : null,
    });
  }
  return (
    <Dialog title={p ? "Edit product" : "Add product"} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex items-center gap-4">
          {photo !== undefined && <Photo product={{ ...products[0], photo }} />}
          <label className="btn upload">
            <Camera />
            {loading
              ? "Processing…"
              : photo === undefined
                ? "Add photo *"
                : "Change photo"}
            <input
              className="sr-only"
              type="file"
              accept="image/*"
              disabled={loading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                busy(true);
                fail("");
                try {
                  setPhoto(await compress(file));
                } catch {
                  fail("Choose a readable image.");
                } finally {
                  busy(false);
                }
              }}
            />
          </label>
          <button
            type="button"
            disabled={loading}
            className="link"
            onClick={() => choose(true)}
          >
            Use sample
          </button>
        </div>
        {samples && (
          <Dialog title="Choose a sample photo" close={() => choose(false)}>
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 16 }, (_, photo) => (
                <button
                  type="button"
                  key={photo}
                  aria-label={"Sample " + (photo + 1)}
                  onClick={() => {
                    setPhoto(photo);
                    choose(false);
                  }}
                >
                  <Photo product={{ ...products[0], photo }} />
                </button>
              ))}
            </div>
          </Dialog>
        )}
        <Field
          label="Product name"
          required
          value={name}
          onChange={setName}
          placeholder="e.g. Brass Burner – Small"
        />
        {!!matches.length && (
          <div className="notice">
            <b>
              {exact ? "This product name already exists." : "Similar products"}
            </b>
            {matches.map((o) => (
              <div className="between" key={o.sku}>
                <Identity product={o} />
                <button type="button" className="link" onClick={() => view(o)}>
                  View / Edit
                </button>
              </div>
            ))}
          </div>
        )}
        <label>
          Category
          <Select
            label="Product category"
            options={categories}
            value={category}
            onChange={setCategory}
          />
        </label>
        {!p && (
          <label>
            Stock tracking
            <Select
              label="Stock tracking"
              options={["Counted", "Manual"]}
              value={mode}
              onChange={setMode}
            />
            <small>Set opening stock separately after saving.</small>
          </label>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Field
            label="Purchase ₹"
            type="decimal"
            value={purchase}
            onChange={cost}
          />
          <Field
            label="Wholesale ₹"
            type="decimal"
            value={wholesale}
            onChange={trade}
          />
          <Field
            label="Retail ₹"
            type="decimal"
            value={retail}
            onChange={sell}
          />
        </div>
        <small>Prices are optional. Use sample data only.</small>
        {error && <p role="alert">{error}</p>}
        <button disabled={!!exact || loading} className="btn primary">
          Save product
        </button>
      </form>
    </Dialog>
  );
}
function StockForm({
  product: p,
  close,
  save,
}: {
  product: Product;
  close: () => void;
  save: Props["save"];
}) {
  const s = p.stock;
  const [qty, setQty] = useState(
      s.mode === "Counted" ? String(s.qty ?? "") : "",
    ),
    [limit, setLimit] = useState(s.mode === "Counted" ? String(s.limit) : ""),
    [level, setLevel] = useState<string>(
      s.mode === "Manual" ? (s.level ?? "Choose level") : "",
    ),
    [reason, setReason] = useState(
      status(s) === "Unset" ? "Opening stock" : "",
    ),
    [error, fail] = useState("");
  return (
    <Dialog title="Update stock" close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason.trim()) return fail("Give a reason for this change.");
          if (s.mode === "Counted") {
            if (![qty, limit].every((v) => /^\d{1,7}$/.test(v)))
              return fail("Use whole numbers from 0 to 9999999.");
            save(
              { ...p, stock: { mode: s.mode, qty: +qty, limit: +limit } },
              reason.trim(),
            );
          } else {
            const choice = levels.find((l) => l === level);
            if (!choice) return fail("Choose a stock level.");
            save(
              { ...p, stock: { mode: s.mode, level: choice } },
              reason.trim(),
            );
          }
        }}
      >
        <Identity product={p} />
        {s.mode === "Counted" ? (
          <>
            <Field
              label="Current pieces"
              type="numeric"
              value={qty}
              onChange={setQty}
              required
            />
            <Field
              label="Low stock at or below"
              type="numeric"
              value={limit}
              onChange={setLimit}
              required
            />
          </>
        ) : (
          <label>
            Stock level
            <Select
              label="Stock level"
              options={["Choose level", ...levels]}
              value={level}
              onChange={setLevel}
            />
          </label>
        )}
        <Field label="Reason" value={reason} onChange={setReason} required />
        {error && <p role="alert">{error}</p>}
        <button className="btn primary">Save stock</button>
      </form>
    </Dialog>
  );
}
export function Details({
  product: p,
  close,
  edit,
  save,
  bill,
  changes,
}: {
  product: Product;
  close: () => void;
  edit: () => void;
  save: Props["save"];
  bill: () => void;
  changes: Store["changes"];
}) {
  const [adjust, setAdjust] = useState(false);
  const state = status(p.stock);
  return (
    <Dialog title="Product details" close={close}>
      <div className="stack">
        <div className="detail">
          <Photo product={p} />
          <h2>{p.name}</h2>
          <small>
            {p.sku} · {p.category}
          </small>
        </div>
        <div className="between">
          <span>{p.stock.mode} stock</span>
          <Badge product={p} />
        </div>
        {p.stock.mode === "Counted" && (
          <div className="between">
            Low stock threshold<b>{p.stock.limit} pcs</b>
          </div>
        )}
        {(["cost", "Wholesale", "Retail"] as const).map((k) => (
          <div key={k} className="between">
            {k === "cost" ? "Purchase" : k}
            <b>{money(p[k])}</b>
          </div>
        ))}
        {changes.length > 0 && (
          <small>Last adjustment · {changes[0].reason}</small>
        )}
        <div className="actions">
          <button className="btn" onClick={edit}>
            <Pencil />
            Edit
          </button>
          <button className="btn" onClick={() => setAdjust(true)}>
            <PackageOpen />
            {state === "Unset" ? "Set opening stock" : "Update stock"}
          </button>
        </div>
        <button
          disabled={state === "Unset" || state === "Out of stock"}
          className="btn primary"
          onClick={bill}
        >
          <Plus />
          Add to bill
        </button>
      </div>
      {adjust && (
        <StockForm
          product={p}
          close={() => setAdjust(false)}
          save={(p, r) => {
            setAdjust(false);
            save(p, r);
          }}
        />
      )}
    </Dialog>
  );
}
