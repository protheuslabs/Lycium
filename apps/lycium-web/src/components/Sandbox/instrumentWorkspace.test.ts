import { afterEach, describe, expect, it, vi } from "vitest";
import { flushInstrumentDocument, registerInstrumentDocumentProvider } from "./instrumentWorkspace";

describe("instrument workspace handoff", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("publishes the latest in-memory document synchronously before navigation", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("structuredClone", (value: unknown) => JSON.parse(JSON.stringify(value)));
    vi.stubGlobal("window", { localStorage: {
      setItem: (key: string, value: string) => values.set(key, value),
      getItem: (key: string) => values.get(key) ?? null,
    } });
    let current = { version: 1 };
    const unregister = registerInstrumentDocumentProvider("molecule", () => current);
    current = { version: 2 };

    expect(flushInstrumentDocument("molecule")).toBe(true);
    expect(JSON.parse(values.get("lycium-instrument-workspace-v1:molecule") ?? "{}").document).toEqual({ version: 2 });
    unregister();
    expect(flushInstrumentDocument("molecule")).toBe(false);
  });

  it("reports failed serialization instead of navigating with stale data", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("structuredClone", (value: unknown) => JSON.parse(JSON.stringify(value)));
    vi.stubGlobal("window", { localStorage: {
      setItem: (key: string, value: string) => values.set(key, value),
      getItem: (key: string) => values.get(key) ?? null,
    } });
    const unregister = registerInstrumentDocumentProvider("atom", () => { throw new Error("not ready"); });
    expect(flushInstrumentDocument("atom")).toBe(false);
    unregister();
  });
});
