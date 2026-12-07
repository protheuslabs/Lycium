import type { MetadataRoute } from "next";
import { TOOL_REGISTRY } from "../components/Tools/toolRegistry";

export const dynamic = "force-static";

const siteRoot = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://protheuslabs.github.io/Lycium").replace(/\/$/, "");
const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
const root = siteRoot.endsWith(basePath) ? siteRoot : `${siteRoot}${basePath}`;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${root}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${root}/about`, lastModified: now, changeFrequency: "monthly", priority: .5 },
    { url: `${root}/tools`, lastModified: now, changeFrequency: "monthly", priority: .8 },
    { url: `${root}/tools/graph/`, lastModified: now, changeFrequency: "monthly", priority: .9 },
    { url: `${root}/tools/graph/about/`, lastModified: now, changeFrequency: "monthly", priority: .7 },
    { url: `${root}/catalog`, lastModified: now, changeFrequency: "weekly", priority: .8 },
    { url: `${root}/catalog/courses`, lastModified: now, changeFrequency: "weekly", priority: .8 },
  ];
  const toolPages = TOOL_REGISTRY.map(tool => ({
    url: `${root}${tool.route.endsWith("/") ? tool.route : `${tool.route}/`}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: tool.id === "orvane" || tool.id === "flashcards" ? .8 : .6,
  }));
  const unique = new Map([...staticPages, ...toolPages].map(page => [page.url, page]));
  return [...unique.values()];
}
