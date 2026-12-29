import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

export function offlineShell(): Plugin {
  return {
    name: "aparts-offline-shell",
    apply: "build",
    writeBundle({ dir }, bundle) {
      if (!dir || !bundle["index.html"]) return;
      const urls = [
        "index.html",
        "manifest.webmanifest",
        "parts.png",
        "logo.svg",
        ...Object.keys(bundle).filter((file) =>
          /^assets\/.+\.(js|css|woff2?|png|svg)$/.test(file),
        ),
        ...["branding", "sample-photos"].flatMap((folder) =>
          readdirSync(join("public", folder))
            .filter((name) => /\.(png|svg|jpg|webp)$/.test(name))
            .map((name) => folder + "/" + name),
        ),
      ].sort();
      const template = readFileSync("scripts/worker.js", "utf8");
      const hash = createHash("sha256").update(template);
      for (const url of urls)
        hash.update(url).update(readFileSync(join(dir, url)));
      const entry = readFileSync(join(dir, "index.html"), "utf8").match(
        /<script[^>]+src="(\/assets\/[^"]+\.js)"/,
      )?.[1];
      if (!entry) throw Error("Missing app entry script");
      const worker = template
        .replace("__ENTRY__", entry)
        .replace("__VERSION__", hash.digest("hex").slice(0, 20))
        .replace("__FILES__", JSON.stringify(urls.map((url) => "/" + url)));
      writeFileSync(join(dir, "sw.js"), worker);
    },
  };
}
