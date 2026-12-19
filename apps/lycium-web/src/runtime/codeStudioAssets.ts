import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { projectPath, removeProjectPath, transferProjectPath } from "./codeStudioFilesystem";

export type AssetReference = { from: string; target: string; literal: string; start: number; end: number };
const assetPattern = /\.(?:png|jpe?g|gif|webp|avif|svg|woff2?|ttf|otf|mp[34]|wav|ogg|m4a|webm|ico|pdf|csv|json)(?:[?#].*)?$/i;

/** Only passive media types may be previewed; never embed arbitrary HTML. */
export function assetPreviewKind(content: string): "image" | "audio" | "video" | "font" | null {
  const mime = content.match(/^data:([^;,]+);base64,[a-z0-9+/=]+$/i)?.[1]?.toLowerCase();
  if (!mime) return null;
  if (["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif", "image/svg+xml", "image/x-icon", "image/vnd.microsoft.icon"].includes(mime)) return "image";
  if (["audio/mpeg", "audio/wav", "audio/x-wav", "audio/ogg", "audio/mp4", "audio/webm"].includes(mime)) return "audio";
  if (["video/mp4", "video/webm", "video/ogg"].includes(mime)) return "video";
  if (["font/woff", "font/woff2", "font/ttf", "font/otf", "application/font-woff", "application/x-font-ttf", "application/vnd.ms-fontobject"].includes(mime)) return "font";
  return null;
}

/** Conservative literal references only; dynamic expressions cannot be proven unused. */
export function findAssetReferences(project: SandboxProject) {
  const references: AssetReference[] = [];
  const paths = new Set(project.files.map(file => file.name));
  for (const file of project.files) {
    if (file.content.startsWith("data:") || !/\.(?:html?|css|[cm]?[jt]sx?|vue|svelte|scss|less|md)$/i.test(file.name)) continue;
    if (/\.(?:html?|vue|svelte|[cm]?[jt]sx?)$/i.test(file.name)) {
      // HTML srcset entries are unquoted within the attribute value.
      const attributes = /\b(srcset|src|href|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
      for (const match of file.content.matchAll(attributes)) {
        const value = match[2] ?? match[3] ?? match[4] ?? "";
        const offset = (match.index ?? 0) + match[0].indexOf(value, match[0].indexOf("=") + 1);
        const entries = match[1]?.toLowerCase() === "srcset" ? [...value.matchAll(/(?:^|,)\s*([^\s,]+)(?:\s+[^,]*)?/g)] : null;
        for (const entry of entries ?? [null]) {
          const literal = entry?.[1] ?? value;
          if (!assetPattern.test(literal) || /^(?:[a-z]+:|\/\/|#)/i.test(literal)) continue;
          try {
            const clean = literal.split(/[?#]/)[0]!;
            const resolved = projectPath(clean, file.name.split("/").slice(0, -1).join("/")).slice(1);
            const target = clean.startsWith("/") && paths.has("public/" + resolved) ? "public/" + resolved : resolved;
            const start = offset + (entry ? (entry.index ?? 0) + entry[0].indexOf(literal) : 0);
            references.push({ from: file.name, target, literal, start, end: start + literal.length });
          } catch { /* Outside the project. */ }
        }
      }
    }
    const pattern = /(["'`])([^"'`\n]+)\1|url\(\s*([^\s)'"]+)\s*\)/g;
    for (const match of file.content.matchAll(pattern)) {
      const literal = match[2] ?? match[3];
      if (!literal || !assetPattern.test(literal) || /^(?:[a-z]+:|\/\/|#)/i.test(literal) || literal.includes("${")) continue;
      const clean = literal.split(/[?#]/)[0]!;
      try {
        const resolved = projectPath(clean, file.name.split("/").slice(0, -1).join("/")).slice(1);
        const target = clean.startsWith("/") && paths.has("public/" + resolved) ? "public/" + resolved : resolved;
        const start = (match.index ?? 0) + match[0].indexOf(literal);
        if (references.some(ref => ref.from === file.name && ref.start === start)) continue;
        references.push({ from: file.name, target, literal, start, end: start + literal.length });
      } catch { /* Outside the project. */ }
    }
  }
  return references;
}

export function inspectProjectAssets(project: SandboxProject) {
  const references = findAssetReferences(project);
  const names = new Set(project.files.map(file => file.name));
  return {
    assets: project.files.filter(file => assetPattern.test(file.name) || file.content.startsWith("data:")).map(file => ({
      name: file.name, bytes: file.content.startsWith("data:") && file.content.includes(";base64,")
        ? Math.floor((file.content.split(",")[1]?.replace(/=+$/, "").length ?? 0) * 3 / 4)
        : new TextEncoder().encode(file.content).length,
      references: references.filter(ref => ref.target === file.name).map(ref => ref.from),
    })),
    missing: references.filter(ref => !names.has(ref.target)),
  };
}

export function moveReferencedAsset(project: SandboxProject, from: string, to: string) {
  const source = projectPath(from).slice(1), destination = projectPath(to).slice(1);
  if (!project.files.some(file => file.name === source)) throw new Error("Asset file not found.");
  const references = findAssetReferences(project).filter(ref => ref.target === source);
  const moved = transferProjectPath(project, source, destination, "move");
  const files = moved.files.map(file => {
    const refs = references.filter(ref => ref.from === file.name).sort((a, b) => b.start - a.start);
    if (!refs.length) return file;
    // Offsets refer to the original source. The filesystem move may already
    // have repaired some literals, so never apply old offsets to its output.
    let content = project.files.find(original => original.id === file.id)?.content ?? file.content;
    for (const ref of refs) {
      const base = file.name.split("/").slice(0, -1);
      const target = destination.split("/");
      while (base.length && target.length && base[0] === target[0]) { base.shift(); target.shift(); }
      const relative = [...base.map(() => ".."), ...target].join("/");
      const suffix = ref.literal.slice(ref.literal.split(/[?#]/)[0]!.length);
      const replacement = (ref.literal.startsWith("/") ? "/" + destination.replace(/^public\//, "") : relative.startsWith(".") ? relative : "./" + relative) + suffix;
      content = content.slice(0, ref.start) + replacement + content.slice(ref.end);
    }
    return content === file.content ? file : { ...file, content };
  });
  return { ...moved, files };
}

export function removeUnreferencedAsset(project: SandboxProject, name: string) {
  const path = projectPath(name).slice(1);
  if (findAssetReferences(project).some(ref => ref.target === path)) throw new Error("Asset has detected references.");
  if (!inspectProjectAssets(project).assets.some(asset => asset.name === path)) throw new Error("Not an asset.");
  return removeProjectPath(project, path);
}
