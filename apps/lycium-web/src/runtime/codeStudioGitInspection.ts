import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { openStudioGit } from "./codeStudioGit";
import { compareStudioText } from "./codeStudioDiff";
import { projectPath } from "./codeStudioFilesystem";

/** Compare the authoritative editor buffer to the committed Git object. */
export async function inspectGitDiff(repo: Awaited<ReturnType<typeof openStudioGit>>, project: SandboxProject, rawPath: string) {
  const path = projectPath(rawPath).slice(1);
  if (!path || path.split("/").some(part => part.toLowerCase() === ".git")) throw new Error("Invalid Git path.");
  const file = project.files.find(item => item.name === path);
  const bytes = await repo.headFile(path);
  if (!file && !bytes) throw new Error("File does not exist in the editor or HEAD.");
  if (file?.content.startsWith("data:")) throw new Error("Binary files cannot be displayed as text diffs.");
  const before = bytes ? new TextDecoder("utf-8", { fatal: true }).decode(bytes) : "";
  if (before.length + (file?.content.length ?? 0) > 200_000) throw new Error("Diff exceeds the 200,000 character limit.");
  const after = file?.content ?? "";
  return { path, before, after, lines: compareStudioText(before, after) };
}
