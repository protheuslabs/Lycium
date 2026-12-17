import type { LibraryCatalogManifest, LibraryEdition, LibraryPublication } from "@lycium/contracts";

export type LibraryCatalogData = {
  publications: LibraryPublication[];
  editionsByPublication: Record<string, LibraryEdition[]>;
};

let catalogRequest: Promise<LibraryCatalogData> | null = null;

/** Read the packaged public catalog when the remote Library service is unavailable. */
export function loadLibraryCatalogManifest(): Promise<LibraryCatalogData> {
  // Navigation, discovery and catalog can mount together. Share the immutable
  // static manifest request, but allow a failed request to be retried.
  if (!catalogRequest) {
    catalogRequest = fetchCatalogManifest().catch(error => {
      catalogRequest = null;
      throw error;
    });
  }
  return catalogRequest;
}

async function fetchCatalogManifest(): Promise<LibraryCatalogData> {
  const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  let manifest: LibraryCatalogManifest;
  try {
    const response = await fetch(`${basePath}/library-data/manifest.json`, { signal: controller.signal });
    if (!response.ok) throw new Error(`Library catalog unavailable (${response.status})`);
    manifest = await response.json() as LibraryCatalogManifest;
  } finally { clearTimeout(timeout); }
  const publications = manifest.publications.filter((publication) => publication.status === "published");
  const editionsByPublication: Record<string, LibraryEdition[]> = Object.fromEntries(publications.map(publication => [publication.id, []]));
  for (const edition of manifest.editions) {
    editionsByPublication[edition.publicationId]?.push(edition);
  }
  return { publications, editionsByPublication };
}
