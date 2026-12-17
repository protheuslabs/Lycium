import type { MetadataRoute } from "next";
import { isApplicationIndexable, isReleaseVisible } from "../releaseVisibility";
import { PLATFORM_RELEASE_CONFIG, landingPath } from "../platformReleasePolicy";
import { TOOL_REGISTRY } from "../components/Tools/toolRegistry";

export const dynamic = "force-static";

const siteRoot = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://protheuslabs.github.io/Lycium").replace(/\/$/, "");
const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
const root = siteRoot.endsWith(basePath) ? siteRoot : `${siteRoot}${basePath}`;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${root}${landingPath()}`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${root}/about`, lastModified: now, changeFrequency: "monthly", priority: .5 },
    ...(isReleaseVisible("tools") ? [{ url: `${root}/tools`, lastModified: now, changeFrequency: "monthly" as const, priority: .8 }] : []),
    ...(isReleaseVisible("courses") ? ["/catalog", "/catalog/courses"].map(path => ({ url: `${root}${path}`, lastModified: now, changeFrequency: "weekly" as const, priority: .8 })) : []),
    ...(["library", "practice", "assessments"] as const).filter(id => isReleaseVisible(id)).map(id => ({ url: `${root}/${id}`, lastModified: now, changeFrequency: "weekly" as const })),
  ];
  if (PLATFORM_RELEASE_CONFIG.profile === "current" && isApplicationIndexable("orvane")) staticPages.push({ url: `${root}/tools/graph/about/`, lastModified: now, changeFrequency: "monthly", priority: .7 });
  const toolPages = TOOL_REGISTRY.filter(tool => isApplicationIndexable(tool.id)).map(tool => ({
    url: `${root}${tool.route.endsWith("/") ? tool.route : `${tool.route}/`}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: tool.id === "orvane" || tool.id === "flashcards" ? .8 : .6,
  }));
  const unique = new Map([...staticPages, ...toolPages].map(page => [page.url, page]));
  return [...unique.values()];
}
