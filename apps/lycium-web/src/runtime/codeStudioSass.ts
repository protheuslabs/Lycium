import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

/** Sass's importer resolves only files in the virtual project; it never reads the host filesystem. */
export async function compileStudioSass(source: string, filename: string, files: SandboxProject["files"]) {
  const sass = await import("sass");
  const sources = new Map(files.filter(file => /\.(?:scss|sass|css)$/i.test(file.name) && !file.content.startsWith("data:"))
    .map(file => [file.name.replace(/^\/+/, ""), file.content]));
  const base = new URL(filename.replace(/^\/+/, ""), "lycium-sass:/");
  const importer: import("sass").Importer<"sync"> = {
    canonicalize(url, context) {
      if (/^sass:/.test(url)) return null;
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url) && !url.startsWith("lycium-sass:/")) throw new Error("External Sass imports are unavailable in browser builds.");
      const resolved = new URL(url, context.containingUrl ?? base);
      if (resolved.protocol !== "lycium-sass:" || resolved.host) return null;
      const path = decodeURIComponent(resolved.pathname.slice(1));
      const slash = path.lastIndexOf("/");
      const dir = path.slice(0, slash + 1), name = path.slice(slash + 1);
      const candidates = [path, dir + "_" + name, ...["scss", "sass", "css"].flatMap(ext => [path + "." + ext, dir + "_" + name + "." + ext, path + "/_index." + ext, path + "/index." + ext])];
      const found = candidates.find(candidate => sources.has(candidate));
      if (!found) throw new Error("Sass project file not found: " + url);
      return new URL(found, "lycium-sass:/");
    },
    load(url) {
      const path = decodeURIComponent(url.pathname.slice(1));
      const contents = sources.get(path);
      if (contents === undefined) throw new Error("Sass project file not found: " + path);
      return { contents, syntax: path.endsWith(".sass") ? "indented" : path.endsWith(".css") ? "css" : "scss" };
    },
  };
  return sass.compileString(source, { syntax: filename.endsWith(".sass") ? "indented" : "scss", url: base, importers: [importer] }).css;
}
