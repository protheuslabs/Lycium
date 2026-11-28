import type { HTMLAttributes, ReactNode } from "react";
import "./sandbox.css";

export function SandboxCommandBar({ children }: { children: ReactNode }) { return <div className="sandbox-command-bar">{children}</div>; }
export function SandboxCommandGroup({ children }: { children: ReactNode }) { return <div className="sandbox-command-group">{children}</div>; }
export function SandboxToolRail({ label, children }: { label: string; children: ReactNode }) { return <nav className="sandbox-tool-rail" aria-label={label}>{children}</nav>; }
export function SandboxCanvasFrame({ children, ...props }: HTMLAttributes<HTMLDivElement>) { return <div className="sandbox-canvas-frame" {...props}>{children}</div>; }
export function SandboxInspector({ children }: { children: ReactNode }) { return <aside className="sandbox-inspector">{children}</aside>; }
export function SandboxStatus({ children }: { children?: ReactNode }) { return <p className="sandbox-status" role="status">{children}</p>; }
