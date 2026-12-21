import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { countSitemapPlaces, SITEMAP_PLACES_PER_FILE } from "@/server/services/placeService";

// Lists every sitemap file: /sitemap.xml holds the first 40,000 places, /sitemaps/N.xml the rest.
export const revalidate = 86400;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = siteUrl();
  const places = await countSitemapPlaces().catch(() => 0);
  const extra = Math.max(0, Math.ceil(places / SITEMAP_PLACES_PER_FILE) - 1);
  return {
    rules: [
      // Meta's AI crawlers loaded / and /nearby about 17,000 times a day, each built per request,
      // which used up Vercel's monthly transfer (December 2026). Link previews come from
      // facebookexternalhit, which stays allowed.
      { userAgent: ["meta-externalagent", "meta-webindexer"], disallow: "/" },
      // /nearby is built per request for the rider's position; no one arrives at it from a search.
      // Trip addresses (/?from=…) stay allowed: X and LinkedIn fetch link previews with bots that
      // obey robots.txt.
      { userAgent: "*", allow: "/", disallow: ["/api/", "/nearby"] },
    ],
    sitemap: [
      `${base}/sitemap.xml`,
      ...Array.from({ length: extra }, (_, i) => `${base}/sitemaps/${i + 1}.xml`),
    ],
  };
}
