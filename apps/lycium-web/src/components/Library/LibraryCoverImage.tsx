"use client";

import { useState, type ReactNode } from "react";

/** Preserve the surrounding cover layout when an asset cannot be delivered. */
export function LibraryCoverImage({ src, alt = "", className, fallback, lazy = true }: {
  src?: string;
  alt?: string;
  className?: string;
  fallback: ReactNode;
  lazy?: boolean;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  return src && failedSource !== src
    ? <img className={className} src={src} alt={alt} loading={lazy ? "lazy" : "eager"} onError={() => setFailedSource(src)} />
    : <>{fallback}</>;
}
