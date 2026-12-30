import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Database, FileLock2, ShieldCheck } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { getSupabaseClient } from "../supabase/client";
import { useOffline } from "../offline/Offline";
import {
  limit,
  manifest,
  seal,
  unseal,
  type Archive,
  type Snapshot,
} from "./archive";

const card =
  "space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
const field =
  "mt-1 block w-full min-w-0 rounded-xl border border-slate-300 p-3 text-base";
const primary =
  "min-h-11 w-full rounded-xl bg-teal-700 px-3 font-semibold text-white disabled:opacity-50";
const date = (s: string) => new Date(s).toLocaleString("en-IN");
async function cloud(
  actor: string,
  project: string,
  progress: (s: string) => void,
): Promise<Archive> {
  const db = getSupabaseClient()!;
  const { data, error } = await db.rpc("owner_archive");
  if (error || data?.actor !== actor)
    throw Error("Check owner access, connection and Phase 37 setup.");
  const snapshot: Snapshot = data;
  const { keys } = manifest(snapshot);
  const photos: Record<string, string> = {};
  let size = JSON.stringify(snapshot).length;
  for (const [i, k] of keys.entries()) {
    progress("Copying photo " + (i + 1) + " of " + keys.length);
    const { data: blob, error } = await db.storage
      .from("aparts-products")
      .download(k);
    if (error || !blob)
      throw Error("A photo is unavailable. No partial backup was saved.");
    size += Math.ceil((blob.size * 4) / 3);
    if (size > limit) throw Error("Backup exceeds the 48 MB device limit.");
    photos[k] = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(Error("Photo read failed."));
      r.readAsDataURL(blob);
    });
  }
  return {
    kind: "cloud",
    created: snapshot.created,
    project,
    actor,
    snapshot,
    photos,
  };
}
function Summary({ archive: a }: { archive: Archive }) {
  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 font-bold text-teal-800">
        <ShieldCheck size={18} />{" "}
        {a.kind === "cloud" ? "Cloud records" : "Pending changes"}
      </h2>
      <p>{date(a.created)}</p>
      {a.kind === "cloud" ? (
        <>
          <p>
            {manifest(a.snapshot).total} records ·{" "}
            {Object.keys(a.photos).length}{" "}
            {Object.keys(a.photos).length === 1 ? "photo" : "photos"}
          </p>
          <details>
            <summary className="cursor-pointer py-2 font-semibold">
              Table counts
            </summary>
            {Object.entries(manifest(a.snapshot).counts).map(([k, n]) => (
              <div className="flex justify-between border-t py-1" key={k}>
                <span>{k}</span>
                {n}
              </div>
            ))}
          </details>
          <p>
            For isolated database recovery on a computer. This screen never
            replaces cloud records.
          </p>
        </>
      ) : (
        <>
          <p>
            {a.jobs.length} pending ·{" "}
            {a.jobs.reduce((n, j) => n + Object.keys(j.files ?? {}).length, 0)}{" "}
            photos
          </p>
          <ul className="max-h-52 overflow-auto">
            {a.jobs.map((j) => (
              <li className="border-t py-2" key={j.id}>
                {j.title} · {j.id.slice(0, 8)}
                <br />
                {date(j.time)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
export function LiveBackup() {
  const user = useAuth().session!.user;
  const live = useOffline()!;
  const [mode, change] = useState<"cloud" | "pending" | "verify">("cloud");
  const [busy, setBusy] = useState(false);
  const [notice, say] = useState("");
  const [error, fail] = useState("");
  const [preview, show] = useState<Archive>();
  const [url, link] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  if (user.role !== "owner") return <p>Owner access required.</p>;
  const actor = user.id,
    project = import.meta.env.VITE_SUPABASE_URL;
  const jobs = live.data?.queue ?? [];
  const checking = mode === "verify";
  function clear() {
    link("");
    show(undefined);
    say("");
    fail("");
  }
  return (
    <main className="mx-auto max-w-lg space-y-4 pb-24 text-sm text-slate-800 [overflow-wrap:anywhere]">
      <h1 className="flex items-center gap-2 text-xl font-bold">
        <Database size={21} /> Backup &amp; Restore
      </h1>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1">
        {(["cloud", "pending", "verify"] as const).map((m) => (
          <button
            key={m}
            disabled={busy}
            aria-pressed={mode === m}
            onClick={() => {
              clear();
              change(m);
            }}
            className={
              "min-h-11 rounded-lg font-semibold " +
              (mode === m ? "bg-white text-teal-800 shadow-sm" : "")
            }
          >
            {m === "cloud"
              ? "Cloud"
              : m === "pending"
                ? "Emergency"
                : "Restore"}
          </button>
        ))}
      </div>
      <form
        key={mode}
        className={card}
        onChange={() => {
          if (!busy) clear();
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const f = new FormData(e.currentTarget);
          const password = String(f.get("password"));
          clear();
          setBusy(true);
          try {
            if (checking) {
              const a = await unseal(f.get("file") as File, password);
              if (a.actor !== actor || a.project !== project) throw Error();
              show(a);
              say("File verified. No records changed.");
            } else {
              if (password !== f.get("repeat"))
                throw Error("Passphrases do not match.");
              say("Preparing encrypted file…");
              const a: Archive =
                mode === "cloud"
                  ? await cloud(actor, project, say)
                  : {
                      actor,
                      project,
                      kind: "pending",
                      created: new Date().toISOString(),
                      jobs,
                    };
              const file = await seal(a, password);
              link(URL.createObjectURL(file));
              show(a);
              say("Ready. Download and keep a copy outside this browser.");
            }
          } catch (e) {
            say("");
            fail(
              checking
                ? "Could not verify file. Check the passphrase, account, project and file integrity."
                : e instanceof Error
                  ? e.message
                  : "Backup failed.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="flex items-center gap-2 font-bold">
          <FileLock2 size={18} />
          {checking
            ? "Check a backup"
            : mode === "cloud"
              ? "Daily cloud backup"
              : "Save pending changes"}
        </h2>
        <p>
          {checking
            ? "Choose your own encrypted APARTS file to inspect before recovery."
            : mode === "cloud"
              ? "Includes posted records and attached product photos. Excludes sign-in credentials and unsynced work. Save daily after syncing."
              : "Only this owner's pending changes and their new photos on this device. Works offline."}
        </p>
        {!checking && (
          <Link to="/sync" className="block font-semibold text-teal-700">
            Sync Center · {jobs.length} pending →
          </Link>
        )}
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          {checking && (
            <label className="block">
              Backup file
              <input className={field} name="file" type="file" required />
            </label>
          )}
          <label className="block">
            Backup passphrase
            <input
              type="password"
              name="password"
              autoComplete={checking ? "current-password" : "new-password"}
              className={field}
              minLength={12}
              required
            />
          </label>
          {!checking && (
            <>
              <label className="block">
                Repeat passphrase
                <input
                  type="password"
                  name="repeat"
                  autoComplete="new-password"
                  className={field}
                  required
                />
              </label>
              <p>
                Use at least 12 characters. Store the passphrase separately. A
                lost passphrase cannot be recovered. File limit 48 MB.
              </p>
            </>
          )}
          <button
            className={primary}
            disabled={
              busy ||
              (mode === "cloud" && !live.isOnline) ||
              (mode === "pending" && !jobs.length)
            }
          >
            {checking
              ? "Verify file"
              : mode === "cloud" && !live.isOnline
                ? "Reconnect to back up"
                : "Create backup"}
          </button>
        </fieldset>
      </form>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {url && preview && (
        <a
          className={primary + " flex items-center justify-center"}
          href={url}
          download={
            "aparts-" +
            preview.kind +
            "-" +
            new Date(preview.created).toISOString().replace(/[:.]/g, "-") +
            ".aparts"
          }
        >
          Download encrypted file
        </a>
      )}
      {preview && <Summary archive={preview} />}
      {checking && preview?.kind === "pending" && (
        <section className={card}>
          <p>
            Prepare this device in{" "}
            <Link className="underline" to="/sync">
              Sync Center
            </Link>{" "}
            first. Finish existing changes and stop using the old device.
            Recovery sends pending records to the cloud.
          </p>
          <button
            className={primary}
            disabled={
              busy || live.busy || !live.data || !!jobs.length || !live.isOnline
            }
            onClick={async () => {
              if (
                !confirm(
                  "Restore and sync " +
                    preview.jobs.length +
                    " changes to this shop?",
                )
              )
                return;
              setBusy(true);
              fail("");
              try {
                await live.recover(preview.jobs);
                show(undefined);
                say("Recovery queued. Check Sync Center for confirmation.");
              } catch (e) {
                fail(e instanceof Error ? e.message : "Recovery failed.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Restore and sync
          </button>
        </section>
      )}
      {jobs.some((j) => j.recovered) && (
        <Link className="block font-semibold text-teal-700" to="/sync">
          Check recovery in Sync Center →
        </Link>
      )}
    </main>
  );
}
