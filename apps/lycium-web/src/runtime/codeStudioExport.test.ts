import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { studioArchive, studioArchiveBase64 } from "./codeStudioExport";

describe("portable Studio archives", () => {
  const files = [{ id: "1", name: "src/index.js", lang: "js" as const, content: "console.log(42)" },
    { id: "2", name: "image.png", lang: "html" as const, content: "data:image/png;base64,AQID" }];
  it("round trips text, binary data and empty directories", () => {
    const bytes = studioArchive(files, ["empty"]);
    const entries = unzipSync(Uint8Array.from(atob(studioArchiveBase64(bytes)), char => char.charCodeAt(0)));
    expect(strFromU8(entries["src/index.js"]!)).toBe("console.log(42)");
    expect([...entries["image.png"]!]).toEqual([1, 2, 3]);
    expect(entries["empty/"]).toBeDefined();
  });
  it("rejects traversal and duplicate paths", () => {
    expect(() => studioArchive([{ ...files[0]!, name: "../escape" }])).toThrow();
    expect(() => studioArchive([files[0]!, files[0]!])).toThrow();
  });
});
