export type CodeStudioDemoFile = { name: string; lang: string; content: string };
export type CodeStudioDemoStage = { id: string; title: string; files: CodeStudioDemoFile[] };
export type CodeStudioLectureDemo = { version: 1; projectName: string; entryFile?: string; stages: CodeStudioDemoStage[] };

export function buildCodeStudioLectureDemo(project: { name: string; entryFile?: string; files: { name: string; lang: string; content: string }[] }, snapshots: { id: string; createdAt: number; project: { name: string; files: { name: string; lang: string; content: string }[] } }[]): CodeStudioLectureDemo {
  const history = [...snapshots].sort((left, right) => left.createdAt - right.createdAt).slice(-11);
  const stages = history.map((snapshot, index) => ({
    id: snapshot.id,
    title: `Step ${index + 1}`,
    files: snapshot.project.files.filter((file) => !file.content.startsWith("data:")).map(({ name, lang, content }) => ({ name, lang, content })),
  })).filter((stage) => stage.files.length);
  const latestProject = history.at(-1)?.project;
  if (!latestProject || JSON.stringify(latestProject.files) !== JSON.stringify(project.files)) stages.push({
    id: "current-draft",
    title: `Step ${stages.length + 1} · Current draft`,
    files: project.files.filter((file) => !file.content.startsWith("data:")).map(({ name, lang, content }) => ({ name, lang, content })),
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
    return { id: stage.id, title: stage.title, files };
  });
  if (totalBytes > 2 * 1024 * 1024) throw new Error("Code Studio demonstration source exceeds 2 MiB.");
  if (demo.entryFile !== undefined && (typeof demo.entryFile !== "string" || demo.entryFile.startsWith("/") || demo.entryFile.split(/[\\/]/).includes(".."))) throw new Error("Code Studio demo entry file is invalid.");
  return { version: 1, projectName: demo.projectName.trim(), ...(demo.entryFile ? { entryFile: demo.entryFile } : {}), stages };
}
