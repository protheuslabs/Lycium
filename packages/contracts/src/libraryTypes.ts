export const LYCIUM_LIBRARY_CONTRACT_VERSION = "library-v1" as const;

export type LibraryLicense = {
  identifier: string;
  name: string;
  url?: string;
  attribution: string;
  exceptions?: Array<{ scope: string; license?: string; note: string }>;
};

type LibraryContentBlockMeta = { id: string; sourcePage?: number; note?: string; withheld?: boolean; license?: LibraryLicense };
export type LibraryStructuredListItem = { text: string; children?: LibraryStructuredListItem[]; childrenOrdered?: boolean };
export type LibraryExerciseQuestion = { label: string; text: string; children?: LibraryExerciseQuestion[] };
export type LibraryContentBlock =
  | (LibraryContentBlockMeta & { type: "paragraph" | "heading" | "list" | "equation" | "definition" | "worked-example" | "solution" | "learning-objectives" | "generic"; text?: string; html?: string; level?: number; items?: string[]; structuredItems?: LibraryStructuredListItem[]; ordered?: boolean; attribution?: string })
  | (LibraryContentBlockMeta & { type: "exercise"; text?: string; label?: string; questions?: LibraryExerciseQuestion[] })
  | (LibraryContentBlockMeta & { type: "figure"; assetId?: string; caption?: string; alt?: string; attribution?: string })
  | (LibraryContentBlockMeta & { type: "table"; caption?: string; headers?: string[]; rows: string[][]; sourceText?: string; attribution?: string });

export type LibraryContentNode = {
  id: string;
  stableAnchor: string;
  title: string;
  kind: "part" | "chapter" | "section" | "subsection" | "front-matter" | "back-matter";
  /** Physical, one-based page in the original publication artifact, when known. */
  sourcePage?: number;
  sourceUrl?: string;
  contentPath?: string;
  attribution?: string;
  license?: LibraryLicense;
  children?: LibraryContentNode[];
  blocks?: LibraryContentBlock[];
};

export type LibraryAsset = {
  id: string;
  contentNodeId?: string;
  path: string;
  mediaType: string;
  sha256: string;
  alt?: string;
  caption?: string;
  attribution: string;
  license: LibraryLicense;
};

export type LibraryPassage = { id: string; contentNodeId: string; stableAnchor: string; text: string; status?: "withheld"; sourcePage?: number; sourceUrl: string; attribution: string; license: LibraryLicense };

export type LibraryEdition = {
  id: string;
  publicationId: string;
  version: string;
  publishedAt?: string;
  importedAt?: string;
  sourceUrl: string;
  sourceArtifactSha256?: string;
  sourceArtifactName?: string;
  status?: "draft" | "published" | "restricted";
  originalDocumentRedistributable?: boolean;
  extractionRevision?: number;
  path?: string;
  originalDocumentPath?: string;
  externalSource?: {
    url: string;
    format?: "pdf" | "epub";
    provider?: string;
    licenseName?: string;
    fileSizeBytes?: number;
    integrityHash?: string;
    lastVerifiedAt?: string;
    alternativeUrls?: string[];
  };
  language: string;
  academicLevel?: string;
  content: LibraryContentNode[];
  passages?: LibraryPassage[];
  assets: LibraryAsset[];
  searchIndexPath?: string;
  importReport: { status: "complete" | "partial" | "needs-review"; nodeCount: number; passageCount: number; assetCount: number; sourcePageCount?: number; textPageCount?: number; excludedContentsPageCount?: number; figureCaptionCount?: number; withheldContentBlockCount?: number; warnings: string[] };
};

export type LibraryPublication = {
  id: string;
  status?: "draft" | "published" | "restricted";
  title: string;
  subtitle?: string;
  description?: string;
  publicationType?: string;
  authors: string[];
  editors?: string[];
  publisher: string;
  publishedAt?: string;
  subjects: string[];
  tags?: string[];
  language: string;
  academicLevel?: string;
  sourceUrl: string;
  coverAssetId?: string;
  license: LibraryLicense;
  editionIds: string[];
  isbn?: string;
  externalIdentifiers?: Array<{ scheme: string; value: string }>;
};

export type LibraryCitation = { publicationId: string; editionId: string; nodeId: string; passageId?: string; sourcePage?: number; sourceUrl: string; attribution: string; license: LibraryLicense };

export type LibraryCatalogManifest = {
  contractVersion: typeof LYCIUM_LIBRARY_CONTRACT_VERSION;
  publications: LibraryPublication[];
  editions: LibraryEdition[];
};
