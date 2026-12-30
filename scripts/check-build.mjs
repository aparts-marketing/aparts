// Inspect the shipped entry and precache without loading credentials or running client scripts.
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
const dir = resolve(process.argv[2] ?? "dist");
const read = (name) => {
  const file = resolve(dir, "." + name);
  assert(file.startsWith(dir + sep));
  return readFileSync(file);
};
const html = read("/index.html").toString();
const entry = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(
  (match) => match[1],
);
const worker = read("/sw.js").toString();
const shell = JSON.parse(
  worker.match(/const files = new Set\((\[.*?\])\);/)[1],
);
assert(
  entry.length && entry.every((file) => shell.includes(file)),
  "Startup script missing from shell",
);
assert(shell.includes("/index.html"));
assert.equal(new Set(shell).size, shell.length);
for (const file of shell) {
  assert(
    /^\/(?:assets\/|branding\/|sample-photos\/|index\.html$|manifest\.webmanifest$|parts\.png$|logo\.svg$)/.test(
      file,
    ),
    file,
  );
  assert(!file.includes("?") && !file.includes("-preview-"), file);
  assert(read(file).length, file);
}
const metrics = (files) => ({
  files: files.length,
  bytes: files.reduce((n, path) => n + read(path).length, 0),
  gzip: files.reduce((n, path) => n + gzipSync(read(path)).length, 0),
});
console.table({ startupScripts: metrics(entry), offlineShell: metrics(shell) });
