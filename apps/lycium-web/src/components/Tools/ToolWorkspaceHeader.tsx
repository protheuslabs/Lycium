import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import QuickToolsLauncher from "../Utilities/QuickToolsLauncher";
import ToolOpenInNewTab from "./ToolOpenInNewTab";

type Props = { title: string; backHref?: string; backLabel?: string; actions?: ReactNode; description?: ReactNode; className?: string; compact?: boolean; documentNavigation?: ReactNode; documentTitle?: ReactNode; saveStatus?: ReactNode; standaloneHref?: string };

export default function ToolWorkspaceHeader({ title, backHref = "/tools", backLabel = "Lycium Tools", actions, description, className = "", compact = false, documentNavigation, documentTitle, saveStatus, standaloneHref }: Props) {
  return <header className={`tool-workspace-header${compact ? " is-compact" : ""} ${className}`.trim()}>
    <Link href={backHref} className="tool-workspace-back"><ArrowLeft size={16} aria-hidden="true" />{backLabel}</Link>
    <h1>{title}</h1>
    {(documentNavigation || documentTitle || saveStatus) && <div className="tool-workspace-document-controls">{documentNavigation}{documentTitle}{saveStatus}</div>}
    {description}
    <div className="tool-workspace-header-actions" data-tool-workspace-actions>{actions}{standaloneHref && <ToolOpenInNewTab href={standaloneHref} name={title} />}{!standaloneHref && <QuickToolsLauncher className="tool-workspace-quick-tools" />}</div>
  </header>;
}
