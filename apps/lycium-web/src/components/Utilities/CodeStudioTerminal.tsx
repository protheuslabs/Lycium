"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon } from "@xterm/addon-search";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { Terminal } from "@xterm/xterm";
import { Pencil, Plus, Search, Split, Square, X } from "lucide-react";
import { PanelIconButton, PanelOverflowMenu, PanelToolbar } from "./CodeStudioPanelPrimitives";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { browserFilesystemBackend, completeBrowserTerminal, type BrowserTerminalContext } from "../../runtime/browserFilesystemTerminal";
import { TerminalSessionService, type TerminalSessionRecord } from "../../runtime/terminalSessionService";
import "@xterm/xterm/css/xterm.css";

const services = new Map<string, TerminalSessionService<BrowserTerminalContext>>();

function getProjectTerminal(projectId: string) {
  let service = services.get(projectId);
  if (!service) {
    service = new TerminalSessionService(browserFilesystemBackend);
    services.set(projectId, service);
  }
  return service;
}

interface TerminalSurfaceProps {
  project: SandboxProject;
  session: TerminalSessionRecord;
  service: TerminalSessionService<BrowserTerminalContext>;
  onProjectChange: (project: SandboxProject) => void;
}

function TerminalSurface({ project, session, service, onProjectChange }: TerminalSurfaceProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const projectRef = useRef(project);
  const sessionRef = useRef(session);
  const onProjectChangeRef = useRef(onProjectChange);
  const previousClearRevisionRef = useRef(session.clearRevision);
  const inputRef = useRef("");
  const inputCursorRef = useRef(0);
  const historyIndexRef = useRef(-1);
  const commandSequenceRef = useRef(0);
  const searchRef = useRef<SearchAddon | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  projectRef.current = project;
  sessionRef.current = session;
  onProjectChangeRef.current = onProjectChange;

  useEffect(() => {
    if (!hostRef.current) return;
    const terminal = new Terminal({
      allowProposedApi: false,
      convertEol: true,
      cursorBlink: true,
      rightClickSelectsWord: true,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      fontSize: 12,
      scrollback: 10_000,
      theme: { background: "#101114", foreground: "#d6d8dd", cursor: "#82b9ff", selectionBackground: "#315580", black: "#1b1d22", red: "#f17070", green: "#89d185", yellow: "#e5c07b", blue: "#70a8ed", magenta: "#c792ea", cyan: "#70c5c4", white: "#d6d8dd" },
    });
    const fit = new FitAddon();
    const search = new SearchAddon();
    terminal.loadAddon(fit);
    terminal.loadAddon(search);
    terminal.loadAddon(new WebLinksAddon((event, uri) => { event.preventDefault(); window.open(uri, "_blank", "noopener,noreferrer"); }));
    terminal.open(hostRef.current);
    terminalRef.current = terminal;
    searchRef.current = search;
    const sessionAtMount = service.list().find((candidate) => candidate.id === session.id);
    if (sessionAtMount?.output.length) terminal.write(`${sessionAtMount.output.join("\r\n")}\r\n`);
    const prompt = () => `\x1b[38;5;75m${projectRef.current.name}\x1b[0m:\x1b[38;5;110m${sessionRef.current.cwd}\x1b[0m $ `;
    const redraw = () => {
      const line = inputRef.current;
      const cursor = inputCursorRef.current;
      terminal.write(`\r\x1b[2K${prompt()}${line}\x1b[K`);
      const afterCursor = line.length - cursor;
      if (afterCursor > 0) terminal.write(`\x1b[${afterCursor}D`);
    };
    terminal.write(prompt());
    const resize = () => { try { fit.fit(); } catch { /* the panel may not have a measurable size yet */ } };
    const observer = new ResizeObserver(() => requestAnimationFrame(resize));
    observer.observe(hostRef.current);
    requestAnimationFrame(resize);
    const inputSubscription = terminal.onData((data) => {
      if (data === "\t") {
        const cursor = inputCursorRef.current;
        const completion = completeBrowserTerminal(inputRef.current.slice(0, cursor), sessionRef.current.cwd, projectRef.current);
        if (!completion.matches.length) return;
        if (completion.matches.length > 1) terminal.write(`\r\n${completion.matches.join("  ")}\r\n`);
        const replacement = completion.matches.length === 1 ? completion.prefix + completion.matches[0] : inputRef.current.slice(0, cursor);
        inputRef.current = replacement + inputRef.current.slice(cursor);
        inputCursorRef.current = replacement.length;
        redraw();
        return;
      }
      if (data === "\u001b[D") {
        if (inputCursorRef.current > 0) { inputCursorRef.current -= 1; terminal.write("\x1b[D"); }
        return;
      }
      if (data === "\u001b[C") {
        if (inputCursorRef.current < inputRef.current.length) { inputCursorRef.current += 1; terminal.write("\x1b[C"); }
        return;
      }
      if (data === "\u001b[A" || data === "\u001b[B") {
        const history = service.list().find((candidate) => candidate.id === session.id)?.history ?? [];
        if (data === "\u001b[A" && history.length) historyIndexRef.current = Math.min(history.length - 1, historyIndexRef.current + 1);
        else if (data === "\u001b[B") historyIndexRef.current = Math.max(-1, historyIndexRef.current - 1);
        inputRef.current = historyIndexRef.current >= 0 ? history[historyIndexRef.current] : "";
        inputCursorRef.current = inputRef.current.length;
        redraw();
        return;
      }
      for (const character of data) {
        if (character === "\r") {
          const command = inputRef.current;
          terminal.write("\r\n");
          inputRef.current = "";
          inputCursorRef.current = 0;
          historyIndexRef.current = -1;
          if (!command.trim()) { terminal.write(prompt()); continue; }
          const commandSequence = ++commandSequenceRef.current;
          void service.execute(session.id, command, { project: projectRef.current }).then((result) => {
            if (commandSequence !== commandSequenceRef.current) return;
            if (result.project && typeof result.project === "object" && "files" in result.project) onProjectChangeRef.current(result.project as SandboxProject);
            if (result.clearOutput) return;
            if (result.output.length) terminal.write(`${result.output.join("\r\n")}\r\n`);
            terminal.write(prompt());
          }).catch((error: unknown) => {
            if (commandSequence !== commandSequenceRef.current) return;
            terminal.write(`\x1b[31m${error instanceof Error ? error.message : "Command failed."}\x1b[0m\r\n${prompt()}`);
          });
          continue;
        }
        if (character === "\u007f" || character === "\b") {
          if (inputCursorRef.current > 0) {
            const cursor = inputCursorRef.current;
            inputRef.current = `${inputRef.current.slice(0, cursor - 1)}${inputRef.current.slice(cursor)}`;
            inputCursorRef.current -= 1;
            redraw();
          }
          continue;
        }
        if (character === "\u0003") {
          commandSequenceRef.current += 1;
          service.cancel(session.id);
          terminal.write("^C\r\n");
          inputRef.current = "";
          inputCursorRef.current = 0;
          terminal.write(prompt());
          continue;
        }
        if (character === "\u000c") { terminal.clear(); terminal.write(prompt() + inputRef.current); continue; }
        if (character >= " " && character !== "\u007f") {
          const cursor = inputCursorRef.current;
          inputRef.current = `${inputRef.current.slice(0, cursor)}${character}${inputRef.current.slice(cursor)}`;
          inputCursorRef.current += character.length;
          redraw();
        }
      }
    });
    return () => {
      observer.disconnect();
      inputSubscription.dispose();
      terminal.dispose();
      terminalRef.current = null;
      searchRef.current = null;
    };
  }, [project.id, session.id, service]);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (terminal && session.clearRevision !== previousClearRevisionRef.current) {
      terminal.clear();
      terminal.write(`\x1b[38;5;75m${projectRef.current.name}\x1b[0m:\x1b[38;5;110m${session.cwd}\x1b[0m $ ${inputRef.current}`);
    }
    previousClearRevisionRef.current = session.clearRevision;
  }, [project.name, session.clearRevision, session.cwd]);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (terminal && terminal.cols > 0) terminal.options.fontSize = project.name.length > 90 ? 11 : 12;
  }, [project.name]);

  const find = (query: string, backwards = false) => {
    if (!query.trim()) return;
    if (backwards) searchRef.current?.findPrevious(query);
    else searchRef.current?.findNext(query);
  };

  return <div className="cs-terminal-surface">
    <PanelToolbar label={`${session.name} controls`} className={`cs-terminal-toolbar${searchOpen ? " is-search-open" : ""}`}>
      <span className="cs-terminal-runtime-state">{session.status === "running" ? "Command running" : "Browser filesystem"}</span>
      <div className={`cs-panel-search cs-terminal-search${searchOpen ? " is-open" : ""}`}><input ref={searchInputRef} aria-label="Search terminal output" type="search" placeholder="Find in output" value={searchQuery} onChange={(event) => { setSearchQuery(event.target.value); find(event.target.value); }} onKeyDown={(event) => { if (event.key === "Enter") find(event.currentTarget.value, event.shiftKey); }} /></div>
      <PanelIconButton label={searchOpen ? "Close terminal search" : "Search terminal output"} onClick={() => { setSearchOpen((open) => !open); if (!searchOpen) window.setTimeout(() => searchInputRef.current?.focus(), 0); }}><Search size={14} /></PanelIconButton>
      {searchOpen && <><PanelIconButton label="Find previous" onClick={() => find(searchQuery, true)} disabled={!searchQuery.trim()}><span aria-hidden="true">↑</span></PanelIconButton><PanelIconButton label="Find next" onClick={() => find(searchQuery)} disabled={!searchQuery.trim()}><span aria-hidden="true">↓</span></PanelIconButton></>}
    </PanelToolbar>
    <div className="cs-terminal-host" ref={hostRef} role="application" aria-label={`Terminal session ${session.name}`} />
  </div>;
}

export function CodeStudioTerminal({ project, onProjectChange }: { project: SandboxProject; onProjectChange: (project: SandboxProject) => void }) {
  const service = useMemo(() => getProjectTerminal(project.id), [project.id]);
  const [sessions, setSessions] = useState<readonly TerminalSessionRecord[]>(() => service.list());
  const [activeId, setActiveId] = useState("");
  const [split, setSplit] = useState(false);
  useEffect(() => {
    const unsubscribe = service.subscribe((next) => {
      setSessions(next);
      setActiveId((current) => current && next.some((session) => session.id === current) ? current : next[0]?.id ?? "");
    });
    if (!service.list().length) service.create("Terminal 1");
    return unsubscribe;
  }, [service]);

  const active = sessions.find((session) => session.id === activeId) ?? sessions[0];
  const splitPeer = split ? sessions.find((session) => session.id !== active?.id) : undefined;
  const visibleSessions = splitPeer && active ? [active, splitPeer] : active ? [active] : [];
  const createSession = () => {
    const next = service.create(`Terminal ${sessions.length + 1}`);
    setActiveId(next.id);
  };
  const closeSession = (id: string) => {
    service.close(id);
    const remaining = service.list().filter((session) => session.id !== id);
    if (!remaining.length) service.create("Terminal 1");
    else if (activeId === id) setActiveId(remaining[0].id);
  };
  const renameActive = () => {
    if (!active) return;
    const name = window.prompt("Terminal session name", active.name);
    if (name?.trim()) service.rename(active.id, name);
  };

  return <section className="cs-terminal" aria-label="Terminal">
    <div className="cs-terminal-sessionbar">
      <div className="cs-terminal-sessions" role="tablist" aria-label="Terminal sessions">
        {sessions.map((session) => <div className="cs-terminal-session" key={session.id}>
          <button type="button" role="tab" aria-selected={session.id === activeId} onClick={() => setActiveId(session.id)} onDoubleClick={() => { const next = window.prompt("Terminal session name", session.name); if (next?.trim()) service.rename(session.id, next); }} title="Double-click to rename">
            <span className={session.status === "running" ? "is-running" : ""} />{session.name}
          </button>
          <button type="button" aria-label={`Close ${session.name}`} title={`Close ${session.name}`} onClick={() => closeSession(session.id)}><X size={11} /></button>
        </div>)}
      </div>
      <div className="cs-terminal-session-actions">
        <PanelIconButton label="New terminal session" onClick={createSession}><Plus size={14} /></PanelIconButton>
        <PanelIconButton label={split ? "Unsplit terminals" : "Split terminal"} onClick={() => { if (!split && sessions.length < 2) createSession(); setSplit((value) => !value); }} pressed={split}><Split size={14} /></PanelIconButton>
        <PanelOverflowMenu label="Terminal session actions">
          <button type="button" className="cs-panel-overflow-item" onClick={() => active && service.clear(active.id)}><Square size={13} />Clear terminal</button>
          <button type="button" className="cs-panel-overflow-item" onClick={renameActive}><Pencil size={13} />Rename session</button>
        </PanelOverflowMenu>
      </div>
    </div>
    <div className={`cs-terminal-surface-grid${splitPeer ? " is-split" : ""}`}>
      {visibleSessions.map((session) => <TerminalSurface key={session.id} project={project} session={session} service={service} onProjectChange={onProjectChange} />)}
      {!active && <div className="cs-terminal-empty">No terminal sessions. Create a session to begin.</div>}
    </div>
    <footer>Commands run only against this project’s browser-based virtual filesystem. No operating-system shell or package installation is available.</footer>
  </section>;
}
