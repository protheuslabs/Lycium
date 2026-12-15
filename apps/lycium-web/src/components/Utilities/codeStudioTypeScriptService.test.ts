import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as ts from "typescript";
import { describe, expect, it } from "vitest";
import { createCodeStudioTypeScriptService } from "./codeStudioTypeScriptService";

const libraryDirectory = join(process.cwd(), "node_modules/typescript/lib");
const libraries = Object.fromEntries(readdirSync(libraryDirectory)
  .filter((name) => /^lib\..+\.d\.ts$/.test(name))
  .map((name) => [name, readFileSync(join(libraryDirectory, name), "utf8")]));

describe("Code Studio TypeScript language service", () => {
  it("checks types across project files and resolves imported symbol definitions", () => {
    const service = createCodeStudioTypeScriptService(ts, libraries);
    const user = { id: "user", name: "src/user.ts", content: "export type User = { name: string };\nexport const getUser = (): User => ({ name: 'Ada' });" };
    const appContent = "import { getUser } from './user';\nconst user = getUser();\nuser.age;";
    const app = { id: "app", name: "src/app.ts", content: appContent };
    service.update([user, app]);

    expect(service.diagnostics()).toEqual(expect.arrayContaining([
      expect.objectContaining({ fileId: "app", code: 2339, message: expect.stringContaining("age") }),
    ]));
    expect(service.definition(app.name, appContent.indexOf("getUser();"))).toMatchObject({ fileId: "user", fileName: "src/user.ts", line: 2 });
  });
});
