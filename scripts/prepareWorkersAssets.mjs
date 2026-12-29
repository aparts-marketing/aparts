import { accessSync, constants, rmSync } from "node:fs";

// Keep the Pages rewrite in public/; Workers provides SPA fallback itself.
accessSync("dist/index.html", constants.R_OK);
rmSync("dist/_redirects", { force: true });
