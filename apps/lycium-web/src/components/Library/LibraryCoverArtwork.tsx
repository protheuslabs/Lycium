import { useState } from "react";
import { libraryAssetUrl } from "./libraryRepository";

type Props = {
  title: string;
  author?: string;
  subject?: string;
  assetPath?: string;
  className?: string;
};

export function LibraryCoverArtwork({ title, author, subject = "Lycium Library", assetPath, className = "" }: Props) {
  const [failedAssetPath, setFailedAssetPath] = useState<string | null>(null);
  const showImage = Boolean(assetPath) && failedAssetPath !== assetPath;
  const tone = /chemistry/i.test(subject)
    ? "tone-chemistry"
    : /education|library science/i.test(subject)
      ? "tone-education"
      : /mathematics/i.test(subject)
        ? "tone-mathematics"
        : "tone-reference";

  return (
    <div className={`library-book-cover ${className} ${showImage ? "has-cover-image" : `is-fallback ${tone}`}`} aria-hidden="true">
      {showImage && assetPath ? (
        <img
          src={libraryAssetUrl(assetPath)}
          alt=""
          loading="lazy"
          style={{ objectFit: "contain", objectPosition: "center" }}
          onError={() => setFailedAssetPath(assetPath)}
        />
      ) : (
        <>
          <span className="library-cover-subject">{subject}</span>
          <strong className="library-cover-title">{title}</strong>
          {author && <small>{author}</small>}
        </>
      )}
    </div>
  );
}
