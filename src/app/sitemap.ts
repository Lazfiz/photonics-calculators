import type { MetadataRoute } from "next";
import { SITE_URL as BASE_URL } from "../lib/site";
import { calculators, categories } from "../registry";

/**
 * Home, about, the category pages and every calculator (hidden ones too: they are public pages). No `lastModified`:
 * it was the build time for every URL, which tells crawlers every page changed on every deploy, and a Vercel build's
 * shallow clone has no per-file git dates to give instead. Google uses lastmod only when it is accurate.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE_URL}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${BASE_URL}/about`, changeFrequency: "weekly", priority: 0.8 },
    ...categories.map((category) => ({
      url: `${BASE_URL}/${category.id}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...calculators.map((calculator) => ({
      url: `${BASE_URL}${calculator.href}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
