import { afterEach, describe, expect, it, vi } from "vitest";

describe("browser Kokoro narration request sharing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  function createMockWorker(getGenerationCount: () => void) {
    return class MockWorker extends EventTarget {
      postMessage(message: { type: string; id?: number }) {
        if (message.type !== "generate" || message.id === undefined) return;
        getGenerationCount();
        const id = message.id;
        setTimeout(() => this.dispatchEvent(new MessageEvent("message", { data: {
          type: "audio",
          id,
          audio: new Blob([new Uint8Array([1, 2, 3])], { type: "audio/wav" }),
          durationSeconds: 1.25,
          generationMs: 540,
          device: "wasm",
        } })), 5);
      }
      terminate() {}
    };
  }

  it("deduplicates concurrent generation without letting one cancelled caller cancel another", async () => {
    let generationCount = 0;
    vi.stubGlobal("Worker", createMockWorker(() => { generationCount += 1; }));
    const { getBrowserKokoroNarration } = await import("./browserKokoroNarration");
    const firstController = new AbortController();
    const first = getBrowserKokoroNarration("A shared test sentence.", { signal: firstController.signal });
    const second = getBrowserKokoroNarration("A shared test sentence.");

    firstController.abort();

    await expect(first).rejects.toMatchObject({ name: "AbortError" });
    await expect(second).resolves.toMatchObject({ durationSeconds: 1.25, device: "wasm" });
    expect(generationCount).toBe(1);
  });

  it("allows a new request immediately after every subscriber cancels", async () => {
    let generationCount = 0;
    vi.stubGlobal("Worker", createMockWorker(() => { generationCount += 1; }));
    const { getBrowserKokoroNarration } = await import("./browserKokoroNarration");
    const controller = new AbortController();
    const cancelled = getBrowserKokoroNarration("Retry after cancellation.", { signal: controller.signal });
    await new Promise(resolve => setTimeout(resolve, 0));
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });

    await expect(getBrowserKokoroNarration("Retry after cancellation.")).resolves.toMatchObject({ durationSeconds: 1.25 });
    expect(generationCount).toBe(2);
  });
});
