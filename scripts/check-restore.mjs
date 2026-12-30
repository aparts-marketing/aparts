import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createSandbox, restore } from "./restore-local.mjs";
import { seal, unseal, manifest, tables } from "../src/backup/archive.ts";
const source = new PGlite();
let file;
const pass = "example-only password";
try {
  await createSandbox(source);
  const fixture = await readFile(
    new URL("../supabase/tests/sync.sql", import.meta.url),
    "utf8",
  );
  await source.exec(fixture.replace("rollback;", "commit;"));
  const launch = await readFile(
    new URL("../supabase/launch-review.sql", import.meta.url),
    "utf8",
  );
  await source.exec("begin");
  try {
    await source.exec(`
      insert into public.categories(name) values ('tt');
      update public.products set sku='AP-1007',
        category_id=(select id from public.categories where name='tt')
        where name='Fan';
    `);
    const { rows } = await source.query(launch);
    assert.equal(rows.length, 5);
    const sample = rows.find((row) => row.item === "AP-1007");
    assert.equal(sample.threshold, 1);
    assert.match(sample.history, /Sale/);
    assert.equal(rows.find((row) => row.item === "AP-1008").status, "Missing");
    assert.match(
      rows.find((row) => row.item === "Category tt").history,
      /^Products 1,/,
    );
    console.log("Launch review passed");
  } finally {
    await source.exec("rollback");
  }
  const actor = "00000000-0000-4000-8000-000000000001";
  await source.exec(
    `set request.jwt.claim.sub='${actor}'; set role authenticated;`,
  );
  const snapshot = (
    await source.query("select public.owner_archive() as archive")
  ).rows[0].archive;
  assert.equal(Object.keys(snapshot.tables).length, 31);
  const { keys, counts } = manifest(snapshot);
  assert.equal(counts.sales, 1);
  assert.equal(keys.length, 1);
  const jpg = await readFile(
    new URL("../public/sample-photos/ap-1001-1-full.jpg", import.meta.url),
  );
  const a = {
    kind: "cloud",
    snapshot,
    actor,
    project: "fixture",
    created: snapshot.created,
    photos: { [keys[0]]: "data:image/jpeg;base64," + jpg.toString("base64") },
  };
  file = await seal(a, pass);
  await assert.rejects(seal({ ...a, photos: {} }, pass));
  assert.equal(
    (
      await source.query(
        "select has_function_privilege('anon','public.owner_archive()','EXECUTE') as ok",
      )
    ).rows[0].ok,
    false,
  );
  await source.exec(
    "reset role; update public.profiles set role='admin';set role authenticated;",
  );
  await assert.rejects(
    source.query("select public.owner_archive()"),
    (e) => e.code === "42501",
  );
  await source.exec(
    "reset role; update public.profiles set role='owner',active=false;set role authenticated;",
  );
  await assert.rejects(
    source.query("select public.owner_archive()"),
    (e) => e.code === "42501",
  );
} finally {
  await source.close();
}
await assert.rejects(unseal(file, "incorrect phrase"));
const bytes = new Uint8Array(await file.arrayBuffer());
bytes[bytes.length - 1] ^= 1;
await assert.rejects(unseal(new Blob([bytes]), pass));
const report = await restore(await unseal(file, pass), process.argv[2]);
assert.equal(report.photos, 1);
assert.equal(Object.keys(report.counts).length, tables.length);
if (process.argv[2]) {
  const reopened = new PGlite(process.argv[2] + "/database");
  try {
    for (const t of tables)
      assert.equal(
        (await reopened.query("select count(*)::int as n from public." + t))
          .rows[0].n,
        report.counts[t],
      );
    assert.equal(
      (await reopened.query("select count(*)::int as n from storage.objects"))
        .rows[0].n,
      report.photos,
    );
  } finally {
    await reopened.close();
  }
}
console.log(
  "Isolated restore passed:",
  report.records,
  "records,",
  report.photos,
  "photo",
);
