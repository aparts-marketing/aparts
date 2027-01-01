import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Search,
  Plus,
  Check,
} from "lucide-react";
import parts from "./spareParts.json";

export type SparePart = (typeof parts)[number];
const sheetUrl = (index: number) =>
  index < 16 ? "/parts/one.png" : "/parts/two.png";
export async function referenceFile(part: SparePart) {
  if (part.photo) {
    const response = await fetch("/parts/" + part.code + ".webp");
    if (
      !response.ok ||
      !response.headers.get("Content-Type")?.includes("image/webp")
    )
      throw Error();
    return new File([await response.blob()], part.code + ".webp", {
      type: "image/webp",
    });
  }
  const sheet = new Image();
  sheet.src = sheetUrl(part.image);
  await sheet.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 480;
  const ctx = canvas.getContext("2d")!;
  const w = sheet.width / 4,
    h = sheet.height / 4;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 480, 480);
  ctx.drawImage(
    sheet,
    (part.image % 4) * w,
    Math.floor((part.image % 16) / 4) * h,
    w,
    h,
    24,
    0,
    432,
    432,
  );
  ctx.fillStyle = "#475569";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("AI illustration · Check actual part", 240, 462);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob) throw Error();
  return new File([blob], "reference.jpg", { type: blob.type });
}
export const cards = parts.flatMap((part) =>
  (part.sizes ? part.sizes.split(" ") : [""]).map((size) => ({ part, size })),
);
const categories = [
  "All categories",
  "Domestic Gas Stove",
  "High Pressure Gas Stove",
  "Pressure Cooker",
];
const label =
  "min-w-0 min-h-11 rounded-xl bg-white border border-slate-200 px-2 text-sm";
const nav =
  "grid size-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-teal-800 disabled:opacity-40";
const link =
  "inline-flex items-center gap-1 min-h-11 font-semibold text-teal-800";
function Reference({ part }: { part: SparePart }) {
  const [loaded, setLoaded] = useState(false);
  const x = part.image % 4,
    y = Math.floor((part.image % 16) / 4);
  return (
    <div className="relative grid place-items-center bg-white py-2">
      <div className="relative size-36 sm:size-52">
        <div
          aria-hidden={loaded}
          role="img"
          aria-label={part.family + " illustration"}
          className="absolute inset-0 bg-white bg-no-repeat"
          style={{
            backgroundImage: "url(" + sheetUrl(part.image) + ")",
            backgroundSize: "400% 400%",
            backgroundPosition: (x * 100) / 3 + "% " + (y * 100) / 3 + "%",
          }}
        />
        {part.photo && (
          <img
            referrerPolicy="no-referrer"
            src={"/parts/" + part.code + ".webp"}
            onLoad={() => setLoaded(true)}
            alt={part.name}
            className={
              "absolute inset-0 size-full bg-white object-contain " +
              (loaded ? "" : "opacity-0")
            }
          />
        )}
      </div>
      <span className="mt-1 text-xs text-slate-500">
        {loaded
          ? "BuyHawkins · Product photo"
          : "AI illustration · Reference only"}
      </span>
    </div>
  );
}
export type Selection = {
  query: string;
  cat: number;
  family: string;
  index: number;
};
export function PartBrowser({
  onReview,
  existing,
  initial,
}: {
  onReview: (part: SparePart, selection: Selection) => void;
  existing: (part: SparePart) => string | undefined;
  initial: Selection;
}) {
  const [query, search] = useState(initial.query);
  const [cat, choose] = useState(initial.cat);
  const [index, go] = useState(initial.index);
  const [family, filter] = useState(initial.family);
  const group = cards.filter(
    (c) => !cat || c.part.category === categories[cat],
  );
  const families = [...new Set(group.map((c) => c.part.family))].sort();
  const words = query
    .trim()
    .toLowerCase()
    .replace(/(\d)\s*(?:litres?|liters?|ltr|l)\b/g, "$1l")
    .split(/\s+/);
  const matches = group.filter(({ part: p, size }) => {
    const text = [
      p.name,
      p.family,
      p.category,
      size + "L",
      p.fit,
      p.family === "Gasket" ? "washer sealing ring" : "",
      p.family === "Vent weight" ? "whistle" : "",
      p.category === categories[2] ? "bhatti commercial" : "",
    ]
      .join(" ")
      .toLowerCase();
    return (
      (!family || p.family === family) &&
      words.every((w) =>
        size && /^\d+(?:\.\d+)?l$/.test(w)
          ? w === size + "l"
          : text.includes(w),
      )
    );
  });
  const pos = Math.min(Math.max(index, 0), Math.max(0, matches.length - 1));
  const card = matches[pos];
  const p = card?.part;
  const sku = p && existing(p);
  const clear = () => {
    choose(0);
    search("");
    filter("");
    go(0);
  };
  return (
    <div className="space-y-3 pb-8 text-sm text-slate-900 [overflow-wrap:anywhere]">
      <div className="flex items-center gap-3">
        <div>
          {" "}
          <p className="text-xs text-slate-600">
            {parts.length} parts · {cards.length} size &amp; model cards
          </p>
        </div>
        <button className={link + " ml-auto"} onClick={clear}>
          Reset
        </button>
      </div>
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2">
        <select
          aria-label="Appliance"
          className={label}
          value={cat}
          onChange={(e) => {
            choose(Number(e.target.value));
            filter("");
            go(0);
          }}
        >
          {categories.map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Part type"
          className={label}
          value={family}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        >
          <option value="">All parts</option>
          {families.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label className={label + " col-span-2 flex items-center gap-2"}>
          <Search size={18} className="text-slate-500" />
          <input
            type="search"
            className="min-w-0 flex-1 py-2 text-base"
            aria-label="Find a spare part"
            placeholder="Washer 5L, T35, burner…"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              go(0);
            }}
          />
        </label>
      </div>
      {!p ? (
        <div className="rounded-xl bg-white p-5">
          No matching parts.{" "}
          <button className={link} onClick={clear}>
            Show all
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <button
              className={nav}
              disabled={!pos}
              aria-label="Previous part"
              onClick={() => go(pos - 1)}
            >
              <ArrowLeft size={19} />
            </button>
            <select
              className={label + " flex-1 text-center"}
              aria-label="Jump to part"
              value={pos}
              onChange={(e) => go(+e.target.value)}
            >
              {matches.map(({ part, size }, i) => (
                <option key={i} value={i}>
                  {i + 1} / {matches.length} · {part.code || part.family}
                  {size ? " · " + size + " L" : ""}
                </option>
              ))}
            </select>
            <button
              className={nav}
              disabled={pos === matches.length - 1}
              aria-label="Next part"
              onClick={() => go(pos + 1)}
            >
              <ArrowRight size={19} />
            </button>
          </div>
          <article
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-2 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-900">
              <span>{p.category}</span>
              <span>{card.size ? card.size + " L" : p.family}</span>
            </div>
            <Reference key={p.name} part={p} />
            <div className="space-y-2 px-4 pb-3">
              <h2 className="text-lg font-bold leading-tight">{p.name}</h2>
              {p.sizes && (
                <p className="text-sm font-semibold text-teal-800">
                  Washer · {card.size} L lookup · Shared part {p.code}
                </p>
              )}
              <p>{p.fit}</p>
              {p.mrp > 0 && (
                <p className="text-xs text-slate-600">
                  Listed MRP ₹{p.mrp} · Dec 2026 · Check current price
                </p>
              )}
              <p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-950">
                <b>
                  {p.code
                    ? "Check fit"
                    : p.source
                      ? "Equipment reference"
                      : "Unverified template"}
                </b>{" "}
                · {p.check}
              </p>
              <div className="flex flex-wrap justify-between gap-x-2 text-xs">
                {p.source && (
                  <a
                    className={link}
                    href={p.source}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {p.code ? "Part listing" : "Appliance source"}{" "}
                    <ExternalLink size={13} />
                  </a>
                )}
                <a
                  className={link}
                  href={
                    "https://www.google.com/search?tbm=isch&q=" +
                    encodeURIComponent(
                      p.name + " " + p.category + " spare part India",
                    )
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Find photos <ExternalLink size={13} />
                </a>
              </div>
            </div>
          </article>
          <div className="sticky bottom-1 flex gap-2 rounded-xl bg-white p-1 shadow-md">
            <button
              className="min-h-12 rounded-xl px-4 font-semibold text-slate-700 disabled:opacity-40"
              disabled={pos + 1 === matches.length}
              onClick={() => go(pos + 1)}
            >
              Skip
            </button>
            <button
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 font-bold text-white disabled:bg-slate-600"
              disabled={!!sku}
              onClick={() => onReview(p, { query, cat, family, index: pos })}
            >
              {sku ? (
                <>
                  <Check size={18} />
                  In inventory · {sku}
                </>
              ) : (
                <>
                  <Plus size={18} />
                  Review &amp; add
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
