"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ConsoleEntry, IdeFile } from "./codePlaygroundHelpers";

type Props = {
  logs: ConsoleEntry[];
  setLogs: React.Dispatch<React.SetStateAction<ConsoleEntry[]>>;
  logFilter: "all" | "error" | "log";
  setLogFilter: React.Dispatch<React.SetStateAction<"all" | "error" | "log">>;
  clearOnRun: boolean;
  setClearOnRun: React.Dispatch<React.SetStateAction<boolean>>;
  collapsed: boolean;
  setCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  height: number;
  setDragging: React.Dispatch<React.SetStateAction<boolean>>;
  files: IdeFile[];
  sessionToken: string;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  onRun: () => void;
};

export function CodePlaygroundConsole({ logs, setLogs, logFilter, setLogFilter, clearOnRun, setClearOnRun, collapsed, setCollapsed, height, setDragging, files, sessionToken, iframeRef, onRun }: Props) {
  const [replInput, setReplInput] = useState("");
  const [replHistory, setReplHistory] = useState<string[]>([]);
  const [replIdx, setReplIdx] = useState(-1);
  const endRef = useRef<HTMLDivElement>(null);
  const visibleLogs = logs.filter(item => logFilter === "all" || item.level === logFilter);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);

  return <>
    {!collapsed && <div role="separator" aria-orientation="horizontal" onMouseDown={() => setDragging(true)} style={{ height: "4px", cursor: "row-resize", background: "#262626" }}/>}
    <div className="cp-console" style={{ height: collapsed ? "34px" : `${height}px` }}>
      <div className="cp-console-head">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span>Console ({visibleLogs.length})</span>
          {!collapsed && (["all", "log", "error"] as const).map(level => <button key={level} type="button" onClick={() => setLogFilter(level)} className={`cp-btn ${logFilter === level ? "cp-btn-active" : ""}`} style={{ padding: "1px 6px", fontSize: "11px" }}>{level}</button>)}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {!collapsed && <><label className="cp-autorun" style={{ fontSize: "11px" }}><input type="checkbox" checked={clearOnRun} onChange={event => setClearOnRun(event.target.checked)}/>Clear on run</label><button type="button" onClick={() => setLogs([])} className="cp-btn" style={{ padding: "2px 8px" }}>Clear</button></>}
          <button type="button" onClick={() => setCollapsed(value => !value)} className="cp-btn" style={{ padding: "2px 8px" }}>{collapsed ? "Expand" : "Minimize"}</button>
        </div>
      </div>
      {!collapsed && <>
        <div className="cp-console-logs">
          {visibleLogs.length === 0 ? <div style={{ color: "#525252" }}>No console output yet.</div> : visibleLogs.map((item, index) => <div key={index} style={{ color: item.level === "error" ? "#f87171" : item.level === "warn" ? "#fbbf24" : "#e5e5e5" }}><span style={{ color: "#525252" }}>[{item.time}]</span> {item.line ? `[L${item.line}] ` : ""}&gt; {item.text}</div>)}
          <div ref={endRef}/>
        </div>
        <form onSubmit={event => {
          event.preventDefault();
          const raw = replInput.trim();
          if (!raw) return;
          setReplHistory(items => [raw, ...items.slice(0, 29)]);
          setReplIdx(-1);
          const time = new Date().toLocaleTimeString([], { hour12: false });
          if (raw === "clear") setLogs([]);
          else if (raw === "help") setLogs(items => [...items, { level: "log", time, text: "Commands: clear, files, run, help — or any JS expression" }]);
          else if (raw === "files") setLogs(items => [...items, { level: "log", time, text: files.map(file => file.name).join("  ") }]);
          else if (raw === "run") onRun();
          else iframeRef.current?.contentWindow?.postMessage({ type: "lycium-repl", token: sessionToken, code: raw }, "*");
          setReplInput("");
        }} style={{ display: "flex", gap: "6px", borderTop: "1px solid #262626", paddingTop: "4px", marginTop: "4px" }}>
          <span style={{ color: "#3b82f6" }}>&gt;</span>
          <input type="text" value={replInput} onChange={event => setReplInput(event.target.value)} onKeyDown={event => {
            if (event.key === "ArrowUp" && replHistory.length > 0) {
              event.preventDefault(); const next = Math.min(replHistory.length - 1, replIdx + 1); setReplIdx(next); setReplInput(replHistory[next]!);
            } else if (event.key === "ArrowDown") {
              event.preventDefault(); const next = replIdx - 1; setReplIdx(next); setReplInput(next >= 0 ? replHistory[next]! : "");
            }
          }} placeholder="JS or command (help, clear, files, run)..." style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#e5e5e5", fontSize: "12px", fontFamily: "inherit" }}/>
        </form>
      </>}
    </div>
  </>;
}
