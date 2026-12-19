import { describe, expect, it } from "vitest";
import { StudioOperations } from "./codeStudioOperations";

describe("operation lifecycle", () => {
  it("counts cancelled but still running tasks against the limit", async () => {
    const operations = new StudioOperations();
    let finish!: () => void;
    const pending = operations.run("p", "build", () => new Promise<void>(resolve => { finish = resolve; }));
    const id = operations.list("p")[0]!.id;
    operations.cancel("p", id);
    const others = Array.from({ length: 19 }, () => operations.start("p", "build"));
    expect(() => operations.start("p", "build")).toThrow(/Too many/);
    finish();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(operations.start("p", "build")).toBeDefined();
    for (const item of others) operations.finish(item.id, "complete");
    expect(operations.list("p").find(item => item.id === id)?.state).toBe("cancelled");
  });
});
