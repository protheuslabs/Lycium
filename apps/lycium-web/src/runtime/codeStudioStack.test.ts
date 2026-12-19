import { describe, expect, it, vi } from "vitest";
import { studioStackFrames } from "./codeStudioStack";

describe("preview stack frames", () => {
  it("maps only preview locations and ignores external frames", () => {
    const map = vi.fn((line: number, column: number) => ({ fileName: "src/app.ts", line: line + 1, column }));
    const frames = studioStackFrames("Error: failed\n    at run (__lycium_bundle.js:12:4)\n    at https://example.com/__lycium_bundle.js:2:3\n    at __lycium_bundle.js:20:8", map);
    expect(frames).toHaveLength(2);
    expect(frames[0]).toMatchObject({ fileName: "src/app.ts", line: 13, column: 4 });
    expect(map).toHaveBeenCalledTimes(2);
  });
  it("omits unmappable locations", () => {
    expect(studioStackFrames("Error\n at about:srcdoc:2:1", () => null)).toEqual([]);
  });
});
