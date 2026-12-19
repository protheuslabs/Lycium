import { expect, it } from "vitest";
import { studioBuildDiagnostics } from "./codeStudioBuild";

it("preserves individual compiler locations with editor-style columns", () => {
  const error = { errors: [
    { text: "Unexpected token", location: { file: "src/app.ts", line: 4, column: 2, length: 3 } },
    { text: "Missing module", location: null },
  ] };
  expect(studioBuildDiagnostics(error)).toEqual([
    { message: "Unexpected token", file: "src/app.ts", line: 4, column: 3, length: 3 },
    { message: "Missing module" },
  ]);
});

it("handles ordinary errors without fabricating locations", () => {
  expect(studioBuildDiagnostics(new Error("Build unavailable"))).toEqual([{ message: "Build unavailable" }]);
  expect(studioBuildDiagnostics({ errors: [null] })).toEqual([{ message: "[object Object]" }]);
});
