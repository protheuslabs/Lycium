import { describe, expect, it } from "vitest";
import { studioCdnUrl } from "./codeStudioCdnUrl";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const project: SandboxProject = {
  id: "p", name: "Pinned", files: [], packages: ["react@19.2.0", "react-dom@^19.0.0"],
  browserPackageLock: {
    react: { requested: "19.2.0", version: "19.2.0" },
    "react-dom": { requested: "^19.0.0", version: "19.2.0", peerDependencies: { react: "^19.0.0" } },
  },
};
describe("pinned CDN imports", () => {
  it("pins subpaths and compatible shared dependencies", () => {
    expect(studioCdnUrl("react-dom/client", project)).toBe("https://esm.sh/react-dom@19.2.0/client?deps=react%4019.2.0");
    expect(studioCdnUrl("react", project)).toBe("https://esm.sh/react@19.2.0");
  });
  it("does not use stale locks or override incompatible peers", () => {
    expect(studioCdnUrl("react", { ...project, packages: ["react@18.0.0"] })).toBeNull();
    expect(studioCdnUrl("react-dom/client", { ...project, packages: ["react@18.0.0", "react-dom@^19.0.0"] })).not.toContain("deps=");
    expect(studioCdnUrl("https://example.com/x", project)).toBeNull();
  });
});
