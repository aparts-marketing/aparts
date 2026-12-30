// Node 24. This tool never connects to Supabase. Its only target is a new local database.
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir, mkdir, writeFile, stat } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  tables,
  manifest,
  validate,
  imageBytes,
  unseal,
  limit,
} from "../src/backup/archive.ts";

export async function createSandbox(db) {
  await db.exec(`create role anon; create role authenticated;
 create schema auth; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
 grant usage on schema auth to authenticated;
 create schema storage;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text,owner_id text,metadata jsonb);
 alter table storage.objects enable row level security;
 grant usage on schema storage to authenticated;
 grant select,insert on storage.objects to authenticated;`);
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const name of (await readdir(dir)).sort()) {
    if (name.endsWith(".sql") && name <= "20261230001100_backup.sql")
      await db.exec(await readFile(new URL(name, dir), "utf8"));
  }
}
export async function restore(archive, directory) {
  validate(archive);
  if (archive.kind !== "cloud") throw Error("Expected cloud backup");
  const { snapshot, photos } = archive;
  const { counts, keys, total } = manifest(snapshot);
  if (directory) await mkdir(directory, { mode: 0o700 });
  const db = new PGlite(directory ? join(directory, "database") : undefined);
  try {
    await createSandbox(db);
    await db.transaction(async (tx) => {
      await tx.query(
        "insert into auth.users select id from jsonb_to_recordset($1::jsonb) as p(id uuid)",
        [snapshot.tables.profiles],
      );
      for (const t of tables) {
        // Historical rows already include effects of posting. Preserve foreign keys and checks.
        await tx.exec(`alter table public.${t} disable trigger user`);
        await tx.query(
          `insert into public.${t} select * from jsonb_populate_recordset(null::public.${t},$1::jsonb)`,
          [snapshot.tables[t]],
        );
        await tx.exec(`alter table public.${t} enable trigger user`);
        const { rows } = await tx.query(
          `select count(*)::int as n, coalesce(jsonb_agg(r order by id),'[]'::jsonb) =
 (select coalesce(jsonb_agg(x order by x->>'id'),'[]'::jsonb) from jsonb_array_elements($1::jsonb) x) as matches from public.${t} r`,
          [snapshot.tables[t]],
        );
        if (rows[0].n !== counts[t] || !rows[0].matches)
          throw Error("Restore verification failed for " + t);
      }
      await tx.query(
        "select setval('aparts_private.product_sku',$1,false), setval('aparts_private.invoice_seq',$2,false)",
        [snapshot.sku, snapshot.invoice],
      );
      for (const key of keys) {
        const bytes = imageBytes(photos[key]);
        const meta = {
          size: bytes.length,
          mimetype: photos[key].split(";")[0].slice(5),
        };
        await tx.query(
          "insert into storage.objects values ('aparts-products',$1,$2,$3)",
          [key, key.split("/")[0], JSON.stringify(meta)],
        );
        if (directory) {
          const folder = join(directory, "photos", key.split("/")[0]);
          await mkdir(folder, { recursive: true, mode: 0o700 });
          const path = join(directory, "photos", key);
          await writeFile(path, bytes, { flag: "wx", mode: 0o600 });
          if (!(await readFile(path)).equals(bytes))
            throw Error("Photo verification failed");
        }
      }
    });
    const report = {
      created: archive.created,
      records: total,
      counts,
      photos: keys.length,
    };
    if (directory)
      await writeFile(
        join(directory, "verified.json"),
        JSON.stringify(report, null, 2),
        { flag: "wx", mode: 0o600 },
      );
    return report;
  } finally {
    await db.close();
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const [, , file, output] = process.argv;
    if (
      !file ||
      !process.env.APARTS_BACKUP_PASSWORD ||
      (await stat(file)).size > limit
    )
      throw Error();
    const archive = await unseal(
      new Blob([await readFile(file)]),
      process.env.APARTS_BACKUP_PASSWORD,
    );
    delete process.env.APARTS_BACKUP_PASSWORD;
    console.log(await restore(archive, output));
  } catch {
    console.error(
      "Restore failed. Check the file, password and target. Disregard any incomplete output.",
    );
    process.exitCode = 1;
  }
}
