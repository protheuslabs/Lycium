"use client";

import React from "react";
import { MoreHorizontal } from "lucide-react";

export function PanelToolbar({ className = "", children, label }: { className?: string; children: React.ReactNode; label: string }) {
  return <div className={`cs-panel-toolbar ${className}`} role="toolbar" aria-label={label}>{children}</div>;
}

export function PanelIconButton({ label, children, onClick, disabled, pressed, className = "" }: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
}) {
  return <button type="button" className={`cs-panel-icon-button ${className}`} aria-label={label} title={label} onClick={onClick} disabled={disabled} aria-pressed={pressed}>{children}</button>;
}

export function PanelOverflowMenu({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <details className={`cs-panel-overflow ${className}`}>
    <summary aria-label={label} title={label}><MoreHorizontal size={15} aria-hidden="true" /><span className="cs-visually-hidden">{label}</span></summary>
    <div className="cs-panel-overflow-content" role="group" aria-label={label}>{children}</div>
  </details>;
}

export function PanelStatusStrip({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <footer className={`cs-panel-status ${className}`}>{children}</footer>;
}
