// Only an ephemeral local fixture with stub authentication and storage.
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
import { createSandbox } from "./restore-local.mjs";
const db = new PGlite();
try {
  await createSandbox(db);
  const sql = await readFile(
    new URL("../supabase/readiness.sql", import.meta.url),
    "utf8",
  );
  async function review() {
    const { rows } = await db.query(sql);
    assert.equal(rows.length, 20);
    return rows
      .filter((row) => row.result !== "OK")
      .map((row) => row.check_name);
  }
  assert.deepEqual(await review(), ["02 Active owner"]);
  await db.exec(`begin;
  insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001');
  insert into public.profiles(id,role,active,display_name) select id,'owner',true,'Fixture' from auth.users;
  `);
  assert.deepEqual(await review(), []);
  await db.exec(
    "revoke execute on function public.owner_archive() from authenticated; alter table public.sales disable row level security;",
  );
  assert.deepEqual(await review(), [
    "01 Tables and access policies",
    "backup / owner_archive",
  ]);
  await db.exec("rollback");
  console.log("Readiness checks passed");
  const root = new URL("../supabase/tests/", import.meta.url);
  for (const file of (await readdir(root))
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    await db.exec(await readFile(new URL(file, root), "utf8"));
    console.log(file, "passed");
  }
} finally {
  await db.close();
}
