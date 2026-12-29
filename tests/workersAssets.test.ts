import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("Workers preparation preserves Pages rewrite and built assets", () => {
  const dir = mkdtempSync(join(tmpdir(), "aparts-workers-"));
  const script = fileURLToPath(
    new URL("../scripts/prepareWorkersAssets.mjs", import.meta.url),
  );
  const run = () => spawnSync(process.execPath, [script], { cwd: dir });
  try {
    mkdirSync(join(dir, "public"));
    mkdirSync(join(dir, "dist"));
    writeFileSync(join(dir, "public/_redirects"), "/* /index.html 200\n");
    writeFileSync(join(dir, "dist/_redirects"), "/* /index.html 200\n");
    writeFileSync(join(dir, "dist/index.html"), "<html></html>");
    writeFileSync(join(dir, "dist/example.js"), "");
    assert.equal(run().status, 0);
    assert.equal(existsSync(join(dir, "dist/_redirects")), false);
    assert.equal(existsSync(join(dir, "public/_redirects")), true);
    assert.equal(existsSync(join(dir, "dist/index.html")), true);
    assert.equal(existsSync(join(dir, "dist/example.js")), true);
    assert.equal(run().status, 0);
    rmSync(join(dir, "dist/index.html"));
    assert.notEqual(run().status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
