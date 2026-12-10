"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, HelpCircle, X } from "lucide-react";
import QuickToolsLauncher from "../Utilities/QuickToolsLauncher";
import ToolOpenInNewTab from "./ToolOpenInNewTab";

export type ToolHelpContent = {
  summary?: string;
  howToUse?: string[];
  features?: string[];
  shortcuts?: Array<{ keys: string; label: string }>;
  privacy?: string;
};

export type ToolStandardActionId =
  | "new"
  | "open"
  | "upload"
  | "download"
  | "save"
  | "undo"
  | "redo"
  | "settings"
  | "fullscreen"
  | "custom";

export type ToolStandardAction = {
  id: ToolStandardActionId;
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  title?: string;
  disabled?: boolean;
  loading?: boolean;
  pressed?: boolean;
  shortcut?: string;
};

type Props = {
  title: string;
  icon?: ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  standardActions?: ToolStandardAction[];
  description?: ReactNode;
  className?: string;
  compact?: boolean;
  documentNavigation?: ReactNode;
  documentTitle?: ReactNode;
  saveStatus?: ReactNode;
  standaloneHref?: string;
  help?: ToolHelpContent;
};

export default function ToolWorkspaceHeader({
  title,
  icon,
  backHref = "/tools",
  backLabel = "Lycium Tools",
  actions,
  standardActions,
  description,
  className = "",
  compact = false,
  documentNavigation,
  documentTitle,
  saveStatus,
  standaloneHref,
  help,
}: Props) {
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (!helpOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHelpOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [helpOpen]);

  return (
    <>
      <header className={`tool-workspace-header${compact ? " is-compact" : ""} ${className}`.trim()}>
      <Link href={backHref} className="tool-workspace-back">
        <ArrowLeft size={16} aria-hidden="true" />
        {backLabel}
      </Link>
      <h1 style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
        {icon}
        <span>{title}</span>
      </h1>
      {(documentNavigation || documentTitle || saveStatus) && (
        <div className="tool-workspace-document-controls">
          {documentNavigation}
          {documentTitle}
          {saveStatus}
        </div>
      )}
      {description}
      <div className="tool-workspace-header-actions" data-tool-workspace-actions>
        {standardActions?.map((action) => (
          <button
            key={action.id + action.label}
            type="button"
            className="tool-workspace-standard-btn"
            onClick={action.onClick}
            disabled={action.disabled || action.loading}
            aria-pressed={action.pressed}
            title={action.shortcut ? `${action.title ?? action.label} (${action.shortcut})` : (action.title ?? action.label)}
          >
            {action.icon}
            <span>{action.loading ? `${action.label}…` : action.label}</span>
          </button>
        ))}
        {actions}
        {help && (
          <button
            type="button"
            className="tool-workspace-standard-btn"
            aria-label={`About and help for ${title}`}
            title={`About ${title}`}
            onClick={() => setHelpOpen(true)}
          >
            <HelpCircle size={15} aria-hidden="true" />
          </button>
        )}
        {standaloneHref && <ToolOpenInNewTab href={standaloneHref} name={title} />}
        {!standaloneHref && <QuickToolsLauncher className="tool-workspace-quick-tools" />}
      </div>
    </header>
    {helpOpen && help && (
      <div
        className="library-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label={`Help for ${title}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setHelpOpen(false);
        }}
      >
        <div className="library-modal-card" style={{ maxWidth: "34rem" }}>
          <button type="button" className="library-modal-close" aria-label="Close help" onClick={() => setHelpOpen(false)}>
            <X size={18} />
          </button>
          <h2 style={{ marginTop: 0 }}>{title}</h2>
          {help.summary && <p>{help.summary}</p>}
          {help.howToUse && help.howToUse.length > 0 && (
            <>
              <h3>How to use</h3>
              <ul>{help.howToUse.map((step, i) => <li key={i}>{step}</li>)}</ul>
            </>
          )}
          {help.features && help.features.length > 0 && (
            <>
              <h3>Capabilities</h3>
              <ul>{help.features.map((f, i) => <li key={i}>{f}</li>)}</ul>
            </>
          )}
          {help.shortcuts && help.shortcuts.length > 0 && (
            <>
              <h3>Keyboard shortcuts</h3>
              <ul>{help.shortcuts.map((s, i) => <li key={i}><kbd>{s.keys}</kbd> — {s.label}</li>)}</ul>
            </>
          )}
          {help.privacy && <p style={{ fontSize: "0.82rem", opacity: 0.78 }}>{help.privacy}</p>}
        </div>
      </div>
    )}
    </>
  );
}
