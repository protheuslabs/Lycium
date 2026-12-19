import type { SandboxProject } from "./codePlaygroundHelpers";
import { studioArchive } from "../../runtime/codeStudioExport";
export function downloadFile(file: SandboxProject["files"][number]) {
  const blob = file.content.startsWith("data:") ? null : new Blob([file.content], { type: "text/plain;charset=utf-8" });
  const url = blob ? URL.createObjectURL(blob) : file.content;
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name.split("/").at(-1) ?? file.name;
  anchor.click();
  if (blob) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadArchive(name: string, files: SandboxProject["files"], folderPaths: string[] = []) {
  const blob = new Blob([studioArchive(files, folderPaths)], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${name.replace(/[^a-z0-9-_]+/gi, "-") || "sandbox"}.zip`;
  anchor.click();
  URL.revokeObjectURL(url);
}

