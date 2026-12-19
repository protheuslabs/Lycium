import { strToU8, zipSync } from "fflate";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

/** Portable source archive shared by downloads and permissioned agent exports. */
export function studioArchive(files: SandboxProject["files"], folders: string[] = []): Uint8Array<ArrayBuffer> {
  const entries: Record<string, Uint8Array> = Object.create(null) as Record<string, Uint8Array>;
  if (files.length > 2000 || folders.length > 2000) throw new Error("Project exceeds export limits.");
  const add = (path: string, bytes: Uint8Array) => {
    if (!path || path.startsWith("/") || path.split("/").some(part => !part || part === "." || part === ".." || part.includes("\\"))) throw new Error("Invalid archive path.");
    if (Object.hasOwn(entries, path)) throw new Error("Duplicate archive path.");
    entries[path] = bytes;
  };
  let size = 0;
  for (const file of files) {
    const binary = file.content.match(/^data:[^;]+;base64,(.*)$/s);
    const bytes = binary ? Uint8Array.from(atob(binary[1]!), char => char.charCodeAt(0)) : strToU8(file.content);
    size += bytes.length;
    if (size > 32 * 1024 * 1024) throw new Error("Project exceeds export limits.");
    add(file.name, bytes);
  }
  for (const folder of folders) if (folder) { add(folder.replace(/\/$/, ""), new Uint8Array()); const path = folder.replace(/\/$/, ""); entries[path + "/"] = entries[path]!; delete entries[path]; }
  return zipSync(entries);
}

export function studioArchiveBase64(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

export async function studioBuildArchive(project: SandboxProject, signal?: AbortSignal) {
  const { buildPlaygroundPages } = await import("../components/Utilities/playgroundExport");
  const pages = await buildPlaygroundPages(project, signal);
  const readme = `# ${project.name}\n\nServe the dist directory with a static HTTP server. Open the desired HTML entry page.\n\nEditable source is in src/. External CDN dependencies require network access.\n`;
  return studioArchive([
    ...project.files.map(file => ({ ...file, name: `src/${file.name}` })),
    ...pages.map(page => ({ id: "dist:" + page.name, name: `dist/${page.name}`, lang: "html" as const, content: page.html })),
    { id: "config", name: "playground.json", lang: "js", content: JSON.stringify(project, null, 2) },
    { id: "readme", name: "README.md", lang: "html", content: readme },
  ]);
}
