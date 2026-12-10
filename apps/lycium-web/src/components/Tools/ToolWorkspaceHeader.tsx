import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import QuickToolsLauncher from "../Utilities/QuickToolsLauncher";
import ToolOpenInNewTab from "./ToolOpenInNewTab";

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
}: Props) {
  return (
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
        {standaloneHref && <ToolOpenInNewTab href={standaloneHref} name={title} />}
        {!standaloneHref && <QuickToolsLauncher className="tool-workspace-quick-tools" />}
      </div>
    </header>
  );
}
