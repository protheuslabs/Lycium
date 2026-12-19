import { describe, expect, it } from "vitest";
import { buildSandboxedSrcDoc, type SandboxProject } from "./codePlaygroundHelpers";

describe("preview asset URLs", () => {
  it("resolves nested references without replacing ordinary text or external URLs", () => {
    const project: SandboxProject = { id: "assets", name: "Assets", packages: [], files: [
      { id: "html", name: "pages/index.html", lang: "html", content: '<p>assets/logo.png</p><img src="../assets/logo.png" srcset="../assets/logo.png 1x, https://example.com/logo.png 2x"><a href="https://example.com/assets/logo.png">link</a>' },
      { id: "css", name: "styles/main.css", lang: "css", content: '.logo{background:url("../assets/logo.png")}' },
      { id: "logo", name: "assets/logo.png", lang: "js", content: "data:image/png;base64,AQID" },
    ] };
    const { srcDoc } = buildSandboxedSrcDoc(project, "test");
    expect(srcDoc).toContain('<p>assets/logo.png</p>');
    expect(srcDoc).toContain('<img src="data:image/png;base64,AQID" srcset="data:image/png;base64,AQID 1x, https://example.com/logo.png 2x">');
    expect(srcDoc).toContain('url("data:image/png;base64,AQID")');
    expect(srcDoc).toContain('href="https://example.com/assets/logo.png"');
  });
});
