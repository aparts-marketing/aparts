import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { getSupabaseClient } from "../supabase/client";
import {
  read,
  scope,
  open,
  download,
  append,
  acknowledge,
  type Pending,
  type Job,
  type Vault,
} from "./store";
import { deviceId } from "./device";

function useController() {
  const { session, isOnline } = useAuth();
  const { id, role } = session!.user;
  const key = scope({ id, role });
  const [enabled, enable] = useState<boolean>();
  const [data, set] = useState<Vault>();
  const [busy, working] = useState(false);
  const [error, warn] = useState("");
  const [space, storage] = useState("");
  const current = useRef<Vault | undefined>(undefined);
  const handle = useRef<Awaited<ReturnType<typeof open>> | undefined>(
    undefined,
  );
  const locked = useRef(false);
  // Cancel in-flight cache reads on logout, session expiry and role changes.
  const lifetime = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);

  const prepared = useRef(false);
  const failures = useRef(0);
  const [delay, retry] = useState(0);
  const [blocked, deny] = useState(false);
  const [stale, reload] = useState(false);
  const persist = useCallback(async (v: Vault) => {
    lifetime.current.signal.throwIfAborted();
    try {
      await handle.current!.write(v);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("Another tab"))
        reload(true);
      throw Error(
        "Local save failed. Check free space or reload after closing other tabs.",
      );
    }
    current.current = v;
    set(v);
  }, []);
  useEffect(() => {
    read(key)
      .then((row) => enable(!!row))
      .catch(() => {
        enable(false);
        warn("Browser storage unavailable.");
      });
  }, [key]);
  useEffect(() => {
    if (!navigator.storage?.estimate) return;
    navigator.storage
      .estimate()
      .then(({ usage, quota }) => {
        if (quota && usage != null)
          storage(
            Math.round(usage / 1048576) +
              " MB used of " +
              Math.round(quota / 1048576) +
              " MB" +
              (usage > quota * 0.85
                ? " · Low storage. Sync before continuing."
                : ""),
          );
      })
      .catch(() => {});
  }, [data]);
  const verify = useCallback(
    async (device: string) => {
      const args = { p_actor: id, p_role: role, p_device: device };
      const { data, error } = await getSupabaseClient()!.rpc(
        "verify_sync_device",
        args,
      );
      if (error?.code === "42501") {
        try {
          localStorage.removeItem(
            "aparts.validated." + import.meta.env.VITE_SUPABASE_URL,
          );
        } catch {}
        deny(true);
      }
      if (data !== true || error)
        throw Error(
          "Could not verify access. Check your connection and database setup.",
        );
      return args;
    },
    [id, role],
  );
  async function unlock(password: string) {
    if (locked.current) return;
    locked.current = true;
    working(true);
    warn("");
    try {
      const db = await open(key, password);
      handle.current = db;
      if (db.contents) {
        current.current = db.contents;
        set(db.contents);
      } else {
        if (enabled || !navigator.onLine) throw Error();
        await verify(deviceId(id));
        const snapshot = await download(
          role === "owner",
          lifetime.current.signal,
        );
        await persist({
          ...snapshot,
          synced: new Date().toISOString(),
          queue: [],
          recent: [],
        });
        prepared.current = true;
        enable(true);
        void navigator.storage?.persist?.().catch(() => {});
      }
    } catch {
      warn(
        enabled
          ? "Unable to unlock. Check your passphrase."
          : "Could not prepare. Check free space, connection and the Phase 36 migration.",
      );
    } finally {
      locked.current = false;
      working(false);
    }
  }
  const sync = useCallback(
    async (manual = false) => {
      if (
        !current.current ||
        locked.current ||
        !navigator.onLine ||
        blocked ||
        stale
      )
        return;

      locked.current = true;
      working(true);
      warn("");
      retry(0);
      try {
        const v = structuredClone(current.current);
        const db = getSupabaseClient()!;
        const device = deviceId(id);
        const identity = await verify(device);
        if (v.queue[0]?.blocked && !manual) return;
        while (v.queue.length) {
          lifetime.current.signal.throwIfAborted();
          const job = v.queue[0];
          if (job.device !== device) {
            if (!job.recovered || role !== "owner")
              throw Error("Original device ID missing. Contact the owner.");
            const { data: source, error } = await db
              .from("devices")
              .select("id")
              .eq("id", job.device)
              .eq("actor_id", id)
              .is("revoked_at", null)
              .maybeSingle();
            if (error || !source)
              throw Error(
                "Cannot verify the original device. Check access before retrying.",
              );
          }
          if (job.blocked && !manual) break;
          if (job.blocked && job.error === "Below cost") {
            if (!confirm("Confirm sale below current cost?")) return;
            job.input.values.acceptCost = true;
          } else if (
            job.blocked &&
            job.kind === "catalog" &&
            job.error === "Duplicate name"
          ) {
            if (role !== "owner") {
              warn("Contact the owner about this duplicate.");
              return;
            }
            const name = prompt(
              "Enter a unique product name",
              String(job.input.values.name),
            )?.trim();
            if (!name) return;
            job.input.values.name = name;
          } else if (
            job.blocked &&
            job.kind === "sale" &&
            job.error === "Stock status changed"
          ) {
            if (
              !confirm(
                "Keep the latest cloud stock status for all manual items on this bill?",
              )
            )
              return;
            for (const line of job.input.values.lines as {
              level: string | null;
            }[])
              line.level = null;
          } else if (
            job.blocked &&
            job.kind === "catalog" &&
            job.input.product
          ) {
            const { data: p, error } = await db
              .from("products")
              .select("name,sku,version,retail,wholesale,inventory(version)")
              .eq("id", job.input.product)
              .eq("archived", false)
              .single();
            if (error || !p)
              throw Error("Product unavailable. Contact the owner.");
            const a = job.input.values;
            const money = (n: unknown) =>
              typeof n === "number" ? "₹" + n / 100 : "unset";
            if (
              !confirm(
                p.sku +
                  " · Cloud: " +
                  p.name +
                  " " +
                  money(p.retail) +
                  " / " +
                  money(p.wholesale) +
                  " → Device: " +
                  a.name +
                  " " +
                  money(a.retail) +
                  " / " +
                  money(a.wholesale) +
                  ". Replace cloud details, including fields and photos, with this edit?",
              )
            )
              return;
            job.input.version = p.version;
            job.input.stockVersion = (
              p.inventory as unknown as { version: number }
            ).version;
          } else if (
            job.blocked &&
            (job.kind === "stock" || job.kind === "count")
          ) {
            const { data, error } = await db
              .from("inventory")
              .select("version,qty,level")
              .eq("product_id", job.input.product)
              .single();
            if (error || !data) throw Error("Check stock before retrying.");
            if (
              !confirm(
                "Cloud stock: " +
                  (data.qty ?? data.level ?? "unknown") +
                  ". Apply " +
                  (job.input.action ?? "count") +
                  " " +
                  (job.input.values.qty ?? job.input.values.level) +
                  "?",
              )
            )
              return;
            job.input.stockVersion = data.version;
            if (job.kind === "count") {
              const { data: p } = await db
                .from("products")
                .select("version")
                .eq("id", job.input.product)
                .single();
              if (!p) throw Error("Product unavailable.");
              job.input.version = p.version;
            }
          }
          manual = false;
          if (job.blocked) {
            delete job.blocked;
            delete job.error;
            await persist(structuredClone(v));
          }
          for (const [path, url] of Object.entries(job.files ?? {})) {
            const blob = await (await fetch(url)).blob();
            const { error } = await db.storage
              .from("aparts-products")
              .upload(path, blob, { contentType: blob.type, upsert: false });
            if (
              error &&
              error.status !== 409 &&
              String(error.statusCode) !== "409"
            )
              throw Error("Photo upload interrupted.");
          }
          lifetime.current.signal.throwIfAborted();
          const { data, error, status } = await db.rpc("sync_cloud_command", {
            ...identity,
            p_device: job.device,
            p_command: job.id,
            p_time: job.time,
            p_kind: job.kind,
            p_input: job.input,
          });
          if (data?.conflict) {
            job.blocked = true;
            job.error = data.conflict;
            await persist(v);
            return;
          }
          if (error || !data?.id) {
            if (error?.code === "42501") {
              job.blocked = true;
              job.error = "Access denied. Check permissions.";
              await persist(v);
              return;
            }
            if (
              status >= 400 &&
              status < 500 &&
              ![408, 429, 401].includes(status)
            ) {
              job.blocked = true;
              job.error =
                error?.code === "PT409"
                  ? error.message
                  : error?.code === "23505"
                    ? "Duplicate name"
                    : "Check record and permissions";
              await persist(v);
              return;
            }
            throw Error("Upload interrupted. Pending changes are retained.");
          }
          acknowledge(v, data);
          await persist(structuredClone(v));
        }
        if (!v.queue.length) {
          const snapshot = await download(
            role === "owner",
            lifetime.current.signal,
          );
          await persist({
            ...v,
            ...snapshot,
            synced: new Date().toISOString(),
          });
        }
        failures.current = 0;
      } catch (e) {
        warn(e instanceof Error ? e.message : "Sync interrupted.");
        retry(Math.min(300000, 5000 * 2 ** failures.current++));
      } finally {
        locked.current = false;
        working(false);
      }
    },
    [id, role, verify, persist, blocked, stale],
  );
  const ready = !!data;
  useEffect(() => {
    if (!ready || !isOnline) return;
    const run = () => {
      const v = current.current;
      if (
        !failures.current &&
        v &&
        (v.queue.length || Date.now() - Date.parse(v.synced) > 60000)
      )
        void sync();
    };
    if (prepared.current) prepared.current = false;
    else void sync();
    window.addEventListener("focus", run);
    const timer = setInterval(run, 300000);
    return () => {
      window.removeEventListener("focus", run);
      clearInterval(timer);
    };
  }, [sync, isOnline, ready]);
  useEffect(() => {
    if (delay && isOnline) {
      const t = setTimeout(() => void sync(), delay);
      return () => clearTimeout(t);
    }
  }, [delay, isOnline, sync]);
  async function recover(jobs: Pending[]) {
    if (
      role !== "owner" ||
      !navigator.onLine ||
      locked.current ||
      !current.current ||
      current.current.queue.length ||
      stale ||
      blocked ||
      !jobs.length
    )
      throw Error("Prepare this device and sync current changes first.");
    locked.current = true;
    try {
      await verify(deviceId(id));
      for (const source of new Set(jobs.map((j) => j.device))) {
        const { data, error } = await getSupabaseClient()!
          .from("devices")
          .select("id")
          .eq("id", source)
          .eq("actor_id", id)
          .is("revoked_at", null)
          .maybeSingle();
        if (error || !data)
          throw Error("The original device is unavailable or revoked.");
      }
      // Keep original IDs and input intact, including unresolved local dependencies.
      await persist({
        ...current.current,
        queue: jobs.map((j) => ({ ...j, recovered: true })),
      });
    } finally {
      locked.current = false;
    }
    void sync();
  }
  async function enqueue(job: Job) {
    if (
      locked.current ||
      !current.current ||
      !session ||
      Date.now() >= session.expiresAtMs
    )
      throw Error();
    locked.current = true;
    try {
      const v = structuredClone(current.current);
      append(v, {
        ...structuredClone(job),
        device: deviceId(id),
        time: new Date().toISOString(),
      });
      await persist(v);
    } finally {
      locked.current = false;
    }
    if (navigator.onLine) void sync();
  }
  return {
    enabled,
    data,
    unlock,
    sync,
    enqueue,
    recover,
    error,
    busy,
    space,
    blocked,
    stale,
    isOnline,
    cached: data && (!isOnline || data.queue.length) ? data : undefined,
  };
}
const Context = createContext<ReturnType<typeof useController> | null>(null);
export const useOffline = () => useContext(Context);
const panel =
  "rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm";
const button =
  "min-h-11 w-full rounded-xl bg-teal-700 px-4 font-semibold text-white disabled:opacity-50";
export function OfflineProvider({ children }: { children: ReactNode }) {
  const controller = useController();
  const { pathname } = useLocation();
  const { enabled, data, blocked, stale } = controller;
  const { signOut } = useAuth();
  if (enabled === undefined)
    return <p role="status">Checking device storage…</p>;
  return (
    <Context.Provider value={controller}>
      {blocked || stale || (enabled && !data) ? (
        <main className="mx-auto max-w-md p-5">
          {blocked || stale ? (
            <p role="alert">
              {blocked
                ? "Device access denied. Contact the shop owner."
                : "Another tab changed offline data. Close other tabs and reload."}
            </p>
          ) : (
            <OfflineCenter />
          )}
          <button className="my-5 underline" onClick={() => signOut()}>
            Sign out
          </button>
        </main>
      ) : pathname !== "/backup" && data?.queue.some((j) => j.recovered) ? (
        <main className="mx-auto max-w-md p-5">
          <p className="mb-4">
            Finishing recovery. Keep this device online. New entries are paused
            until recovery completes.
          </p>
          <OfflineCenter />
          <Link to="/backup">Backup &amp; Restore</Link>
          <button className="ml-5" onClick={() => signOut()}>
            Sign out
          </button>
        </main>
      ) : (
        children
      )}
    </Context.Provider>
  );
}
export function OfflineCenter() {
  const [mismatch, check] = useState(false);
  const { enabled, data, busy, error, space, isOnline, unlock, sync } =
    useOffline()!;
  return (
    <div className="mx-auto max-w-lg space-y-4 pb-24 text-sm text-slate-800 [overflow-wrap:anywhere]">
      <h1 className="text-xl font-bold">Sync Center</h1>
      {!data ? (
        <form
          className={panel}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const mismatch = !enabled && f.get("pass") !== f.get("repeat");
            check(mismatch);
            if (!mismatch) void unlock(String(f.get("pass")));
          }}
        >
          <h2 className="font-semibold">
            {enabled ? "Unlock offline data" : "Set up this device"}
          </h2>
          <p>
            {enabled
              ? "Enter your device passphrase to continue."
              : "Prepare inventory and stock changes for offline use. Owners can also bill existing customers or take full payment. Use a trusted device."}
          </p>
          <label className="block">
            Device passphrase
            <input
              required
              type="password"
              name="pass"
              autoComplete={enabled ? "current-password" : "new-password"}
              minLength={12}
              className="mt-2 w-full rounded-xl border p-3 text-base"
            />
          </label>
          {!enabled && (
            <label className="block">
              Repeat passphrase
              <input
                className="mt-2 w-full rounded-xl border p-3 text-base"
                required
                type="password"
                name="repeat"
                autoComplete="new-password"
              />
            </label>
          )}
          {mismatch && <p role="alert">Passphrases do not match.</p>}
          {!enabled && (
            <p>
              Use at least 12 characters. Keep it safe. Losing it or clearing
              browser data can permanently lose pending changes. Reconnect
              before your session expires.
            </p>
          )}
          <button className={button} disabled={busy || (!enabled && !isOnline)}>
            {enabled ? "Unlock" : "Prepare offline data"}
          </button>
        </form>
      ) : (
        <>
          <section className={panel}>
            <p className="text-xs font-semibold uppercase text-teal-700">
              {isOnline ? "Online" : "Offline"} · {data.products.length}{" "}
              products
            </p>
            <h2 className="text-2xl font-bold">{data.queue.length} pending</h2>
            <p>
              Last refresh · {new Date(data.synced).toLocaleString("en-IN")}
            </p>
            <button
              className={button}
              disabled={busy || !isOnline}
              onClick={() => void sync(true)}
            >
              {busy
                ? "Syncing…"
                : data.queue[0]?.blocked
                  ? "Review and retry"
                  : "Sync now"}
            </button>
            <div className="flex justify-between text-teal-700">
              <Link to="/inventory">Open inventory</Link>
              <Link to="/stock-adjustments">Stock adjustments</Link>
            </div>
          </section>
          {data.queue.map((q) => (
            <article className={panel} key={q.id}>
              <strong>{q.title}</strong>
              <p>
                {new Date(q.time).toLocaleString("en-IN")} · {q.id.slice(0, 8)}
              </p>
              <p className="text-amber-800">
                {q.error
                  ? "Needs review · " +
                    q.error +
                    " · Later changes are waiting."
                  : "Pending upload"}
              </p>
            </article>
          ))}
          {data.recent.length > 0 && (
            <section className={panel}>
              <h2 className="font-bold">Recently synced</h2>
              {data.recent.map((r) => (
                <p key={r.id}>
                  {r.title} · {r.result}
                </p>
              ))}
            </section>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <p className="text-xs">{space}</p>
    </div>
  );
}
