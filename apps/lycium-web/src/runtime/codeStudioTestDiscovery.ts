import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

/** File discovery does not execute project code. */
export function discoverStudioTests(project: SandboxProject) {
  return project.files.filter(file => !file.content.startsWith("data:") && /(?:\.test|\.spec)\.[cm]?[jt]sx?$/i.test(file.name))
    .map(file => ({ path: file.name, fileId: file.id })).sort((a, b) => a.path.localeCompare(b.path));
}
