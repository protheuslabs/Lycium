import { describe, expect, it, vi } from "vitest";
import { TerminalSessionService, type TerminalCommandBackend } from "./terminalSessionService";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe("TerminalSessionService", () => {
  it("maintains independent sessions, history, cwd, and bounded output", async () => {
    const backend: TerminalCommandBackend<null> = { execute: (command) => ({ cwd: "/src", output: [command] }) };
    const service = new TerminalSessionService(backend);
    const first = service.create("One");
    const second = service.create("Two");
    await service.execute(first.id, "pwd", null);
    expect(service.list().find((session) => session.id === first.id)).toMatchObject({ cwd: "/src", history: ["pwd"], output: ["$ pwd", "pwd"] });
    expect(service.list().find((session) => session.id === second.id)).toMatchObject({ cwd: "/", output: [] });
    for (let index = 0; index < 2005; index++) service.appendOutput(first.id, [`line ${index}`]);
    expect(service.list().find((session) => session.id === first.id)?.output).toHaveLength(2000);
  });

  it("cancels stale executions without allowing their results to overwrite a later command", async () => {
    const older = deferred<{ output: string[] }>();
    let calls = 0;
    const backend: TerminalCommandBackend<null> = {
      execute: (command, _session, _context, signal) => {
        calls++;
        if (calls === 1) return older.promise;
        expect(signal.aborted).toBe(false);
        return { output: [command] };
      },
    };
    const service = new TerminalSessionService(backend);
    const session = service.create();
    const obsolete = service.execute(session.id, "old", null);
    service.cancel(session.id);
    await service.execute(session.id, "new", null);
    older.resolve({ output: ["stale result"] });
    await obsolete;
    expect(service.list()[0]).toMatchObject({ status: "idle", output: ["$ new", "new"] });
  });

  it("does not let a cancelled command rejection mark a newer command idle", async () => {
    const older = deferred<{ output: string[] }>();
    const newer = deferred<{ output: string[] }>();
    let calls = 0;
    const service = new TerminalSessionService<null>({ execute: (command) => {
      calls++;
      return command === "old" ? older.promise : newer.promise;
    } });
    const session = service.create();
    const stale = service.execute(session.id, "old", null);
    service.cancel(session.id);
    const current = service.execute(session.id, "new", null);
    older.reject(new Error("cancelled backend"));
    await stale;
    expect(service.list()[0].status).toBe("running");
    newer.resolve({ output: ["done"] });
    await current;
    expect(service.list()[0]).toMatchObject({ status: "idle", output: ["$ new", "done"] });
  });

  it("reports backend failures and keeps a session usable", async () => {
    const backend: TerminalCommandBackend<null> = { execute: vi.fn(() => { throw new Error("command failed"); }) };
    const service = new TerminalSessionService(backend);
    const session = service.create();
    await expect(service.execute(session.id, "bad", null)).rejects.toThrow("command failed");
    expect(service.list()[0]).toMatchObject({ status: "idle", output: ["$ bad", expect.stringContaining("command failed")] });
  });

  it("aborts and removes a closed session", async () => {
    const waiting = deferred<{ output: string[] }>();
    let signal: AbortSignal | undefined;
    const service = new TerminalSessionService<null>({ execute: (_command, _session, _context, commandSignal) => { signal = commandSignal; return waiting.promise; } });
    const session = service.create();
    const result = service.execute(session.id, "wait", null);
    service.close(session.id);
    expect(signal?.aborted).toBe(true);
    waiting.resolve({ output: ["late"] });
    await result;
    expect(service.list()).toEqual([]);
  });
});
