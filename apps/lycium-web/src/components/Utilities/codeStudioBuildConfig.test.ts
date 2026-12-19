import { describe, expect, it } from "vitest";
import { studioAliasPaths, studioBuildConfig } from "./codeStudioBuildConfig";

describe("project-local TypeScript configuration", () => {
  it("resolves inherited paths relative to the declaring config and applies overrides", () => {
    const config = studioBuildConfig({ files: [
      { name: "tsconfig.json", content: '{"extends":"./config/base","compilerOptions":{"target":"ES2020"}}' },
      { name: "config/base.json", content: '{"compilerOptions":{"baseUrl":"../src","paths":{"@/*":["*"]},"strict":true}}' }
    ] });
    expect(config.compilerOptions).toMatchObject({ target: "ES2020", strict: true });
    expect(studioAliasPaths("@/value", config)).toContain("src/value");
  });

  it("rejects cycles, missing files, escaping paths and package configurations", () => {
    const read = (parent: string) => studioBuildConfig({ files: [
      { name: "tsconfig.json", content: JSON.stringify({ extends: parent }) },
      { name: "base.json", content: '{"extends":"./tsconfig.json"}' }
    ] });
    expect(() => read("./base")).toThrow(/Circular/);
    expect(() => read("./missing")).toThrow(/Missing/);
    expect(() => read("../outside")).toThrow(/inside the project/);
    expect(() => read("@tsconfig/node")).toThrow(/project-local/);
  });

  it("resolves path mappings without baseUrl relative to their config", () => {
    const config = studioBuildConfig({ files: [
      { name: "tsconfig.json", content: '{"extends":"./config/base.json"}' },
      { name: "config/base.json", content: '{"compilerOptions":{"paths":{"@/*":["../src/*"]}}}' }
    ] });
    expect(studioAliasPaths("@/value", config)[0]).toBe("src/value");
  });
});
