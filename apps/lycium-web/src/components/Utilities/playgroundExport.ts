import type { SandboxProject } from "./codePlaygroundHelpers";
import { escapeAttribute, playgroundConfig, preparePlaygroundProject, resourceTags } from "./playgroundPipeline";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import { studioCdnUrl } from "../../runtime/codeStudioCdnUrl";

function packageName(pkg: string) {
  return pkg.startsWith("@") ? pkg.replace(/^(@[^/]+\/[^@]+)@.*$/, "$1") : pkg.split("@")[0];
}

/** A self-contained HTML document except for explicitly configured CDN resources. */
export function portablePlaygroundHtml(compiled: SandboxProject): string {
  const config = playgroundConfig(compiled);
  const imports: Record<string, string> = {};
  for (const pkg of compiled.packages) {
    const name = packageName(pkg);
    const pinned = studioCdnUrl(name, compiled);
    imports[name] = pinned ?? `https://esm.sh/${pkg}`;
    const versioned = pinned?.split("?")[0] ?? `https://esm.sh/${pkg}`;
    imports[`${name}/`] = `${versioned}/`;
  }
  const assets = compiled.files.filter(f => f.content.startsWith("data:"));
  const resolve = (text: string) => assets.reduce((out, asset) => out.split(`/${asset.name}`).join(asset.content).split(asset.name).join(asset.content), text);
  const html = resolve(compiled.files.filter(f => f.lang === "html" && !f.content.startsWith("data:")).map(f => {
    const body = f.content.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? f.content.replace(/<!doctype[^>]*>|<\/?(?:html|head|body)\b[^>]*>|<title\b[^>]*>[\s\S]*?<\/title\s*>/gi, "");
    return body.replace(/<script\b(?=[^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script\s*>/gi, "");
  }).join("\n"));
  const css = resolve(compiled.files.filter(f => f.lang === "css").map(f => f.content).join("\n")).replace(/<\/style/gi, "<\\/style");
  const js = compiled.files.find(f => f.name === compiled.entryFile && f.lang === "js") ?? compiled.files.find(f => f.lang === "js" && !f.content.startsWith("data:"));
  const script = js ? resolve(js.content).replace(/<\/script/gi, "<\\/script") : "";
  return `<!doctype html>
<html lang="${escapeAttribute(config.language)}" class="${escapeAttribute(config.htmlClass)}">
<head><meta charset="utf-8">${config.viewport ? '<meta name="viewport" content="width=device-width, initial-scale=1">' : ""}
<title>${escapeAttribute(config.title || compiled.name)}</title>
${config.head}
<script type="importmap">${JSON.stringify({ imports }).replace(/</g, "\\u003c")}</script>
${compiled.tailwind ? '<script src="https://cdn.tailwindcss.com"></script>' : ""}
${resourceTags(config.resources)}
<style>${css}</style></head>
<body class="${escapeAttribute(config.bodyClass)}">${html}
${script ? `<script type="module">${script}</script>` : ""}
</body></html>`;
}

export async function buildPlaygroundExport(project: SandboxProject) {
  const compiled = await compileSandboxProject(await preparePlaygroundProject(project));
  const html = portablePlaygroundHtml(compiled);
  const external = Boolean(compiled.packages.length || playgroundConfig(project).resources.some(r => r.enabled) || project.tailwind);
  return {
    html, compiled,
    readme: `# ${project.name}\n\nOpen dist/index.html in a modern browser.\n\n${external ? "This build uses external CDN resources and requires an internet connection." : "No external dependencies are configured."}\n\nOriginal editable files are in src/. The playground.json file preserves project settings.\n`,
  };
}
