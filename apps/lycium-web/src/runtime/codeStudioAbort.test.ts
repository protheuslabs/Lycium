import { describe, expect, it } from "vitest";
import { waitForStudioTask } from "./codeStudioAbort";

describe("cancellable shared tasks", () => {
  it("rejects promptly on cancellation without cancelling shared work", async () => {
    let finish!: (value: number) => void;
    const work = new Promise<number>(resolve => { finish = resolve; });
    const controller = new AbortController();
    const cancelled = waitForStudioTask(work, controller.signal);
    const other = waitForStudioTask(work);
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
    finish(42);
    await expect(other).resolves.toBe(42);
  });
  it("propagates failures and already-aborted signals", async () => {
    await expect(waitForStudioTask(Promise.reject(new Error("failed")), new AbortController().signal)).rejects.toThrow("failed");
    const controller = new AbortController(); controller.abort();
    await expect(waitForStudioTask(Promise.resolve(1), controller.signal)).rejects.toMatchObject({ name: "AbortError" });
  });
});
