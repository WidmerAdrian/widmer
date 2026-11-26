import { defineConfig } from "astro/config";

// Static output with relative asset URLs, so the built folder works from any path.
export default defineConfig({
  site: "https://widmer-daemmungen.ch",
  build: { format: "file", assets: "static", assetsPrefix: ".", inlineStylesheets: "always" },
  devToolbar: { enabled: false },
});
