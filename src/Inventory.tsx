import { useState } from "react";
import {
  Package,
  CircleCheck,
  TriangleAlert,
  PackageX,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Ellipsis,
  ArrowDownUp,
  Plus,
  ReceiptText,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { categories, status, normalize, money, type Product } from "./model";
import { Badge, Dialog, Identity, Photo, SearchBox, Select, tones } from "./ui";
type Props = {
  products: Product[];
  open: (p: Product) => void;
  add: () => void;
  bill: () => void;
};
const stats = [
  "Total products",
  "In stock",
  "Low stock",
  "Out of stock",
] as const;
const icons = [Package, CircleCheck, TriangleAlert, PackageX];
export default function Inventory({ products, open, add, bill }: Props) {
  const [query, search] = useState(""),
    [category, setCategory] = useState("All categories"),
    [mode, setMode] = useState("All types"),
    [filter, setFilter] = useState<string>(stats[0]),
    [grid, setGrid] = useState(false),
    [filters, showFilters] = useState(false),
    [page, setPage] = useState(0),
    [sort, setSort] = useState("Default");
  const rows = products.filter(
    (p) =>
      (category === "All categories" || category === p.category) &&
      (mode === "All types" || mode === p.stock.mode) &&
      (filter === stats[0] || filter === status(p.stock)) &&
      normalize(p.name + " " + p.sku).includes(normalize(query)),
  );
  if (sort !== "Default")
    rows.sort((a, b) =>
      sort === "Product name"
        ? a.name.localeCompare(b.name)
        : (a.Retail ?? Infinity) - (b.Retail ?? Infinity),
    );
  const start =
    Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1)) * 10;
  const active =
    mode !== "All types" || sort !== "Default" || filter !== stats[0];
  function change(set: (s: string) => void) {
    return (s: string) => {
      set(s);
      setPage(0);
    };
  }
  function reset() {
    search("");
    setMode("All types");
    setCategory("All categories");
    setFilter(stats[0]);
    setSort("Default");
    setPage(0);
  }
  const categorySelect = (
    <Select
      label="Category"
      value={category}
      options={["All categories", ...categories]}
      onChange={change(setCategory)}
    />
  );
  return (
    <>
      <header>
        <h1>Inventory</h1>
        <div className="flex gap-3">
          <button className="btn desktop" onClick={bill}>
            <ReceiptText />
            New bill
          </button>
          <button className="btn primary" onClick={add}>
            <Plus />
            Add product
          </button>
        </div>
      </header>
      <div className="stats">
        {stats.map((label, i) => {
          const Icon = icons[i];
          return (
            <button
              key={label}
              aria-pressed={filter === label}
              className={i && filter === label ? "selected" : ""}
              onClick={() =>
                change(setFilter)(filter === label ? stats[0] : label)
              }
            >
              <span className={"tile " + tones[label]}>
                <Icon />
              </span>
              <span>
                {label}
                <b>
                  {i
                    ? products.filter((p) => status(p.stock) === label).length
                    : products.length}
                </b>
              </span>
            </button>
          );
        })}
      </div>
      <section className="panel catalog">
        <div className="toolbar">
          <SearchBox value={query} onChange={change(search)} />
          <div className="desktop">{categorySelect}</div>
          <button
            className={
              "btn " +
              (active || category !== "All categories" ? "selected" : "")
            }
            aria-label="Filters"
            onClick={() => showFilters(true)}
          >
            <SlidersHorizontal />
            <span className="desktop">Filters</span>
          </button>
          <div className="toggle desktop">
            <button
              aria-label="List view"
              aria-pressed={!grid}
              onClick={() => setGrid(false)}
            >
              <List />
            </button>
            <button
              aria-label="Grid view"
              aria-pressed={grid}
              onClick={() => setGrid(true)}
            >
              <LayoutGrid />
            </button>
          </div>
        </div>
        {filters && (
          <Dialog title="Filters" close={() => showFilters(false)}>
            <div className="stack">
              <label>Category{categorySelect}</label>
              <label>
                Stock status
                <Select
                  label="Stock status"
                  options={[...stats, "Unset"]}
                  value={filter}
                  onChange={change(setFilter)}
                />
              </label>
              <label>
                Tracking
                <Select
                  label="Tracking"
                  options={["All types", "Counted", "Manual"]}
                  value={mode}
                  onChange={change(setMode)}
                />
              </label>
              <label>
                Sort by
                <Select
                  label="Sort by"
                  value={sort}
                  options={["Default", "Product name", "Retail price"]}
                  onChange={change(setSort)}
                />
              </label>
              <div className="actions">
                <button className="btn" onClick={reset}>
                  Reset
                </button>
                <button
                  className="btn primary"
                  onClick={() => showFilters(false)}
                >
                  Show {rows.length} products
                </button>
              </div>
            </div>
          </Dialog>
        )}
        <div className={grid ? "cards" : "rows"}>
          <div className="columns heading">
            <button
              onClick={() =>
                change(setSort)(
                  sort === "Product name" ? "Default" : "Product name",
                )
              }
            >
              Product <ArrowDownUp size={14} />
            </button>
            <span>Category</span>
            <span>Stock level</span>
            <span>Purchase</span>
            <span>Wholesale</span>
            <span>Retail</span>
            <span />
          </div>
          {rows.slice(start, start + 10).map((p) => (
            <button
              className="columns item"
              key={p.sku}
              onClick={() => open(p)}
            >
              {grid && <Photo product={p} />}
              <Identity product={p} />
              <span className="category">{p.category}</span>
              <Badge product={p} />
              {(["cost", "Wholesale", "Retail"] as const).map((k) => (
                <span key={k} className={"price " + k}>
                  <small>{k === "cost" ? "Purchase" : k} </small>
                  {money(p[k])}
                </span>
              ))}
              <Ellipsis className="more" />
            </button>
          ))}
        </div>
        {!rows.length ? (
          <div className="empty">
            <Package />
            No matching products
            <button className="link" onClick={reset}>
              Clear filters
            </button>
          </div>
        ) : (
          <footer>
            <span>
              Showing {start + 1}–{Math.min(rows.length, start + 10)} of{" "}
              {rows.length} products
            </span>
            <div className="flex gap-2">
              <button
                className="btn"
                disabled={!start}
                aria-label="Previous page"
                onClick={() => setPage(start / 10 - 1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="btn"
                disabled={start + 10 >= rows.length}
                aria-label="Next page"
                onClick={() => setPage(start / 10 + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          </footer>
        )}
      </section>
    </>
  );
}
