"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Terminal } from "lucide-react";
import { executeBrowserFilesystemCommand } from "../../runtime/browserFilesystemTerminal";
import type { TerminalSessionRecord } from "../../runtime/terminalSessionService";
import type { SandboxProject } from "./codePlaygroundHelpers";

const INITIAL_PROJECT: SandboxProject = {
  id: "terminal-training", name: "Terminal practice", packages: [], entryFile: "notes.txt",
  files: [
    { id: "notes", name: "notes.txt", lang: "js", content: "Practice with ls, pwd, cat, mkdir, touch, cp, mv and rm." },
    { id: "todo", name: "todo.md", lang: "js", content: "- Review linear algebra\n- Finish lab report" },
  ],
};

// The shared terminal service emits ANSI colors for directory names.
// eslint-disable-next-line no-control-regex
const ANSI_COLOR = /\x1b\[[0-9;]*m/g;

export function TerminalTrainerUtility() {
  const [project, setProject] = useState(INITIAL_PROJECT);
  const [cwd, setCwd] = useState("/");
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [lines, setLines] = useState(["Browser terminal practice. Type help to see available commands."]);
  const commandDraft = useRef("");
  const inputRef = useRef<HTMLInputElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight; }, [lines]);

  const run = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    commandDraft.current = "";
    const session: TerminalSessionRecord = { id: "trainer", name: "Trainer", cwd, status: "idle", history, output: [], clearRevision: 0 };
    try {
      const simple = text === "date" ? new Date().toString() : text === "echo" ? "" : text.startsWith("echo ") ? text.slice(5) : null;
      if (simple !== null) {
        setLines(previous => [...previous, `${cwd} $ ${text}`, simple].slice(-300));
        setHistory(previous => [text, ...previous].slice(0, 100));
        setHistoryIndex(-1); setCommand(""); inputRef.current?.focus();
        return;
      }
      const result = executeBrowserFilesystemCommand(text, session, { project });
      if (result.project) setProject(result.project);
      if (result.cwd) setCwd(result.cwd);
      setLines(previous => result.clearOutput ? [] : [...previous, `${cwd} $ ${text}`, ...result.output.map(line => line.replace(ANSI_COLOR, ""))].slice(-300));
    } catch (cause) {
      setLines(previous => [...previous, `${cwd} $ ${text}`, cause instanceof Error ? cause.message : "Command failed."].slice(-300));
    }
    setHistory(previous => [text, ...previous].slice(0, 100));
    setHistoryIndex(-1); setCommand(""); inputRef.current?.focus();
  };

  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="inline-flex items-center gap-2 text-sm"><Terminal size={16}/> Browser filesystem practice</span>
      <button type="button" className="utility-chip" onClick={() => { setProject(INITIAL_PROJECT); setCwd("/"); setLines(["Practice workspace reset."]); setCommand(""); setHistory([]); setHistoryIndex(-1); commandDraft.current = ""; inputRef.current?.focus(); }}><RotateCcw size={14}/> Reset</button>
    </div>
    <div className="grid min-w-0 overflow-hidden rounded-xl border border-neutral-700 bg-neutral-950 font-mono text-xs text-neutral-100">
      <div ref={outputRef} role="log" aria-label="Terminal output" className="max-h-80 min-h-40 overflow-auto whitespace-pre-wrap break-words p-3">
        {lines.map((line, index) => <div key={index}>{line || "\u00a0"}</div>)}
      </div>
      <form className="flex min-w-0 items-center gap-2 border-t border-neutral-800 px-3 py-2" onSubmit={event => { event.preventDefault(); run(command); }}>
        <span className="shrink-0 text-emerald-400">{cwd} $</span>
        <input ref={inputRef} aria-label="Terminal command" value={command} onChange={event => { setCommand(event.target.value); setHistoryIndex(-1); }}
          onKeyDown={event => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              if (historyIndex === -1 && event.key === "ArrowDown") return;
              if (!history.length) return;
              if (historyIndex === -1 && event.key === "ArrowUp") commandDraft.current = command;
              const next = event.key === "ArrowUp" ? Math.min(history.length - 1, historyIndex + 1) : Math.max(-1, historyIndex - 1);
              setHistoryIndex(next); setCommand(next === -1 ? commandDraft.current : history[next] ?? "");
            }
          }} autoComplete="off" spellCheck={false} placeholder="Type a command" className="min-w-0 flex-1 bg-transparent outline-none"/>
        <button type="submit" className="text-emerald-400">Run</button>
      </form>
    </div>
    <div className="flex flex-wrap gap-2" aria-label="Example commands">{["help", "ls", "cat notes.txt", "mkdir practice"].map(example =>
      <button type="button" key={example} className="utility-chip" onClick={() => run(example)}>{example}</button>)}</div>
    <small>Files exist only in this practice session. Use echo, date or help to explore, and arrow keys to recall commands.</small>
  </div>;
}
