import type { LibraryEdition } from "@lycium/contracts";
import { libraryAssetUrl } from "./libraryRepository";

export type DocumentSourceKind = "managed" | "external_http";

export type ResolvedDocumentSource = {
  kind: DocumentSourceKind;
  url: string;
  format: "pdf" | "epub";
  provider: string;
  licenseName?: string;
  fileSizeBytes?: number;
  integrityHash?: string;
  lastVerifiedAt?: string;
  alternativeUrls?: string[];
};

export type ExternalDocumentMetadata = {
  url: string;
  format?: "pdf" | "epub";
  provider?: string;
  licenseName?: string;
  fileSizeBytes?: number;
  integrityHash?: string;
  lastVerifiedAt?: string;
  alternativeUrls?: string[];
};

/**
 * Resolves either a Lycium-managed document path or an authorized external HTTP/HTTPS
 * document source for an edition, without requiring local storage for external books.
 */
export function resolveEditionDocumentSource(
  edition: LibraryEdition & { externalSource?: ExternalDocumentMetadata },
): ResolvedDocumentSource | null {
  if (edition.externalSource?.url && /^https?:\/\//i.test(edition.externalSource.url)) {
    return {
      kind: "external_http",
      url: edition.externalSource.url,
      format: edition.externalSource.format ?? "pdf",
      provider: edition.externalSource.provider ?? "External Host",
      licenseName: edition.externalSource.licenseName,
      fileSizeBytes: edition.externalSource.fileSizeBytes,
      integrityHash: edition.externalSource.integrityHash,
      lastVerifiedAt: edition.externalSource.lastVerifiedAt,
      alternativeUrls: edition.externalSource.alternativeUrls,
    };
  }

  if (edition.originalDocumentPath) {
    const isExternalUrl = /^https?:\/\//i.test(edition.originalDocumentPath);
    return {
      kind: isExternalUrl ? "external_http" : "managed",
      url: isExternalUrl ? edition.originalDocumentPath : libraryAssetUrl(edition.originalDocumentPath),
      format: "pdf",
      provider: isExternalUrl ? "External Host" : "Lycium",
    };
  }

  return null;
}

export function hasNormalizedContent(edition: LibraryEdition): boolean {
  return (edition.content ?? []).some(
    (node) => Boolean(node.contentPath || node.blocks?.length || node.children?.some((c) => c.contentPath || c.blocks?.length)),
  );
}
