export type TerminalSessionStatus = "idle" | "running" | "closed";

export interface TerminalSessionRecord {
  id: string;
  name: string;
  cwd: string;
  status: TerminalSessionStatus;
  history: string[];
  output: string[];
  clearRevision: number;
}

export interface TerminalExecutionResult {
  cwd?: string;
  output: string[];
  project?: unknown;
  status?: TerminalSessionStatus;
  clearOutput?: boolean;
}

export interface TerminalCommandBackend<Context> {
  readonly descriptor?: {
    id: string;
    label: string;
    execution: "project-filesystem" | "shell" | "remote-process";
    processExecution: boolean;
    supportsCancellation?: boolean;
  };
  execute(command: string, session: Readonly<TerminalSessionRecord>, context: Context, signal: AbortSignal): Promise<TerminalExecutionResult> | TerminalExecutionResult;
}

export class TerminalSessionService<Context> {
  private sessions: TerminalSessionRecord[] = [];
  private listeners = new Set<(sessions: readonly TerminalSessionRecord[]) => void>();
  private sequence = 0;
  private abortControllers = new Map<string, AbortController>();

  private readonly backend: TerminalCommandBackend<Context>;
  private readonly initialCwd: string;

  constructor(backend: TerminalCommandBackend<Context>, initialCwd = "/") {
    this.backend = backend;
    this.initialCwd = initialCwd;
  }

  list(): readonly TerminalSessionRecord[] { return this.sessions.map((session) => structuredClone(session)); }

  subscribe(listener: (sessions: readonly TerminalSessionRecord[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.list());
    return () => this.listeners.delete(listener);
  }

  create(name = `Terminal ${this.sequence + 1}`): TerminalSessionRecord {
    const session: TerminalSessionRecord = {
      id: `terminal-${++this.sequence}`,
      name: name.trim() || `Terminal ${this.sequence}`,
      cwd: this.initialCwd,
      status: "idle",
      history: [],
      output: [],
      clearRevision: 0,
    };
    this.sessions = [...this.sessions, session];
    this.emit();
    return structuredClone(session);
  }

  rename(id: string, name: string): void {
    const nextName = name.trim();
    if (!nextName) return;
    this.sessions = this.sessions.map((session) => session.id === id ? { ...session, name: nextName } : session);
    this.emit();
  }

  clear(id: string): void {
    this.update(id, (session) => ({ ...session, output: [], clearRevision: session.clearRevision + 1 }));
  }

  close(id: string): void {
    this.abortControllers.get(id)?.abort();
    this.abortControllers.delete(id);
    this.sessions = this.sessions.filter((session) => session.id !== id);
    this.emit();
  }

  cancel(id: string): void {
    const controller = this.abortControllers.get(id);
    if (!controller) return;
    controller.abort();
    if (this.abortControllers.get(id) === controller) this.abortControllers.delete(id);
    this.update(id, (session) => ({ ...session, status: "idle" }));
  }

  async execute(id: string, command: string, context: Context): Promise<TerminalExecutionResult> {
    const current = this.sessions.find((session) => session.id === id);
    if (!current || current.status === "closed") throw new Error("This terminal session has ended.");
    if (current.status === "running") throw new Error("Wait for the current command to finish before entering another one.");
    const trimmed = command.trim();
    if (!trimmed) return { output: [] };
    this.update(id, (session) => ({ ...session, status: "running", history: [trimmed, ...session.history.filter((entry) => entry !== trimmed)].slice(0, 100) }));
    const controller = new AbortController();
    this.abortControllers.set(id, controller);
    try {
      const result = await this.backend.execute(trimmed, current, context, controller.signal);
      if (controller.signal.aborted || !this.sessions.some((session) => session.id === id)) return { output: [], status: "idle" };
      this.update(id, (session) => ({
        ...session,
        cwd: result.cwd ?? session.cwd,
        status: result.status ?? "idle",
        output: result.clearOutput ? [] : [...session.output, `$ ${trimmed}`, ...result.output].slice(-2000),
        clearRevision: session.clearRevision + (result.clearOutput ? 1 : 0),
      }));
      return result;
    } catch (error) {
      if (controller.signal.aborted || !this.sessions.some((session) => session.id === id)) {
        return { output: [], status: "idle" };
      }
      const message = error instanceof Error ? error.message : "Command failed.";
      this.update(id, (session) => ({ ...session, status: "idle", output: [...session.output, `$ ${trimmed}`, `\u001b[31m${message}\u001b[0m`].slice(-2000) }));
      throw error;
    } finally {
      if (this.abortControllers.get(id) === controller) this.abortControllers.delete(id);
    }
  }

  appendOutput(id: string, lines: string[]): void {
    this.update(id, (session) => ({ ...session, output: [...session.output, ...lines].slice(-2000) }));
  }

  private update(id: string, change: (session: TerminalSessionRecord) => TerminalSessionRecord): void {
    this.sessions = this.sessions.map((session) => session.id === id ? change(session) : session);
    this.emit();
  }

  private emit(): void { for (const listener of this.listeners) listener(this.list()); }
}
