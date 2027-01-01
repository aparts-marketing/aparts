import { createHash } from "node:crypto";
import { cpSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

export function offlineShell(live = false): Plugin {
  return {
    name: "aparts-offline-shell",
    apply: "build",
    writeBundle({ dir }, bundle) {
      if (!dir || !bundle["index.html"]) return;
      // Include every dynamic route of the app, without installing standalone preview entry points.
      const scripts = new Set<string>();
      function include(file: string) {
        const chunk = bundle[file];
        if (!chunk || chunk.type !== "chunk" || scripts.has(file)) return;
        scripts.add(file);
        for (const dependency of [...chunk.imports, ...chunk.dynamicImports])
          include(dependency);
      }
      for (const chunk of Object.values(bundle)) {
        if (
          chunk.type === "chunk" &&
          chunk.isEntry &&
          chunk.facadeModuleId?.endsWith("/index.html")
        )
          include(chunk.fileName);
      }
      if (!scripts.size)
        throw Error("Cannot determine offline app dependencies");
      if (live)
        for (const file of [
          "branding",
          "parts",
          "logo.svg",
          "_headers",
          "_redirects",
          "manifest.webmanifest",
        ])
          cpSync(join("public", file), join(dir, file), { recursive: true });
      const urls = [
        "index.html",
        "manifest.webmanifest",
        ...(live ? [] : ["parts.png"]),
        "logo.svg",
        ...Object.keys(bundle).filter(
          (file) =>
            scripts.has(file) ||
            /^assets\/.+\.(css|woff2?|png|svg)$/.test(file),
        ),
        ...(live ? ["branding"] : ["branding", "sample-photos"]).flatMap(
          (folder) =>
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
