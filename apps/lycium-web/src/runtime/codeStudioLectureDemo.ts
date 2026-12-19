import { assetPreviewKind } from "./codeStudioAssets";

const isDemoAsset = (content: string) => Boolean(assetPreviewKind(content)) || /^data:application\/(?:octet-stream|pdf);base64,[a-z0-9+/=]+$/i.test(content);

export type CodeStudioDemoFile = { name: string; lang: string; content: string };
type DemoPackageLock = Record<string, { requested: string; version: string; license?: string; integrity?: string; dependencies?: Record<string, string>; peerDependencies?: Record<string, string>; resolvedDependencies?: Record<string, string> }>;
export type CodeStudioDemoStage = { id: string; title: string; files: CodeStudioDemoFile[]; assets?: CodeStudioDemoFile[]; packages?: string[]; packageLock?: DemoPackageLock };
export type CodeStudioLectureDemo = { version: 1; projectName: string; entryFile?: string; stages: CodeStudioDemoStage[] };

export type DemoEdits = Record<string, Record<string, string>>;
/** Copy an authored stage into an independent editable Studio project. */
export function demoStageProject(demo: CodeStudioLectureDemo, index: number, id: string) {
  const stage = demo.stages[index];
  if (!stage || !Number.isInteger(index)) throw new Error("Unknown demonstration step.");
  const files = [...stage.files, ...(stage.assets ?? [])].map(file => ({
    id: file.name, name: file.name, content: file.content,
    lang: (/\.(html?|md|markdown|pug)$/i.test(file.name) ? "html" : /\.(css|scss|sass|less|styl)$/i.test(file.name) ? "css" : "js") as "html" | "css" | "js",
  }));
  return { id, name: demo.projectName + " - " + stage.title, files, entryFile: demo.entryFile,
    packages: [...(stage.packages ?? [])], browserPackageLock: structuredClone(stage.packageLock ?? {}) };
}
/** Restore only edits for files in this exact authored artifact revision. */
export function parseDemoEdits(value: unknown, demo: CodeStudioLectureDemo): DemoEdits {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid saved demo work.");
  const result: DemoEdits = {};
  let bytes = 0;
  for (const stage of demo.stages) {
    const edits = (value as Record<string, unknown>)[stage.id];
    if (!edits || typeof edits !== "object" || Array.isArray(edits)) continue;
    for (const file of stage.files) {
      const text = (edits as Record<string, unknown>)[file.name];
      if (typeof text !== "string") continue;
      bytes += new TextEncoder().encode(text).byteLength;
      if (bytes > 2 * 1024 * 1024) throw new Error("Saved demo work exceeds 2 MiB.");
      (result[stage.id] ??= {})[file.name] = text;
    }
  }
  return result;
}

/** Restrict authored playback to bundled assets and the existing browser module CDN. */
export function restrictLecturePreview(srcDoc: string): string {
  const policy = "default-src 'none'; script-src 'unsafe-inline' blob: data: https://esm.sh; style-src 'unsafe-inline' https://esm.sh; img-src data: blob: https://esm.sh; font-src data: https://esm.sh; media-src data: blob:; connect-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  return srcDoc.replace(/<head\b[^>]*>/i, head => `${head}<meta http-equiv="Content-Security-Policy" content="${policy}">`);
}

type DemoProject = { name: string; entryFile?: string; packages?: string[]; browserPackageLock?: DemoPackageLock; files: CodeStudioDemoFile[] };

/** Compare authored snapshots without running learner code. */
export function compareDemoStageFiles(previous: CodeStudioDemoFile[], current: CodeStudioDemoFile[]) {
  const before = new Map(previous.map(file => [file.name, file.content]));
  const after = new Map(current.map(file => [file.name, file.content]));
  return [...new Set([...before.keys(), ...after.keys()])].sort().flatMap(name => {
    const oldContent = before.get(name);
    const newContent = after.get(name);
    if (oldContent === newContent) return [];
    return [{ name, kind: oldContent === undefined ? "added" as const : newContent === undefined ? "removed" as const : "modified" as const,
      before: oldContent ?? "", after: newContent ?? "" }];
  });
}
function demoInputs(project: DemoProject) {
  return {
    files: project.files.filter(file => !file.content.startsWith("data:")).map(({ name, lang, content }) => ({ name, lang, content })),
    assets: project.files.filter(file => isDemoAsset(file.content)).map(({ name, lang, content }) => ({ name, lang, content })),
    packages: project.packages ?? [],
    packageLock: Object.fromEntries(Object.entries(project.browserPackageLock ?? {}).map(([name, lock]) => [
      name, { requested: lock.requested, version: lock.version, ...(lock.license ? { license: lock.license } : {}), ...(lock.integrity ? { integrity: lock.integrity } : {}), ...(lock.dependencies ? { dependencies: lock.dependencies } : {}), ...(lock.peerDependencies ? { peerDependencies: lock.peerDependencies } : {}), ...(lock.resolvedDependencies ? { resolvedDependencies: lock.resolvedDependencies } : {}) },
    ])),
  };
}
export function buildCodeStudioLectureDemo(project: DemoProject, snapshots: { id: string; createdAt: number; project: DemoProject }[]): CodeStudioLectureDemo {
  const history = [...snapshots].sort((left, right) => left.createdAt - right.createdAt).slice(-11);
  const stages = history.map((snapshot, index) => ({
    id: snapshot.id,
    title: `Step ${index + 1}`,
    ...demoInputs(snapshot.project),
  })).filter((stage) => stage.files.length);
  const latestProject = history.at(-1)?.project;
  if (!latestProject || JSON.stringify(demoInputs(latestProject)) !== JSON.stringify(demoInputs(project))) stages.push({
    id: "current-draft",
    title: `Step ${stages.length + 1} · Current draft`,
    ...demoInputs(project),
  });
  const bounded = stages.slice(-12);
  const candidate: CodeStudioLectureDemo = { version: 1, projectName: project.name, ...(project.entryFile ? { entryFile: project.entryFile } : {}), stages: bounded };
  while (candidate.stages.length > 1 && new TextEncoder().encode(JSON.stringify(candidate)).byteLength > 2 * 1024 * 1024) candidate.stages.shift();
  return parseCodeStudioLectureDemo(candidate);
}

export function parseCodeStudioLectureDemo(value: unknown): CodeStudioLectureDemo {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid Code Studio lecture demonstration.");
  const demo = value as Partial<CodeStudioLectureDemo>;
  if (demo.version !== 1 || typeof demo.projectName !== "string" || !demo.projectName.trim() || demo.projectName.length > 200 || !Array.isArray(demo.stages) || demo.stages.length < 1 || demo.stages.length > 12) throw new Error("Unsupported Code Studio lecture demonstration.");
  let totalBytes = 0;
  const stages = demo.stages.map((stage, index) => {
    if (!stage || typeof stage.id !== "string" || !/^[A-Za-z0-9._:-]{1,120}$/.test(stage.id) || typeof stage.title !== "string" || !stage.title.trim() || stage.title.length > 120 || !Array.isArray(stage.files) || stage.files.length > 100) throw new Error(`Invalid Code Studio demo step ${index + 1}.`);
    const seen = new Set<string>();
    const files = stage.files.map((file) => {
      if (!file || typeof file.name !== "string" || !file.name.trim() || file.name.startsWith("/") || file.name.split(/[\\/]/).includes("..") || file.name.length > 240 || seen.has(file.name) || typeof file.lang !== "string" || typeof file.content !== "string" || file.content.startsWith("data:")) throw new Error(`Invalid source file in Code Studio demo step ${index + 1}.`);
      seen.add(file.name);
      totalBytes += new TextEncoder().encode(file.content).byteLength;
      return { name: file.name, lang: file.lang, content: file.content };
    });
    if (!files.length) throw new Error(`Code Studio demo step ${index + 1} has no source files.`);
    const assets = (stage.assets ?? []).map(asset => {
      if (!asset || typeof asset.name !== "string" || asset.name.startsWith("/") || asset.name.split(/[\\/]/).includes("..") || asset.name.length > 240 || seen.has(asset.name) || typeof asset.content !== "string" || !isDemoAsset(asset.content)) throw new Error("Invalid demonstration asset.");
      seen.add(asset.name);
      totalBytes += new TextEncoder().encode(asset.content).byteLength;
      return { name: asset.name, lang: typeof asset.lang === "string" ? asset.lang : "js", content: asset.content };
    });
    const packages = stage.packages ?? [];
    if (!Array.isArray(packages) || packages.length > 50 || packages.some(pkg => typeof pkg !== "string" || !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+(?:@[a-z0-9.^~*+_-]+)?$/i.test(pkg))) throw new Error("Invalid demonstration dependencies.");
    const packageLock: DemoPackageLock = {};
    if (stage.packageLock !== undefined) {
      if (!stage.packageLock || typeof stage.packageLock !== "object" || Array.isArray(stage.packageLock) || Object.keys(stage.packageLock).length > 50) throw new Error("Invalid demonstration package lock.");
      for (const [name, lock] of Object.entries(stage.packageLock)) {
        if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || !lock || typeof lock.requested !== "string" || lock.requested.length > 100 || typeof lock.version !== "string" || !/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i.test(lock.version) || (lock.license !== undefined && (typeof lock.license !== "string" || lock.license.length > 100))) throw new Error("Invalid demonstration package lock.");
        if (lock.integrity !== undefined && (typeof lock.integrity !== "string" || !/^sha(?:256|384|512)-[A-Za-z0-9+/]+={0,2}$/.test(lock.integrity))) throw new Error("Invalid demonstration package integrity.");
        packageLock[name] = { requested: lock.requested, version: lock.version, ...(lock.license ? { license: lock.license } : {}), ...(lock.integrity ? { integrity: lock.integrity } : {}) };
        for (const field of ["dependencies", "peerDependencies", "resolvedDependencies"] as const) {
          const value = lock[field];
          if (value === undefined) continue;
          if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length > 200 || Object.entries(value).some(([key, range]) => !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(key) || typeof range !== "string" || range.length > 200)) throw new Error("Invalid demonstration dependency metadata.");
          if (field === "resolvedDependencies" && Object.values(value).some(version => !/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i.test(version))) throw new Error("Invalid demonstration dependency version.");
          packageLock[name][field] = { ...value };
        }
      }
    }
    return { id: stage.id, title: stage.title, files, ...(assets.length ? { assets } : {}), ...(packages.length ? { packages } : {}), ...(Object.keys(packageLock).length ? { packageLock } : {}) };
  });
  if (totalBytes > 2 * 1024 * 1024) throw new Error("Code Studio demonstration source exceeds 2 MiB.");
  if (demo.entryFile !== undefined && (typeof demo.entryFile !== "string" || demo.entryFile.startsWith("/") || demo.entryFile.split(/[\\/]/).includes(".."))) throw new Error("Code Studio demo entry file is invalid.");
  return { version: 1, projectName: demo.projectName.trim(), ...(demo.entryFile ? { entryFile: demo.entryFile } : {}), stages };
}
