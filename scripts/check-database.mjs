// Only an ephemeral local fixture with stub authentication and storage.
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
import { createSandbox } from "./restore-local.mjs";
const db = new PGlite();
try {
  await createSandbox(db);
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
