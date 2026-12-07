"use client";

import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { Copy, Download, FolderOpen, Pencil, Presentation, Search, Trash2, Upload } from "lucide-react";
import "./documentStartPage.css";

export type StartPageDocument = { id: string; title: string; updatedAt: string; preview?: ReactNode };
export type StartPageTemplate = { id: string; title: string; description: string; preview?: ReactNode };
type Props = {
  title: string;
  createHeading?: string;
  createDescription?: string;
  documentLabel?: string;
  dropLabel?: string;
  recentLabel?: string;
  description: string;
  documents: StartPageDocument[];
  templates: StartPageTemplate[];
  blankPreview?: ReactNode;
  importHint: string;
  importAccept?: string;
  onCreate: (templateId: string) => void;
  onOpen: (id: string) => void;
  onImport: (files: File[]) => void;
  onDuplicate: (id: string) => void;
  onRename: (id: string) => void;
  onExport: (id: string) => void;
  onDelete: (id: string) => void;
};

const relativeDate = (value: string) => { const elapsed = Math.max(0, Date.now() - new Date(value).getTime()), days = Math.floor(elapsed / 86_400_000); return days === 0 ? "Edited today" : days === 1 ? "Edited yesterday" : `Edited ${days} days ago`; };

export default function DocumentStartPage({ title, description, createHeading = "Create a presentation", createDescription = "Start from scratch or bring your existing slides.", documentLabel = "presentation", dropLabel = "presentation", recentLabel = "presentations", documents, templates, blankPreview, importHint, importAccept = ".json,application/json", onCreate, onOpen, onImport, onDuplicate, onRename, onExport, onDelete }: Props) {
  const input = useRef<HTMLInputElement>(null), [query, setQuery] = useState(""), [dragging, setDragging] = useState(false);
  const filtered = documents.filter(item => item.title.toLowerCase().includes(query.toLowerCase()));
  const drop = (event: DragEvent) => { event.preventDefault(); setDragging(false); const files = [...event.dataTransfer.files]; if (files.length) onImport(files); };
  return <main className="document-start-page">
    <header className="document-start-heading"><div className="document-start-brand"><Presentation size={23}/><span>{title}</span></div><p>{description}</p></header>
    <section className="document-start-create" aria-labelledby="document-start-title"><h1 id="document-start-title">{createHeading}</h1><p>{createDescription}</p><div className="document-start-actions"><button className="document-start-blank" onClick={() => onCreate("blank")}><div className="document-blank-preview">{blankPreview}</div><span className="document-blank-label"><strong>Blank {documentLabel}</strong><small>Start from scratch</small></span></button><div className={`document-start-drop${dragging ? " is-dragging" : ""}`} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}><Upload size={24}/><strong>Drop a {dropLabel} here</strong><span>{importHint}</span><button onClick={() => input.current?.click()}>Browse files</button><input ref={input} hidden type="file" multiple accept={importAccept} onChange={event => { if (event.target.files?.length) onImport([...event.target.files]); event.target.value = ""; }}/></div></div></section>
    <section className="document-start-templates"><h2>Start with a template</h2><div>{templates.map(template => <button key={template.id} onClick={() => onCreate(template.id)}><div className={`document-template-preview is-${template.id}`}>{template.preview}</div><strong>{template.title}</strong><small>{template.description}</small></button>)}</div></section>
    <section className="document-start-recents"><div className="document-start-recent-heading"><div><h2>Recent {recentLabel}</h2><p>Saved on this device</p></div><label><Search size={16}/><input aria-label={`Search ${recentLabel}`} placeholder="Search" value={query} onChange={event => setQuery(event.target.value)}/></label></div>{filtered.length ? <ul>{filtered.map(item => <li key={item.id}><button className="document-recent-open" onClick={() => onOpen(item.id)}><div className="document-recent-preview">{item.preview}</div><span><strong>{item.title}</strong><small>{relativeDate(item.updatedAt)}</small></span></button><span className="document-recent-menu"><button aria-label={`Rename ${item.title}`} title="Rename" onClick={() => onRename(item.id)}><Pencil size={16}/></button><button aria-label={`Export ${item.title}`} title="Export JSON" onClick={() => onExport(item.id)}><Download size={16}/></button><button aria-label={`Duplicate ${item.title}`} title="Duplicate" onClick={() => onDuplicate(item.id)}><Copy size={16}/></button><button aria-label={`Delete ${item.title}`} title="Delete" onClick={() => onDelete(item.id)}><Trash2 size={16}/></button></span></li>)}</ul> : <div className="document-start-empty"><FolderOpen size={24}/><span>{query ? `No ${recentLabel} match your search.` : `Your ${recentLabel} will appear here.`}</span></div>}</section>
  </main>;
}
