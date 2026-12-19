import { expect, it } from "vitest";
import { discoverStudioTests } from "./codeStudioTestDiscovery";

it("discovers sorted source test files without executing or including assets", () => {
  const files = ["src/z.spec.ts", "src/main.ts", "src/a.test.js", "src/image.test.js"].map((name, index) => ({
    id: String(index), name, lang: "js" as const, content: index === 3 ? "data:application/octet-stream;base64,AA==" : "",
  }));
  expect(discoverStudioTests({ id: "p", name: "p", packages: [], files })).toEqual([
    { path: "src/a.test.js", fileId: "2" }, { path: "src/z.spec.ts", fileId: "0" },
  ]);
});
