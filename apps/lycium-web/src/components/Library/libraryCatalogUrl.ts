import type { CatalogFacets } from "./libraryCatalogFacets";

const facetKeys: (keyof CatalogFacets)[] = ["publicationType", "academicLevel", "language", "publisher", "author", "license", "format", "year", "availability"];

export function readCatalogUrl(params: URLSearchParams) {
  const facets: Partial<CatalogFacets> = {};
  for (const key of facetKeys) {
    const value = params.get(`filter_${key}`);
    if (value) facets[key] = value;
  }
  const sort = params.get("sort");
  const layout = params.get("layout");
  return {
    subject: params.get("subject") || "All subjects", facets,
    sort: sort === "author" || sort === "published" || sort === "recent" ? sort : "title",
    layout: layout === "list" || layout === "grid" ? layout : null,
  } as const;
}

export function writeCatalogUrl(params: URLSearchParams, subject: string, facets: CatalogFacets, sort: string, layout: string) {
  const next = new URLSearchParams(params);
  if (subject === "All subjects") next.delete("subject"); else next.set("subject", subject);
  for (const key of facetKeys) {
    if (facets[key]) next.set(`filter_${key}`, facets[key]); else next.delete(`filter_${key}`);
  }
  if (sort === "title") next.delete("sort"); else next.set("sort", sort);
  next.set("layout", layout);
  return next;
}
