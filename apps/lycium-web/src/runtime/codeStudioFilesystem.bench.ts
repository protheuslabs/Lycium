import { bench, describe } from "vitest";
import { transferProjectPath, writeProjectText } from "./codeStudioFilesystem";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

function fixture(count: number): SandboxProject {
  return {
    id: "benchmark", name: "Synthetic workspace", packages: [],
    files: Array.from({ length: count }, (_, i) => ({
      id: String(i), name: `src/group${i % 10}/file${i}.js`, lang: "js",
      content: `export const value = ${i};\n`,
    })),
  };
}

for (const count of [10, 100, 1000]) {
  const project = fixture(count);
  describe(`Code Studio filesystem: ${count} files`, () => {
    bench("edit one file", () => {
      writeProjectText(project, project.files[0]!.name, "export const value = -1;");
    });
    bench("copy directory", () => {
      transferProjectPath(project, "src/group0", "backup", "copy");
    });
  });
}
