import { expect, it } from "vitest";
import { inspectProjectAssets, moveReferencedAsset, removeUnreferencedAsset } from "./codeStudioAssets";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Assets", packages: [], files: [
  { id: "css", name: "src/style.css", lang: "css", content: "body { background: url('../img/a.png?v=1') }" },
  { id: "img", name: "img/a.png", lang: "js", content: "data:image/png;base64,YWJj" },
  { id: "other", name: "img/b.png", lang: "js", content: "data:image/png;base64,YWJj" },
] };
it("finds nested references, updates moves and protects referenced assets", () => {
  expect(inspectProjectAssets(project).assets[0]).toMatchObject({ name: "img/a.png", bytes: 3, references: ["src/style.css"] });
  expect(() => removeUnreferencedAsset(project, "img/a.png")).toThrow(/references/);
  const moved = moveReferencedAsset(project, "img/a.png", "src/new.png");
  expect(moved.files[0]?.content).toContain("./new.png?v=1");
  expect(inspectProjectAssets(moved).missing).toEqual([]);
  expect(removeUnreferencedAsset(moved, "img/b.png").files).toHaveLength(2);
});
