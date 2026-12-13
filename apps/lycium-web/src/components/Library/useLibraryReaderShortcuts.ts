import { useEffect, type RefObject } from "react";
import type { LibraryContentNode } from "@lycium/contracts";
import type { NormalizedReadingPreferences } from "./libraryPreferences";

type ReaderShortcutsOptions = {
  bookmarksOpen: boolean;
  boundedReadingNodes: LibraryContentNode[];
  handlePdfPageChange: (page: number) => void;
  isFullscreen: boolean;
  pdfPageNumber: number;
  prefsOpen: boolean;
  readerOpen: boolean;
  readingMode: "normalized" | "original";
  readingPrefs: NormalizedReadingPreferences;
  sectionId: string;
  setBookmarksOpen: (open: boolean) => void;
  setPrefsOpen: (open: boolean) => void;
  toggleFullscreen: () => Promise<void>;
  readerSearchInputRef: RefObject<HTMLInputElement | null>;
  updateReadingPrefs: (patch: Partial<NormalizedReadingPreferences>) => void;
  openNode: (node: LibraryContentNode) => void;
};

export function useLibraryReaderShortcuts({
    bookmarksOpen, boundedReadingNodes, handlePdfPageChange, isFullscreen, pdfPageNumber, prefsOpen,
    readerOpen, readingMode, readingPrefs, sectionId, setBookmarksOpen, setPrefsOpen,
    toggleFullscreen, readerSearchInputRef, updateReadingPrefs, openNode,
}: ReaderShortcutsOptions) {
  useEffect(() => {
    if (!readerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        if (event.key === "Escape") target.blur();
        return;
      }
      if (event.key === "Escape") {
        if (bookmarksOpen) setBookmarksOpen(false);
        else if (prefsOpen) setPrefsOpen(false);
        else if (isFullscreen) void toggleFullscreen();
        return;
      }
      if (event.key === "/") {
        event.preventDefault();
        readerSearchInputRef.current?.focus();
        return;
      }
      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (readingMode === "normalized") {
        if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          updateReadingPrefs({ fontScale: Math.min(1.5, Number((readingPrefs.fontScale + 0.1).toFixed(2))) });
        } else if (event.key === "-") {
          event.preventDefault();
          updateReadingPrefs({ fontScale: Math.max(0.85, Number((readingPrefs.fontScale - 0.1).toFixed(2))) });
        } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
          const idx = boundedReadingNodes.findIndex(n => n.id === sectionId);
          if (idx > 0) openNode(boundedReadingNodes[idx - 1]!);
        } else if (event.key === "ArrowRight" || event.key === "PageDown") {
          const idx = boundedReadingNodes.findIndex(n => n.id === sectionId);
          if (idx >= 0 && idx < boundedReadingNodes.length - 1) openNode(boundedReadingNodes[idx + 1]!);
        }
      } else if (readingMode === "original") {
        if (event.key === "ArrowLeft" || event.key === "PageUp") {
          event.preventDefault();
          handlePdfPageChange(pdfPageNumber - 1);
        } else if (event.key === "ArrowRight" || event.key === "PageDown") {
          event.preventDefault();
          handlePdfPageChange(pdfPageNumber + 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [bookmarksOpen, boundedReadingNodes, handlePdfPageChange, isFullscreen, pdfPageNumber, prefsOpen, readerOpen, readingMode, readingPrefs.fontScale, sectionId]);
}
