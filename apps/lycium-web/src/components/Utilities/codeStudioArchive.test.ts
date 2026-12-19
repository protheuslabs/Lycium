import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { MAX_CODE_ARCHIVE_BYTES, readCodeArchive } from "./codeStudioArchive";

function zip(entries: Record<string, Uint8Array>) {
  return new File([zipSync(entries)], "project.zip");
}

describe("code archive boundaries", () => {
  it("reads nested Unicode source files", async () => {
    const entries = await readCodeArchive(zip({ "src/index.html": strToU8("<p>こんにちは</p>") }));
    expect(new TextDecoder().decode(entries["src/index.html"])).toBe("<p>こんにちは</p>");
  });
  it("rejects traversal and case conflicts", async () => {
    await expect(readCodeArchive(zip({ "../secret": strToU8("x") }))).rejects.toThrow("Unsafe");
    await expect(readCodeArchive(zip({ "index.html": strToU8("a"), "INDEX.html": strToU8("b") }))).rejects.toThrow("Conflicting");
  });
  it("rejects oversized expanded content and malformed archives", async () => {
    await expect(readCodeArchive(zip({ "large.txt": new Uint8Array(MAX_CODE_ARCHIVE_BYTES + 1) }))).rejects.toThrow("Expanded");
    await expect(readCodeArchive(new File(["not a zip"], "bad.zip"))).rejects.toThrow();
  });
});
