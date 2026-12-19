import { expect, it } from "vitest";
import { assetPreviewKind, inspectProjectAssets, moveReferencedAsset, removeUnreferencedAsset } from "./codeStudioAssets";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Assets", packages: [], files: [
  { id: "css", name: "src/style.css", lang: "css", content: "body { background: url('../img/a.png?v=1') }" },
  { id: "img", name: "img/a.png", lang: "js", content: "data:image/png;base64,YWJj" },
  { id: "other", name: "img/b.png", lang: "js", content: "data:image/png;base64,YWJj" },
] };
it("protects and relocates responsive and unquoted HTML assets", () => {
  const source: SandboxProject = { ...project, files: [
    { id: "html", name: "index.html", lang: "html", content: '<img src=img/a.png srcset="img/a.png 1x, img/b.png 2x">' },
    ...project.files.slice(1),
  ] };
  expect(inspectProjectAssets(source).missing).toEqual([]);
  expect(() => removeUnreferencedAsset(source, "img/b.png")).toThrow(/references/);
  const moved = moveReferencedAsset(source, "img/b.png", "img/large.png");
  expect(moved.files[0]?.content).toBe('<img src=img/a.png srcset="img/a.png 1x, ./img/large.png 2x">');
  expect(inspectProjectAssets(moved).missing).toEqual([]);
});
it("only permits supported passive asset previews", () => {
  expect(assetPreviewKind("data:image/png;base64,YWJj")).toBe("image");
  expect(assetPreviewKind("data:audio/ogg;base64,YWJj")).toBe("audio");
  expect(assetPreviewKind("data:video/mp4;base64,YWJj")).toBe("video");
  expect(assetPreviewKind("data:font/woff2;base64,YWJj")).toBe("font");
  expect(assetPreviewKind("data:text/html;base64,YWJj")).toBeNull();
  expect(assetPreviewKind("https://example.com/image.png")).toBeNull();
});
it("resolves and relocates public-root asset URLs without exposing the public directory", () => {
  const source: SandboxProject = { ...project, folders: ["public/brand"], files: [
    { id: "html", name: "index.html", lang: "html", content: '<img src="/logo.png?v=1">' },
    { id: "logo", name: "public/logo.png", lang: "js", content: "data:image/png;base64,YWJj" },
  ] };
  expect(inspectProjectAssets(source).missing).toEqual([]);
  expect(() => removeUnreferencedAsset(source, "public/logo.png")).toThrow(/references/);
  const moved = moveReferencedAsset(source, "public/logo.png", "public/brand/logo.png");
  expect(moved.files[0]?.content).toBe('<img src="/brand/logo.png?v=1">');
  expect(inspectProjectAssets(moved).missing).toEqual([]);
});
it("repairs multiple references once even when the filesystem also rewrites them", () => {
  const source = { ...project, files: [
    { id: "html", name: "index.html", lang: "html" as const, content: '<img src="./img/a.png?v=1"><img src="./img/a.png#icon">' },
    ...project.files,
  ] };
  const moved = moveReferencedAsset(source, "img/a.png", "src/new.png");
  expect(moved.files[0]!.content).toBe('<img src="./src/new.png?v=1"><img src="./src/new.png#icon">');
  expect(inspectProjectAssets(moved).missing).toEqual([]);
});
it("finds nested references, updates moves and protects referenced assets", () => {
  expect(inspectProjectAssets(project).assets[0]).toMatchObject({ name: "img/a.png", bytes: 3, references: ["src/style.css"] });
  expect(() => removeUnreferencedAsset(project, "img/a.png")).toThrow(/references/);
  const moved = moveReferencedAsset(project, "img/a.png", "src/new.png");
  expect(moved.files[0]?.content).toContain("./new.png?v=1");
  expect(inspectProjectAssets(moved).missing).toEqual([]);
  expect(removeUnreferencedAsset(moved, "img/b.png").files).toHaveLength(2);
});
