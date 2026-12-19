import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { mergeStudioImports, readStudioArchive } from "./codeStudioProjectImports";
import type { SandboxProject } from "./codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Project", packages: [], files: [
  { id: "existing", name: "src/main.ts", lang: "js", content: "old" },
] };

describe("project archive imports", () => {
  it("preserves nested source and binary assets", async () => {
    const bytes = zipSync({ "src/main.ts": strToU8("export const n = 1"), "public/img.png": new Uint8Array([1, 2, 3]) });
    const result = await readStudioArchive(new File([new Uint8Array(bytes)], "project.zip"));
    expect(result.folders).toEqual(["src", "public"]);
    expect(result.files[0]).toMatchObject({ name: "src/main.ts", content: "export const n = 1" });
    expect(result.files[1]).toMatchObject({ name: "public/img.png", content: "data:image/png;base64,AQID" });
    const replaced = mergeStudioImports(project, result.files, result.folders, "replace");
    expect(replaced.project.files[0]).toMatchObject({ id: "existing", content: "export const n = 1" });
    expect(mergeStudioImports(project, result.files, result.folders, "skip").project.files).toHaveLength(2);
    expect(mergeStudioImports(project, result.files, result.folders, "keep-both").project.files[1]?.name).toBe("src/main (2).ts");
    expect(project.files[0]?.content).toBe("old");
  });

  it("rejects traversal before merging", async () => {
    const bytes = zipSync({ "../escape.txt": strToU8("bad") });
    await expect(readStudioArchive(new File([new Uint8Array(bytes)], "bad.zip"))).rejects.toThrow("Unsafe archive path");
  });
});
