// The indexable pages: start and the four sectors (Impressum and Datenschutz are noindex)
import { SECTORS } from "../data/content.js";
export const GET = ({ site }) => {
  const urls = ["/", ...SECTORS.map((s) => `/${s.slug}`)].map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { "Content-Type": "application/xml" } });
};
