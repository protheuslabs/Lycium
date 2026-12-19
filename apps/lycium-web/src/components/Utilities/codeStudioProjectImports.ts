import { strFromU8 } from "fflate";
import { readCodeArchive } from "./codeStudioArchive";
import { inferLang, type SandboxProject } from "./codePlaygroundHelpers";

export function mimeTypeForFile(name: string) {
  const extension = name.split(".").at(-1)?.toLowerCase();
  const types: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", svg: "image/svg+xml", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", mp4: "video/mp4", webm: "video/webm", pdf: "application/pdf", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", ico: "image/x-icon" };
  return types[extension ?? ""] ?? "application/octet-stream";
}


type Imported = SandboxProject["files"][number];
export type ImportChoice = "replace" | "skip" | "keep-both";

export async function readStudioUploads(uploaded: FileList | File[]): Promise<Imported[]> {
  const selected = Array.from(uploaded);
  const firstPath = selected[0]?.webkitRelativePath;
  const root = firstPath ? firstPath.split("/")[0] : "";
  if (selected.length > 512 || selected.reduce((sum, file) => sum + file.size, 0) > 10 * 1024 * 1024) throw new Error("Import exceeds the 512-file / 10 MiB limit.");
  return Promise.all(selected.map(async file => {
    const relative = (file.webkitRelativePath || file.name).replace(/^\/+/, "");
    const name = root && relative.startsWith(root + "/") ? relative.slice(root.length + 1) : relative;
    if (name.split("/").some(part => !part || part === "." || part === ".." || part.includes("\\"))) throw new Error("Unsafe import path.");
    const isText = file.type.startsWith("text/") || /\.(html?|css|[cm]?js|tsx?|jsx?|json|md|txt|csv|svg|xml|ya?ml|toml)$/i.test(name);
    const content = isText ? await file.text() : await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return { id: crypto.randomUUID(), name, lang: inferLang(name), content };
  }));
}

export async function readStudioArchive(archive: File): Promise<{ files: Imported[]; folders: string[] }> {
  const entries = await readCodeArchive(archive);
  const files: Imported[] = [], folders = new Set<string>();
  for (const [entryName, bytes] of Object.entries(entries)) {
    const name = entryName.replace(/\\/g, "/");
    const parts = name.split("/").filter(Boolean);
    if (!parts.length) continue;
    const path = parts.join("/");
    const count = name.endsWith("/") ? parts.length : parts.length - 1;
    for (let i = 1; i <= count; i++) folders.add(parts.slice(0, i).join("/"));
    if (name.endsWith("/")) continue;
    const text = /\.(html?|css|[cm]?js|tsx?|jsx?|json|md|txt|csv|svg|xml|ya?ml|toml)$/i.test(path);
    const encoded = text ? "" : Array.from({ length: Math.ceil(bytes.length / 0x8000) }, (_, i) => String.fromCharCode(...bytes.subarray(i * 0x8000, (i + 1) * 0x8000))).join("");
    files.push({ id: crypto.randomUUID(), name: path, lang: inferLang(path), content: text ? strFromU8(bytes) : `data:${mimeTypeForFile(path)};base64,${btoa(encoded)}` });
  }
  return { files, folders: [...folders] };
}

export function mergeStudioImports(project: SandboxProject, incoming: Imported[], folders: string[], choice: ImportChoice) {
  const byName = new Map(project.files.map(file => [file.name, file]));
  const added: string[] = [];
  for (const file of incoming) {
    let name = file.name;
    const existing = byName.get(name);
    if (existing && choice === "skip") continue;
    if (existing && choice === "keep-both") {
      const dot = name.lastIndexOf("."), split = dot > name.lastIndexOf("/") ? dot : name.length;
      const stem = name.slice(0, split), extension = name.slice(split);
      let index = 2;
      do { name = stem + " (" + index++ + ")" + extension; } while (byName.has(name));
    }
    byName.set(name, { ...file, name, id: byName.get(name)?.id ?? file.id });
    added.push(name);
  }
  const parents = added.flatMap(name => name.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/")));
  return { project: { ...project, files: [...byName.values()], folders: [...new Set([...(project.folders ?? []), ...folders, ...parents])] }, firstId: added[0] ? byName.get(added[0])?.id : undefined };
}
