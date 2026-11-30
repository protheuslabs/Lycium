import { Download, Upload } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import "./sandbox.css";

export type SandboxFileAction = { label: string; onSelect: () => void; disabled?: boolean };
type Props = { importOptions?: SandboxFileAction[]; exportOptions?: SandboxFileAction[]; importExtras?: ReactNode; exportExtras?: ReactNode; className?: string; topbar?: boolean };

function ActionMenu({ kind, options, children }: { kind: "import" | "export"; options: SandboxFileAction[]; children?: ReactNode }) {
  if (!options.length && !children) return null;
  const Icon = kind === "import" ? Upload : Download;
  const title = kind === "import" ? "Upload" : "Download";
  return <details className={`sandbox-file-menu sandbox-file-menu--${kind}`} onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();event.currentTarget.open=false;event.currentTarget.querySelector("summary")?.focus();}}}>
    <summary aria-label={title} title={title}><Icon size={17} aria-hidden="true" /></summary>
    <div className="sandbox-file-menu-popover">{options.map((option,index)=><button type="button" key={`${option.label}-${index}`} disabled={option.disabled} onClick={option.onSelect}>{option.label}</button>)}{children}</div>
  </details>;
}

export default function SandboxFileActions({ importOptions = [], exportOptions = [], importExtras, exportExtras, className = "", topbar = false }: Props) {
  const rootRef=useRef<HTMLDivElement>(null);
  const [headerTarget,setHeaderTarget]=useState<HTMLElement|null>(null);
  useEffect(()=>{if(topbar)setHeaderTarget(window.document.querySelector<HTMLElement>("[data-tool-workspace-actions]"));},[topbar]);
  useEffect(()=>{const closeOutside=(event:PointerEvent)=>{if(event.target instanceof Node&&!rootRef.current?.contains(event.target))rootRef.current?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(menu=>{menu.open=false})};document.addEventListener("pointerdown",closeOutside);return()=>document.removeEventListener("pointerdown",closeOutside)},[]);
  if (!importOptions.length && !exportOptions.length && !importExtras && !exportExtras) return null;
  const actions=<div ref={rootRef} className={`sandbox-file-actions ${className}`.trim()}>
    <ActionMenu kind="import" options={importOptions}>{importExtras}</ActionMenu>
    <ActionMenu kind="export" options={exportOptions}>{exportExtras}</ActionMenu>
  </div>;
  return topbar ? headerTarget ? createPortal(actions,headerTarget) : null : actions;
}
