"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import { Maximize2, Minimize2, RefreshCw } from "lucide-react";
import type { ConsoleEntry, SandboxProject } from "./codePlaygroundHelpers";

type Props = {
  mobilePane: "editor" | "preview"; previewFullscreen: boolean; srcDoc: string; runKey: number; viewport: "100%" | "768px" | "375px";
  iframeRef: RefObject<HTMLIFrameElement | null>; previewDark: boolean; setPreviewDark: Dispatch<SetStateAction<boolean>>;
  triggerRun: () => void; setPreviewFullscreen: Dispatch<SetStateAction<boolean>>; setDraggingConsole: Dispatch<SetStateAction<boolean>>;
  draggingConsole: boolean; setConsoleCollapsed: Dispatch<SetStateAction<boolean>>;
  consoleCollapsed: boolean; consoleHeight: number; visibleLogs: ConsoleEntry[]; logFilter: "all" | "error" | "log"; setLogFilter: Dispatch<SetStateAction<"all" | "error" | "log">>;
  clearOnRun: boolean; setClearOnRun: Dispatch<SetStateAction<boolean>>; setLogs: Dispatch<SetStateAction<ConsoleEntry[]>>; consoleEndRef: RefObject<HTMLDivElement | null>;
  replInput: string; setReplInput: Dispatch<SetStateAction<string>>; replHistory: string[]; setReplHistory: Dispatch<SetStateAction<string[]>>; replIdx: number; setReplIdx: Dispatch<SetStateAction<number>>;
  files: SandboxProject["files"]; sessionToken: string;
};

export function CodePlaygroundPreview(props: Props) {
  const { mobilePane, previewFullscreen, srcDoc, runKey, viewport, iframeRef, previewDark, setPreviewDark, triggerRun, setPreviewFullscreen, setDraggingConsole, draggingConsole, setConsoleCollapsed, consoleCollapsed, consoleHeight, visibleLogs, logFilter, setLogFilter, clearOnRun, setClearOnRun, setLogs, consoleEndRef, replInput, setReplInput, replHistory, setReplHistory, replIdx, setReplIdx, files, sessionToken } = props;
  return (
        <div
          className={`cp-right-pane ${mobilePane !== "preview" ? "cp-is-hidden-mobile" : ""}`}
          style={previewFullscreen ? { position: "fixed", inset: 0, zIndex: 50 } : undefined}
        >
          <div className="cp-pane-header">
            <span>Preview · <span style={{ color: "#22c55e" }}>● Live</span></span>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <button type="button" onClick={triggerRun} className="cp-icon-btn" title="Refresh Preview"><RefreshCw size={13} /></button>
              <button type="button" onClick={() => setPreviewDark((d) => !d)} className="cp-btn" style={{ padding: "2px 6px", fontSize: "11px" }}>{previewDark ? "Dark" : "Light"}</button>
              <button type="button" onClick={() => setPreviewFullscreen((f) => !f)} className="cp-icon-btn" title={previewFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}>
                {previewFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
            </div>
          </div>
          <div className="cp-preview-wrap" style={{ background: previewDark ? "#101010" : "#e5e5e5" }}>
            <iframe ref={iframeRef} key={runKey} title="Code Sandbox Preview" sandbox="allow-scripts" srcDoc={srcDoc} style={{ width: viewport }} className="cp-iframe" />
          </div>
          {!consoleCollapsed && (
            <div
              role="separator"
              aria-orientation="horizontal"
              onMouseDown={() => setDraggingConsole(true)}
              style={{ height: "4px", cursor: "row-resize", background: draggingConsole ? "#3b82f6" : "#262626" }}
            />
          )}
          <div className="cp-console" style={{ height: consoleCollapsed ? "34px" : `${consoleHeight}px` }}>
            <div className="cp-console-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span>Console ({visibleLogs.length})</span>
                {!consoleCollapsed && (["all", "log", "error"] as const).map((lvl) => <button key={lvl} type="button" onClick={() => setLogFilter(lvl)} className={`cp-btn ${logFilter === lvl ? "cp-btn-active" : ""}`} style={{ padding: "1px 6px", fontSize: "11px" }}>{lvl}</button>)}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {!consoleCollapsed && <><label className="cp-autorun" style={{ fontSize: "11px" }}><input type="checkbox" checked={clearOnRun} onChange={(e) => setClearOnRun(e.target.checked)} />Clear on run</label><button type="button" onClick={() => setLogs([])} className="cp-btn" style={{ padding: "2px 8px" }}>Clear</button></>}
                <button type="button" onClick={() => setConsoleCollapsed((c) => !c)} className="cp-btn" style={{ padding: "2px 8px" }}>{consoleCollapsed ? "Expand" : "Minimize"}</button>
              </div>
            </div>
            {!consoleCollapsed && (
              <>
                <div className="cp-console-logs">
                  {visibleLogs.length === 0 ? <div style={{ color: "#525252" }}>No console output yet.</div> : visibleLogs.map((l, i) => <div key={i} style={{ color: l.level === "error" ? "#f87171" : l.level === "warn" ? "#fbbf24" : "#e5e5e5" }}><span style={{ color: "#525252" }}>[{l.time}]</span> {l.line ? `[L${l.line}] ` : ""}&gt; {l.text}</div>)}
                  <div ref={consoleEndRef} />
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const raw = replInput.trim();
                    if (!raw) return;
                    setReplHistory((h) => [raw, ...h.slice(0, 29)]);
                    setReplIdx(-1);
                    const time = new Date().toLocaleTimeString([], { hour12: false });
                    if (raw === "clear") {
                      setLogs([]);
                    } else if (raw === "help") {
                      setLogs((prev) => [...prev, { level: "log", time, text: "Commands: clear, files, run, help — or any JS expression" }]);
                    } else if (raw === "files") {
                      setLogs((prev) => [...prev, { level: "log", time, text: files.map((f) => f.name).join("  ") }]);
                    } else if (raw === "run") {
                      triggerRun();
                    } else {
                      iframeRef.current?.contentWindow?.postMessage({ type: "lycium-repl", token: sessionToken, code: raw }, "*");
                    }
                    setReplInput("");
                  }}
                  style={{ display: "flex", gap: "6px", borderTop: "1px solid #262626", paddingTop: "4px", marginTop: "4px" }}
                >
                  <span style={{ color: "#3b82f6" }}>&gt;</span>
                  <input
                    type="text"
                    value={replInput}
                    onChange={(e) => setReplInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" && replHistory.length > 0) {
                        e.preventDefault();
                        const next = Math.min(replHistory.length - 1, replIdx + 1);
                        setReplIdx(next);
                        setReplInput(replHistory[next]);
                      } else if (e.key === "ArrowDown") {
                        e.preventDefault();
                        const next = replIdx - 1;
                        setReplIdx(next);
                        setReplInput(next >= 0 ? replHistory[next] : "");
                      }
                    }}
                    placeholder="JS or command (help, clear, files, run)..."
                    style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#e5e5e5", fontSize: "12px", fontFamily: "inherit" }}
                  />
                </form>
              </>
            )}
          </div>
        </div>
  );
}
