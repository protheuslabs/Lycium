"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Copy, ExternalLink, FolderPlus, Info, MoreHorizontal, Share2 } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";
import { readSavedLibraryPosition } from "./libraryReadingProgress";
import "./libraryPublicationActions.css";

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");

export function LibraryPublicationActions({ publication, edition, onRead }: { publication: LibraryPublication; edition?: LibraryEdition; onRead?: () => void }) {
  const [notice, setNotice] = useState("");
  const [hasPosition, setHasPosition] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    try {
      setHasPosition(Boolean(edition && readSavedLibraryPosition(localStorage.getItem(`lycium-library-position:v1:${publication.id}:${edition.id}`))));
    } catch { setHasPosition(false); }
  }, [publication.id, edition]);
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu || !menuPosition) return;
    const dismiss = (event: PointerEvent) => {
      if (menu.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    };
    const close = () => { if (menu.open) menu.open = false; };
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menuPosition]);
  const detailPath = `${basePath}/library/publication?publication=${encodeURIComponent(publication.id)}`;
  const source = edition ? resolveEditionDocumentSource(edition) : null;
  const internal = Boolean(edition && (hasNormalizedContent(edition) || (source && source.kind !== "federated")));
  const copy = async (value: string, message: string) => {
    try { await navigator.clipboard.writeText(value); setNotice(message); }
    catch { setNotice("Clipboard unavailable."); }
  };
  const copyCitation = () => {
    const year = publication.publishedAt?.match(/^\d{4}/)?.[0];
    const authors = publication.authors.join(", ") || publication.publisher;
    void copy(`${authors}. ${publication.title}. ${publication.publisher}${year ? `, ${year}` : ""}. ${publication.sourceUrl}`, "Citation copied.");
  };
  const share = async () => {
    const url = new URL(detailPath, window.location.origin).href;
    if (navigator.share) {
      try { await navigator.share({ title: publication.title, url }); } catch { /* Share dismissed. */ }
    } else await copy(url, "Link copied.");
  };
  return <details ref={menuRef} className="library-publication-menu" onKeyDown={event => {
    if (event.key === "Escape" && menuRef.current?.open) {
      event.preventDefault();
      menuRef.current.open = false;
      menuRef.current.querySelector("summary")?.focus();
    }
  }} onToggle={event => {
    if (!event.currentTarget.open) { setNotice(""); setMenuPosition(null); return; }
    const rect = event.currentTarget.querySelector("summary")?.getBoundingClientRect();
    if (!rect) return;
    const width = 190;
    const height = 260;
    setMenuPosition({ left: Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width)),
      top: rect.bottom + height > window.innerHeight ? Math.max(8, rect.top - height) : rect.bottom });
  }}>
    <summary aria-label={`More actions for ${publication.title}`} title="More actions"><MoreHorizontal size={16} /></summary>
    <div className="library-publication-menu-items" style={menuPosition ? { position: "fixed", top: menuPosition.top, left: menuPosition.left, right: "auto", width: 190 } : undefined}>
      {internal && onRead && <button type="button" onClick={() => { if (menuRef.current) menuRef.current.open = false; onRead(); }}><BookOpen size={15}/> {hasPosition ? "Continue reading" : "Read book"}</button>}
      {!internal && source?.kind === "federated" && <a href={source.url} target="_blank" rel="noopener noreferrer"><BookOpen size={15}/> Read at source</a>}
      <a href={detailPath}><Info size={15} /> Publication details</a>
      <a href={`${basePath}/library/collections?publication=${encodeURIComponent(publication.id)}`}><FolderPlus size={15} /> Add to collection</a>
      <button type="button" onClick={copyCitation}><Copy size={15} /> Copy citation</button>
      <button type="button" onClick={() => void share()}><Share2 size={15} /> Share</button>
      {/^https:\/\//i.test(publication.sourceUrl) && <a href={publication.sourceUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Original source</a>}
      <span role="status">{notice}</span>
    </div>
  </details>;
}
