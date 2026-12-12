"use client";

import { useState } from "react";
import { Bookmark, Check, Edit2, Trash2, X } from "lucide-react";
import type { LibraryBookmark } from "./libraryBookmarks";

export function LibraryBookmarksPanel({
  bookmarks,
  onNavigate,
  onRename,
  onRemove,
  onClose,
}: {
  bookmarks: LibraryBookmark[];
  onNavigate: (bookmark: LibraryBookmark) => void;
  onRename: (bookmarkId: string, title: string) => void;
  onRemove: (bookmarkId: string) => void;
  onClose?: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  const startEdit = (bookmark: LibraryBookmark) => {
    setEditingId(bookmark.id);
    setDraftTitle(bookmark.title);
  };

  const commitEdit = (bookmarkId: string) => {
    if (draftTitle.trim()) {
      onRename(bookmarkId, draftTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="library-bookmarks-panel" role="region" aria-label="Bookmarks">
      <div className="library-panel-header">
        <strong>
          <Bookmark size={14} /> Bookmarks ({bookmarks.length})
        </strong>
        {onClose && (
          <button type="button" className="library-icon-btn" aria-label="Close bookmarks" onClick={onClose}>
            <X size={14} />
          </button>
        )}
      </div>

      {bookmarks.length === 0 ? (
        <p className="library-panel-empty">
          No bookmarks yet. Use the bookmark button in the toolbar to save a section or PDF page.
        </p>
      ) : (
        <ul className="library-bookmarks-list">
          {bookmarks.map((bm) => (
            <li key={bm.id} className="library-bookmark-row">
              {editingId === bm.id ? (
                <form
                  className="library-bookmark-edit-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    commitEdit(bm.id);
                  }}
                >
                  <input
                    aria-label="Bookmark title"
                    value={draftTitle}
                    onChange={(event) => setDraftTitle(event.target.value)}
                    autoFocus
                  />
                  <button type="submit" aria-label="Save bookmark title" title="Save">
                    <Check size={13} />
                  </button>
                  <button type="button" aria-label="Cancel rename" onClick={() => setEditingId(null)}>
                    <X size={13} />
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    className="library-bookmark-nav"
                    onClick={() => onNavigate(bm)}
                  >
                    <span className="library-bookmark-title">{bm.title}</span>
                    <span className="library-bookmark-meta">
                      {bm.mode === "original" && bm.pageNumber ? `PDF p. ${bm.pageNumber}` : "Text"}
                      {bm.sectionTitle && bm.sectionTitle !== bm.title ? ` · ${bm.sectionTitle}` : ""}
                    </span>
                  </button>
                  <div className="library-bookmark-actions">
                    <button
                      type="button"
                      aria-label={`Rename ${bm.title}`}
                      title="Rename bookmark"
                      onClick={() => startEdit(bm)}
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${bm.title}`}
                      title="Remove bookmark"
                      onClick={() => onRemove(bm.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
