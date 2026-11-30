import type { HTMLAttributes, ReactNode } from "react";
import "./sandbox.css";

export function SandboxCommandBar({ children, className="" }: { children: ReactNode; className?:string }) { return <div className={`sandbox-command-bar ${className}`.trim()}>{children}</div>; }
export function SandboxCommandGroup({ children }: { children: ReactNode }) { return <div className="sandbox-command-group">{children}</div>; }
export function SandboxToolRail({ label, children, className="" }: { label: string; children: ReactNode; className?:string }) { return <nav className={`sandbox-tool-rail ${className}`.trim()} aria-label={label}>{children}</nav>; }
export function SandboxCanvasFrame({ children, ...props }: HTMLAttributes<HTMLDivElement>) { return <div className="sandbox-canvas-frame" {...props}>{children}</div>; }
export function SandboxInspector({ children }: { children: ReactNode }) { return <aside className="sandbox-inspector">{children}</aside>; }
export function SandboxStatus({ children }: { children?: ReactNode }) { return <p className="sandbox-status" role="status">{children}</p>; }

export function SandboxZoomControls({zoom,onZoomOut,onZoomIn,onFit,onReset,className=""}:{zoom:number;onZoomOut:()=>void;onZoomIn:()=>void;onFit:()=>void;onReset:()=>void;className?:string}){
  return <div className={`sandbox-zoom-controls ${className}`.trim()}>
    <button type="button" aria-label="Zoom out" onClick={onZoomOut}>−</button><span>{Math.round(zoom*100)}%</span><button type="button" aria-label="Zoom in" onClick={onZoomIn}>+</button><button type="button" onClick={onFit}>Fit</button><button type="button" aria-label="Reset viewport" onClick={onReset}>↺</button>
  </div>;
}
