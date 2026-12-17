import type { LibraryEdition } from "@lycium/contracts";
import { libraryAssetUrl } from "./libraryRepository";

export type ExternalDeliveryMode = "pdfjs_range" | "pdfjs_full" | "federated" | "torrent_gateway";
export type DocumentSourceKind = "managed" | "external_http" | "federated" | "torrent_gateway";

export type ResolvedDocumentSource = {
  kind: DocumentSourceKind;
  url: string;
  format: "pdf" | "epub";
  provider: string;
  disableRange?: boolean;
  licenseName?: string;
  fileSizeBytes?: number;
  integrityHash?: string;
  lastVerifiedAt?: string;
  alternativeUrls?: string[];
};

export type ExternalDocumentMetadata = {
  url: string;
  deliveryMode?: ExternalDeliveryMode;
  format?: "pdf" | "epub";
  provider?: string;
  licenseName?: string;
  fileSizeBytes?: number;
  integrityHash?: string;
  lastVerifiedAt?: string;
  alternativeUrls?: string[];
};

function isLocalTorrentGatewayUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "http:" &&
      (url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.hostname === "[::1]") &&
      url.port === "8765" &&
      /^\/v1\/documents\/[a-z0-9-]+\.pdf$/i.test(url.pathname) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

/**
 * Resolves either a Lycium-managed document path or an authorized external HTTP/HTTPS
 * document source for an edition, without requiring local storage for external books.
 */
export function resolveEditionDocumentSource(
  edition: LibraryEdition & { externalSource?: ExternalDocumentMetadata },
): ResolvedDocumentSource | null {
  if (edition.externalSource?.deliveryMode === "torrent_gateway") {
    if (!isLocalTorrentGatewayUrl(edition.externalSource.url)) return null;
    return {
      kind: "torrent_gateway",
      url: edition.externalSource.url,
      format: "pdf",
      provider: "Local Library Gateway",
      licenseName: edition.externalSource.licenseName,
      fileSizeBytes: edition.externalSource.fileSizeBytes,
      integrityHash: edition.externalSource.integrityHash,
      lastVerifiedAt: edition.externalSource.lastVerifiedAt,
    };
  }

  if (edition.externalSource?.deliveryMode === "federated") {
    if (!/^https:\/\//i.test(edition.externalSource.url)) return null;
    return {
      kind: "federated",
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

  if (edition.externalSource?.url && /^https:\/\//i.test(edition.externalSource.url)) {
    return {
      kind: "external_http",
      url: edition.externalSource.url,
      format: edition.externalSource.format ?? "pdf",
      provider: edition.externalSource.provider ?? "External Host",
      disableRange: edition.externalSource.deliveryMode === "pdfjs_full",
      licenseName: edition.externalSource.licenseName,
      fileSizeBytes: edition.externalSource.fileSizeBytes,
      integrityHash: edition.externalSource.integrityHash,
      lastVerifiedAt: edition.externalSource.lastVerifiedAt,
      alternativeUrls: edition.externalSource.alternativeUrls,
    };
  }

  if (edition.originalDocumentPath) {
    const isExternalUrl = /^https:\/\//i.test(edition.originalDocumentPath);
    return {
      kind: isExternalUrl ? "external_http" : "managed",
      url: isExternalUrl ? edition.originalDocumentPath : libraryAssetUrl(edition.originalDocumentPath),
      format: /\.epub(?:[?#]|$)/i.test(edition.originalDocumentPath) ? "epub" : "pdf",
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

export function publicationReadingAvailability(editions: LibraryEdition[]): "Read in Lycium" | "Read at source" | "Details only" {
  let external = false;
  for (const edition of editions) {
    const source = resolveEditionDocumentSource(edition);
    if (hasNormalizedContent(edition) || (source && source.kind !== "federated")) return "Read in Lycium";
    if (source?.kind === "federated") external = true;
  }
  return external ? "Read at source" : "Details only";
}
