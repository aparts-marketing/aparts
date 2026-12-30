import type { Pending } from "../offline/store.ts";

export const tables =
  "profiles devices commands conflicts audit_log migration_runs categories field_defs products field_values photos costs inventory parties accounts purchases price_history purchase_lines freight receipts movements sales sale_lines returns return_lines damage_cases damage_actions payments ledger allocations customer_history".split(
    " ",
  );
export type Snapshot = {
  actor: string;
  created: string;
  sku: string;
  invoice: string;
  tables: Record<string, string>;
};
type Source = { project: string; actor: string; created: string };
export type Archive = Source &
  (
    | { kind: "cloud"; snapshot: Snapshot; photos: Record<string, string> }
    | { kind: "pending"; jobs: Pending[] }
  );
const encoder = new TextEncoder();
const header = encoder.encode("APARTS-37-v1\n");
export const limit = 48 * 1024 * 1024;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid APARTS backup.");
}
export function imageBytes(url: string) {
  requireValid(
    typeof url === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(url),
  );
  const raw = atob(url.slice(url.indexOf(",") + 1));
  requireValid(
    raw.length <= 2097152 &&
      ((url.startsWith("data:image/jpeg;") && raw.startsWith("\xff\xd8\xff")) ||
        (url.startsWith("data:image/png;") &&
          raw.startsWith("\x89PNG\r\n\x1a\n")) ||
        (url.startsWith("data:image/webp;") &&
          raw.startsWith("RIFF") &&
          raw.slice(8, 12) === "WEBP")),
  );
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
function path(s: string) {
  const [a, b, ...more] = s.split("/");
  requireValid(uuid.test(a) && uuid.test(b) && !more.length);
}
export function manifest(snapshot: Snapshot) {
  const counts: Record<string, number> = {};
  const keys: string[] = [];
  requireValid(
    Object.keys(snapshot.tables).length === tables.length &&
      /^\d+$/.test(snapshot.sku) &&
      /^\d+$/.test(snapshot.invoice),
  );
  for (const t of tables) {
    const rows = JSON.parse(snapshot.tables[t]);
    requireValid(Array.isArray(rows) && rows.every((r) => uuid.test(r?.id)));
    counts[t] = rows.length;
    if (t === "photos")
      for (const row of rows) {
        path(row.object_key);
        keys.push(row.object_key);
      }
    if (t === "profiles")
      requireValid(
        rows.some(
          (p) => p.id === snapshot.actor && p.role === "owner" && p.active,
        ),
      );
  }
  return {
    counts,
    keys,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
  };
}
export function validate(a: Archive) {
  requireValid(
    uuid.test(a.actor) &&
      typeof a.project === "string" &&
      a.project &&
      Number.isFinite(Date.parse(a.created)),
  );
  if (a.kind === "cloud") {
    requireValid(
      a.actor === a.snapshot.actor && a.created === a.snapshot.created,
    );
    const { keys } = manifest(a.snapshot);
    requireValid(keys.length === Object.keys(a.photos).length);
    for (const k of keys) imageBytes(a.photos[k]);
  } else {
    requireValid(
      a.kind === "pending" &&
        Array.isArray(a.jobs) &&
        a.jobs.length &&
        new Set(a.jobs.map((j) => j.id)).size === a.jobs.length,
    );
    for (const j of a.jobs) {
      requireValid(
        uuid.test(j.id) &&
          uuid.test(j.device) &&
          Number.isFinite(Date.parse(j.time)) &&
          typeof j.title === "string" &&
          ["catalog", "stock", "count", "sale"].includes(j.kind) &&
          j.input?.values &&
          typeof j.input.values === "object",
      );
      const v = j.input.values;
      if (j.kind === "sale")
        requireValid(
          Array.isArray(v.lines) &&
            v.lines.length &&
            v.lines.every(
              (l) =>
                uuid.test(l.product_id) && Number.isInteger(l.qty) && l.qty > 0,
            ),
        );
      else if (j.kind !== "catalog" || j.input.product)
        requireValid(uuid.test(j.input.product ?? ""));
      if (j.kind === "catalog") {
        requireValid(
          Array.isArray(v.photos) &&
            v.photos.length &&
            typeof v.name === "string",
        );
        v.photos.forEach(path);
        if (!j.input.product)
          requireValid(v.photos[0] === a.actor + "/" + j.id);
      }
      for (const [k, url] of Object.entries(j.files ?? {})) {
        path(k);
        requireValid(
          j.kind === "catalog" &&
            k.startsWith(a.actor + "/") &&
            Array.isArray(v.photos) &&
            v.photos.includes(k),
        );
        imageBytes(url);
      }
    }
  }
}
async function key(pass: string, salt: Uint8Array<ArrayBuffer>) {
  requireValid(pass.length >= 12);
  const base = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(a: Archive, pass: string) {
  validate(a);
  const plain = encoder.encode(JSON.stringify(a));
  if (plain.length + header.length + 44 > limit)
    throw Error("Backup exceeds the 48 MB device limit.");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: header },
    await key(pass, salt),
    plain,
  );
  return new Blob([header, salt, iv, cipher], {
    type: "application/octet-stream",
  });
}
export async function unseal(file: Blob, pass: string) {
  requireValid(file.size <= limit && file.size > header.length + 44);
  const bytes = new Uint8Array(await file.arrayBuffer());
  requireValid(header.every((n, i) => bytes[i] === n));
  const start = header.length;
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: bytes.slice(start + 16, start + 28),
      additionalData: header,
    },
    await key(pass, bytes.slice(start, start + 16)),
    bytes.slice(start + 28),
  );
  const a: Archive = JSON.parse(new TextDecoder().decode(plain));
  validate(a);
  return a;
}
