import { expect, it } from "vitest";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { buildSandboxedSrcDoc } from "./codePlaygroundHelpers";
import { createStudioAssetResolver, studioPreviewCss } from "./codeStudioPreviewAssets";

const project: SandboxProject = { id: "assets", name: "Assets", packages: [], files: [
  { id: "css", name: "src/styles/main.css", lang: "css", content: 'body { background: url("../img/bg.png") }' },
  { id: "img", name: "src/img/bg.png", lang: "js", content: "data:image/png;base64,YWJj" },
] };

it("resolves nested assets identically for initial and live CSS", () => {
  const css = studioPreviewCss(project);
  expect(css).toContain('url("data:image/png;base64,YWJj")');
  expect(buildSandboxedSrcDoc(project, "test").srcDoc).toContain(css);
  expect(createStudioAssetResolver(project)('url("/missing.png")', "src/main.css")).toBe('url("/missing.png")');
  const edited = { ...project, files: project.files.map(file => file.id === "css" ? { ...file, content: file.content.replace("background", "background-image") } : file) };
  expect(studioPreviewCss(edited)).toContain('background-image: url("data:image/png;base64,YWJj")');
});
