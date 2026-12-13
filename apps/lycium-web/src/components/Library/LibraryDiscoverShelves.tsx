import { ArrowRight } from "lucide-react";
import type { LibraryContentNode } from "@lycium/contracts";
import { resolveEditionDocumentSource } from "./documentSourceResolver";
import { libraryAssetUrl } from "./libraryRepository";
import { buildLibraryDiscoverShelves } from "./libraryCatalogShelves";

type Props = {
  publications: Parameters<typeof buildLibraryDiscoverShelves>[0];
  editionsByPublication: Parameters<typeof buildLibraryDiscoverShelves>[1];
  onOpenPublication: (publication: Props["publications"][number], edition: NonNullable<Props["editionsByPublication"][string]>[number], node?: LibraryContentNode) => void;
  onViewAll: (subject?: string) => void;
};

export function LibraryDiscoverShelves({ publications, editionsByPublication, onOpenPublication, onViewAll }: Props) {
  const shelves = buildLibraryDiscoverShelves(publications, editionsByPublication);
  if (!shelves.length) return null;

  return (
    <div className="library-discover-shelves" aria-label="Curated library collections">
      {shelves.map((shelf) => (
        <section className="library-discover-shelf" aria-labelledby={`library-shelf-${shelf.id}`} key={shelf.id}>
          <div className="library-section-heading">
            <h2 id={`library-shelf-${shelf.id}`}>{shelf.title}</h2>
            <button type="button" onClick={() => onViewAll(shelf.subject)} aria-label={`View all publications${shelf.subject ? ` in ${shelf.subject}` : ""}`}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          <div className="library-discover-books">
            {shelf.books.map(({ publication, edition }) => {
              const cover = publication.coverAssetId
                ? edition.assets.find((asset) => asset.id === publication.coverAssetId)
                : undefined;
              const subject = publication.subjects[0] ?? "Lycium Library";
              const tone = /chemistry/i.test(subject)
                ? "tone-chemistry"
                : /education|library science/i.test(subject)
                  ? "tone-education"
                  : /mathematics/i.test(subject)
                    ? "tone-mathematics"
                    : "tone-reference";
              const authors = publication.authors.length > 2
                ? `${publication.authors.slice(0, 2).join(", ")} et al.`
                : publication.authors.join(", ");
              const source = resolveEditionDocumentSource(edition);
              const availability = source?.kind === "federated" ? "Read at source" : source ? "Read in Lycium" : "Digital text";

              return (
                <article className="library-discover-book" key={publication.id}>
                  <button
                    type="button"
                    className="library-discover-book-open"
                    onClick={() => onOpenPublication(publication, edition)}
                    aria-label={`Open ${publication.title}${authors ? `, by ${authors}` : ""}`}
                  >
                    <div className={`library-book-cover library-discover-cover ${cover ? "has-cover-image" : `is-fallback ${tone}`}`}>
                      {cover ? <img src={libraryAssetUrl(cover.path)} alt="" loading="lazy" /> : (
                        <>
                          <span className="library-cover-subject">{subject}</span>
                          <span className="library-cover-rings" aria-hidden="true"><i /><i /><i /></span>
                          <strong className="library-cover-title">{publication.title}</strong>
                          <small>{publication.publisher}</small>
                        </>
                      )}
                    </div>
                    <strong className="library-discover-book-title">{publication.title}</strong>
                    <span className="library-discover-book-author">{authors || publication.publisher}</span>
                    <span className="library-discover-availability">{availability}</span>
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
