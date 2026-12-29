import { useOffline } from "../offline/Offline";
import { useEffect, useRef, useState } from "react";
import type { AuthSessionUser } from "../auth/authTypes";
import { MANUAL_STOCK_LEVELS } from "../home/stockAlerts";
import { deviceId } from "../inventory/CreateCloudProduct";
import { stockText, type Product } from "../inventory/CloudDetails";
import { getSupabaseClient } from "../supabase/client";
import type { StockManagementTab } from "./types";

export type Item = Pick<Product, "id" | "sku" | "name" | "inventory">;
export type Selection = {
  item: Item;
  damage?: { id: string; remaining: number };
};
export const field =
  "block w-full min-w-0 mt-1 min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal";
export const actions: Record<string, string> = {
  add: "Add pieces",
  remove: "Remove pieces",
  count: "Set physical count",
  status: "Update status",
  reconcile: "Reconcile",
  damage: "Record damage",
  repair: "Repair",
  scrap: "Scrap",
  send_back: "Return to supplier",
};

export function CloudStockForm({
  user,
  tab,
  selection,
  close,
  saved,
}: {
  user: AuthSessionUser;
  tab: StockManagementTab;
  selection: Selection;
  close: () => void;
  saved: (message: string) => void;
}) {
  const live = useOffline();
  const { item, damage } = selection;
  const stock = item.inventory!;
  const manual = stock.mode === "manual";
  const options = damage
    ? ["repair", "scrap", ...(user.role === "owner" ? ["send_back"] : [])]
    : tab === "damaged"
      ? ["damage"]
      : tab === "reconciliation"
        ? ["reconcile"]
        : manual
          ? ["status"]
          : stock.qty === null
            ? ["count"]
            : ["count", "add", "remove"];
  const [action, setAction] = useState(options[0]);
  const [qty, setQty] = useState("");
  const [level, setLevel] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const command = useRef(crypto.randomUUID());
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const physical = action === "count" || action === "reconcile";
  const keep = action === "scrap" || action === "send_back";
  const needQty = !manual || !!damage || action === "damage";
  const diff = physical
    ? Number(qty) - (stock.qty ?? 0)
    : keep
      ? 0
      : ["remove", "damage"].includes(action)
        ? -Number(qty)
        : Number(qty);
  const unchanged =
    (physical || action === "status") &&
    (manual ? level === stock.level : stock.qty !== null && diff === 0);
  const available = stock.qty;
  const missingCount = !manual && available === null && !physical && !keep;
  const excessive =
    !manual && available !== null && diff < 0 && available + diff < 0;
  return (
    <dialog
      ref={dialog}
      aria-label="Stock change"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      className="mx-auto mt-auto mb-0 sm:my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-b-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-slate-900 backdrop:bg-slate-900/50"
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || unchanged || excessive || missingCount) return;
          const data = new FormData(e.currentTarget);
          const reason = String(data.get("reason")).trim();
          if (!reason) {
            setError("Enter a reason.");
            return;
          }
          setBusy(true);
          setError("");
          try {
            if (live?.cached) {
              if (tab === "damaged") {
                setError("Reconnect and sync before recording damage.");
                return;
              }
              await live.enqueue({
                id: command.current,
                kind: "stock",
                title: item.sku + " · " + actions[action],
                input: {
                  product: item.id,
                  stockVersion: stock.version,
                  action,
                  values: {
                    reason,
                    qty: needQty ? Number(qty) : null,
                    level: manual && !keep ? level : null,
                  },
                },
              });
              saved(item.sku + " · Pending sync");
              return;
            }
            const { error } = await getSupabaseClient()!.rpc(
              "post_cloud_stock",
              {
                p_command: command.current,
                p_device: deviceId(user.id),
                p_time: new Date().toISOString(),
                p_product: item.id,
                p_version: stock.version,
                p_action: action,
                p_values: {
                  reason,
                  qty: needQty ? Number(qty) : null,
                  level: manual && !keep ? level : null,
                  case_id: damage?.id,
                  inspected: data.has("inspected"),
                },
              },
            );
            if (error) {
              setError(
                error.code === "PT409"
                  ? "Stock changed. Close and refresh before trying again."
                  : error.code === "42501"
                    ? "Access denied. Check your account permissions."
                    : error.code === "22023"
                      ? "Check the quantity, action and stock status."
                      : "Save not confirmed. Refresh and check movements.",
              );
              return;
            }
            void live?.sync();
            saved(item.sku + " · Stock saved");
          } catch {
            setError("Save not confirmed. Refresh and check movements.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="text-xs font-bold text-teal-700">{item.sku}</p>
        <h2 className="text-lg font-bold [overflow-wrap:anywhere]">
          {item.name}
        </h2>
        <p className="mb-4 text-sm">
          {stockText(item)}
          {damage && " · " + damage.remaining + " quarantined"}
        </p>
        <fieldset
          disabled={busy}
          className="grid min-w-0 gap-3 text-sm font-semibold"
        >
          {options.length > 1 ? (
            <label>
              Action
              <select
                className={field}
                value={action}
                onChange={(e) => {
                  setAction(e.target.value);
                  setQty("");
                  setError("");
                }}
              >
                {options.map((a) => (
                  <option key={a} value={a}>
                    {actions[a]}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <strong>{actions[action]}</strong>
          )}
          {needQty && (
            <label>
              {physical ? "Physical count" : "Quantity"}
              <input
                required
                className={field}
                type="number"
                inputMode="numeric"
                min={physical ? 0 : 1}
                max={damage?.remaining ?? 2147483647}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </label>
          )}
          {manual && !keep && (
            <label>
              New stock status
              <select
                required
                className={field}
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option value="">Select observed level</option>
                {MANUAL_STOCK_LEVELS.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
          )}
          {missingCount && (
            <p role="alert">Set a physical count in Adjustments first.</p>
          )}
          {!manual && available === null && keep && (
            <p>Sellable count stays unknown.</p>
          )}
          {!manual && (available !== null || physical) && qty && (
            <p className={excessive ? "text-red-700" : "text-teal-700"}>
              {excessive
                ? "Not enough sellable stock."
                : available === null
                  ? "New count · " + qty
                  : "Sellable stock · " +
                    available +
                    " → " +
                    (available + diff) +
                    " (" +
                    (diff > 0 ? "+" : "") +
                    diff +
                    ")"}
            </p>
          )}
          {action === "repair" && (
            <label className="flex gap-2 items-center min-h-11">
              <input
                type="checkbox"
                required
                name="inspected"
                className="size-5 shrink-0"
              />
              Inspected and ready for sale
            </label>
          )}
          {action === "send_back" && (
            <p>Dispatch only. No supplier credit will be issued.</p>
          )}
          <label>
            {action === "damage"
              ? "Cause"
              : action === "send_back"
                ? "Supplier and dispatch reference"
                : "Reason"}
            <input required className={field} name="reason" maxLength={240} />
          </label>
          {unchanged && (qty || level) && <p>No change to save.</p>}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              className="flex-1 rounded-xl bg-teal-700 text-white min-h-11 disabled:opacity-50"
              disabled={unchanged || excessive || missingCount}
            >
              {busy ? "Saving…" : "Save change"}
            </button>
            <button type="button" className="px-4 min-h-11" onClick={close}>
              Cancel
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
