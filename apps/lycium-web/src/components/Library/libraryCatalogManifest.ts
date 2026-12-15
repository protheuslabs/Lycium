import type { LibraryCatalogManifest, LibraryEdition, LibraryPublication } from "@lycium/contracts";

export type LibraryCatalogData = {
  publications: LibraryPublication[];
  editionsByPublication: Record<string, LibraryEdition[]>;
};

/** Read the packaged public catalog when the remote Library service is unavailable. */
export async function loadLibraryCatalogManifest(): Promise<LibraryCatalogData> {
  const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
  const response = await fetch(`${basePath}/library-data/manifest.json`);
  if (!response.ok) throw new Error(`Library catalog unavailable (${response.status})`);
  const manifest = await response.json() as LibraryCatalogManifest;
  const publications = manifest.publications.filter((publication) => publication.status === "published");
  const editionsByPublication = Object.fromEntries(publications.map((publication) => [
    publication.id,
    manifest.editions.filter((edition) => edition.publicationId === publication.id),
  ]));
  return { publications, editionsByPublication };
}
