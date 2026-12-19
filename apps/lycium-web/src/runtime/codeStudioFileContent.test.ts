import { describe, expect, it } from "vitest";
import { isStudioTextFile, studioBytesToDataUrl, studioDataUrlToBytes, studioMimeType } from "./codeStudioFileContent";

describe("project file content", () => {
  it("round trips arbitrary binary bytes without UTF-8 decoding", () => {
    const bytes = Uint8Array.from({ length: 70000 }, (_, i) => i % 256);
    const url = studioBytesToDataUrl(bytes, studioMimeType("assets/model.glb"));
    expect(url.startsWith("data:application/octet-stream;base64,")).toBe(true);
    expect(studioDataUrlToBytes(url)).toEqual(bytes);
    expect(isStudioTextFile("assets/model.glb")).toBe(false);
    expect(isStudioTextFile("src/App.vue")).toBe(true);
    expect(isStudioTextFile(".gitignore")).toBe(true);
  });
  it("rejects non-base64 data URLs instead of silently writing empty files", () => {
    expect(() => studioDataUrlToBytes("data:text/plain,hello")).toThrow();
  });
});
