import { defineConfig } from "astro/config";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// The public address: link previews, canonical links and the sitemap need it absolute.
// On Vercel it follows the project's production domain (the vercel.app address first, the own domain once
// it is connected); SITE_URL overrides it, and widmergmbh.ch (the planned own domain) is the fallback for local builds.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.SITE_URL || (vercel ? `https://${vercel}` : "https://widmergmbh.ch");

// Static output with relative asset URLs, so the built folder works from any path.
export default defineConfig({
  site,
  build: { format: "file", assets: "static", assetsPrefix: ".", inlineStylesheets: "always" },
  devToolbar: { enabled: false },
  // ponytail: with the relative prefix, Vite lists a lazy chunk's dependencies as "./static/x.js" but resolves
  // them from the importing chunk, which already sits in static/: the preloads 404. Strip the doubled folder.
  integrations: [{ name: "lazy-chunk-paths", hooks: { "astro:build:done": ({ dir }) => {
    const folder = new URL("static/", dir);
    for (const f of readdirSync(folder)) if (f.endsWith(".js")) {
      const file = new URL(f, folder), code = readFileSync(file, "utf8");
      if (code.includes('"./static/')) writeFileSync(file, code.replaceAll('"./static/', '"./'));
    }
  } } }],
});
