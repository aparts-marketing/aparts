import { useState } from "react";
import { createRoot } from "react-dom/client";
import Dexie from "dexie";
import {
  Package,
  ReceiptText,
  History as HistoryIcon,
  Users,
  FlaskConical,
  ChevronRight,
  UserRound,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import {
  seed,
  newLine,
  complete,
  saveProduct,
  type Store,
  type Product,
  type Sale,
} from "./model";
import Inventory from "./Inventory";
import { Billing, History, Receipt } from "./Billing";
import { Details, ProductForm } from "./Product";
import { Dialog } from "./ui";

const db = new Dexie("aparts-prototype");
db.version(1).stores({ demo: "id" });
const table = db.table<{ id: string; revision: number; data: Store }, string>(
  "demo",
);
let revision = 0;
let queue = Promise.resolve();
function persist(data: Store) {
  // Serialize rapid draft edits. Refuse to replace a newer tab's work.
  const task = queue.then(async () => {
    const next = revision + 1;
    await db.transaction("rw", table, async () => {
      if (((await table.get("owner"))?.revision ?? 0) !== revision)
        throw Error("Another tab changed this demo. Reload to use its data.");
      await table.put({ id: "owner", revision: next, data });
    });
    revision = next;
  });
  queue = task.catch(() => {});
  return task;
}
const nav = ["Inventory", "Billing", "Sales history", "Customers"];
const icons = [Package, ReceiptText, HistoryIcon, Users];
function App({ initial }: { initial: Store }) {
  const [store, set] = useState(initial),
    [page, setPage] = useState(0),
    [modal, show] = useState(""),
    [sku, select] = useState(""),
    [sale, receipt] = useState<Sale>(),
    [error, fail] = useState(""),
    [busy, saving] = useState(false);
  const { products, draft, sales } = store;
  const product = products.find((p) => p.sku === sku);
  const close = () => show("");
  function go(i: number) {
    close();
    setPage(i);
    window.scrollTo(0, 0);
  }
  function view(p: Product) {
    select(p.sku);
    show("details");
  }
  function storageFailure(e: Error) {
    fail(
      e.message.startsWith("Another tab")
        ? e.message
        : "Unable to save on this device. Check browser storage and try again.",
    );
  }
  function update(next: Store) {
    set(next);
    persist(next).then(() => fail(""), storageFailure);
  }
  async function commit(next: Store, success: () => void) {
    if (busy) return;
    saving(true);
    try {
      await persist(next);
      set(next);
      fail("");
      success();
    } catch (e) {
      storageFailure(e as Error);
    } finally {
      saving(false);
    }
  }
  function save(p: Product, reason?: string) {
    commit(saveProduct(store, p, reason), () => view(p));
  }
  function add(p: Product) {
    const lines = draft.lines.some((l) => l.sku === p.sku)
      ? draft.lines.map((l) =>
          l.sku === p.sku ? { ...l, qty: String(Number(l.qty) + 1) } : l,
        )
      : [...draft.lines, newLine(p, draft.mode)];
    update({ ...store, draft: { ...draft, lines } });
    go(1);
  }
  function finish(confirmed: boolean) {
    const next = complete(store, draft.id, confirmed);
    commit(next, () => {
      go(2);
      receipt(next.sales[0]);
    });
  }
  return (
    <div inert={busy}>
      <aside>
        <div className="brand">
          <img src="/logo.svg" alt="" />
          <div>
            APARTS<small>Marketing</small>
          </div>
        </div>
        <nav>
          {nav.map((n, i) => {
            const Icon = icons[i];
            return (
              <button
                key={n}
                aria-current={page === i ? "page" : undefined}
                onClick={() => go(i)}
              >
                <Icon />
                <span>{n}</span>
                {i === 1 && draft.lines.length > 0 && (
                  <b>{draft.lines.length}</b>
                )}
              </button>
            );
          })}
        </nav>
        <button className="demo" onClick={() => show("demo")}>
          <FlaskConical />
          Sample data
          <ChevronRight className="desktop" />
        </button>
        <div className="profile desktop">
          <span>
            <UserRound />
          </span>
          <div>
            <strong>Shop owner</strong>
            <small>Owner</small>
          </div>
        </div>
      </aside>
      <main>
        {page === 0 ? (
          <Inventory
            products={products}
            open={view}
            add={() => {
              select("");
              show("form");
            }}
            bill={() => go(1)}
          />
        ) : page === 1 ? (
          <Billing
            products={products}
            draft={draft}
            update={(draft) => update({ ...store, draft })}
            add={add}
            finish={finish}
          />
        ) : (
          <History
            key={page}
            customers={page === 3}
            sales={sales}
            open={receipt}
            bill={() => go(1)}
          />
        )}
      </main>
      {modal === "form" && (
        <ProductForm
          product={product}
          products={products}
          view={view}
          close={product ? () => view(product) : close}
          save={save}
        />
      )}
      {modal === "details" && product && (
        <Details
          product={product}
          changes={store.changes.filter((c) => c.sku === sku)}
          close={close}
          bill={() => add(product)}
          edit={() => show("form")}
          save={save}
        />
      )}
      {modal === "demo" && (
        <Dialog title="Sample data" close={close}>
          <div className="stack">
            <p>
              This owner prototype saves sample products, photos and bills in
              this browser only. Use fictional details. No data is sent to a
              server.
            </p>
            <p>
              Resetting removes all local changes, bills and drafts and restores
              the 16 sample products.
            </p>
            <button className="btn" onClick={() => show("confirm")}>
              Reset sample data
            </button>
          </div>
        </Dialog>
      )}
      {modal === "confirm" && (
        <Dialog title="Discard all demo changes?" close={close}>
          <div className="actions">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={() =>
                commit(seed(), () => {
                  select("");
                  go(0);
                })
              }
            >
              Confirm reset
            </button>
          </div>
        </Dialog>
      )}
      {sale && <Receipt sale={sale} close={() => receipt(undefined)} />}
      {error && (
        <Dialog title="Changes not saved" close={() => fail("")}>
          <p role="alert">{error}</p>
        </Dialog>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
table
  .get("owner")
  .then((saved) => {
    revision = saved?.revision ?? 0;
    root.render(<App initial={saved?.data ?? seed()} />);
  })
  .catch(() =>
    root.render(
      <p role="alert">
        Enable browser storage and reload to open the sample inventory.
      </p>,
    ),
  );
