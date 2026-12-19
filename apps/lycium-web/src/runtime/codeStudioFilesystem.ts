import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export function projectPath(path: string, cwd = "/"): string {
  if (/[\\\0]/.test(path)) throw new Error("Path contains an invalid character.");
  const parts: string[] = [];
  for (const part of (path.startsWith("/") ? path : cwd + "/" + path).split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) throw new Error("Path must stay inside the project.");
      parts.pop();
    } else parts.push(part);
  }
  return "/" + parts.join("/");
}

export function projectDirectories(project: SandboxProject): Set<string> {
  const directories = new Set<string>(["/"]);
  const add = (path: string) => {
    const parts = projectPath(path).split("/").filter(Boolean);
    for (let i = 1; i <= parts.length; i++) directories.add("/" + parts.slice(0, i).join("/"));
  };
  for (const folder of project.folders ?? []) add(folder);
  for (const file of project.files) add(file.name.split("/").slice(0, -1).join("/"));
  return directories;
}

export function transferProjectPath(project: SandboxProject, from: string, to: string, mode: "copy" | "move"): SandboxProject {
  const source = projectPath(from), destination = projectPath(to);
  const directories = projectDirectories(project);
  const files = new Map(project.files.map(file => [projectPath(file.name), file]));
  if (source === "/" || destination === "/") throw new Error("Cannot transfer the project root.");
  if (!directories.has(source) && !files.has(source)) throw new Error("Source does not exist.");
  if (source === destination) return project;
  if (destination.startsWith(source + "/")) throw new Error("Cannot transfer a directory into itself.");
  if (directories.has(destination) || files.has(destination)) throw new Error("Destination already exists.");
  const parent = destination.slice(0, destination.lastIndexOf("/")) || "/";
  if (!directories.has(parent)) throw new Error("Destination directory does not exist.");
  const selected = (path: string) => path === source || path.startsWith(source + "/");
  const rewrite = (path: string) => destination + path.slice(source.length);
  const nextFiles = project.files.flatMap(file => {
    const path = projectPath(file.name);
    if (!selected(path)) return [file];
    const updated = { ...file, id: mode === "copy" ? crypto.randomUUID() : file.id, name: rewrite(path).slice(1) };
    return mode === "copy" ? [file, updated] : [updated];
  });
  const nextFolders = [...directories].filter(path => path !== "/").flatMap(path => {
    if (!selected(path)) return [path.slice(1)];
    return mode === "copy" ? [path.slice(1), rewrite(path).slice(1)] : [rewrite(path).slice(1)];
  });
  const entry = project.entryFile && projectPath(project.entryFile);
  return { ...project, files: nextFiles, folders: [...new Set(nextFolders)].sort(),
    entryFile: mode === "move" && entry && selected(entry) ? rewrite(entry).slice(1) : project.entryFile };
}

export function writeProjectText(project: SandboxProject, path: string, content: string): SandboxProject {
  const absolute = projectPath(path);
  const directories = projectDirectories(project);
  if (absolute === "/" || directories.has(absolute)) throw new Error("Path is a directory.");
  const parent = absolute.slice(0, absolute.lastIndexOf("/")) || "/";
  if (!directories.has(parent)) throw new Error("parent directory does not exist.");
  const name = absolute.slice(1);
  const existing = project.files.find(file => file.name === name);
  if (existing?.content.startsWith("data:")) throw new Error("Cannot overwrite a binary asset with text.");
  const lang = /\.html?$/i.test(name) ? "html" : /\.(?:css|scss|sass)$/i.test(name) ? "css" : "js";
  const next: SandboxProject = { ...project, ...(name === "package.json" && existing?.content !== content ? { browserPackageLock: undefined, browserTypeFiles: undefined } : {}), files: existing
    ? project.files.map(file => file.id === existing.id ? { ...file, content } : file)
    : [...project.files, { id: crypto.randomUUID(), name, lang, content }] };
  return next;
}

export function createProjectDirectory(project: SandboxProject, path: string, recursive = false): SandboxProject {
  const absolute = projectPath(path), directories = projectDirectories(project);
  if (absolute === "/") return project;
  if (project.files.some(file => projectPath(file.name) === absolute)) throw new Error("A file exists at this path.");
  if (directories.has(absolute)) {
    if (recursive) return project;
    throw new Error("Directory already exists.");
  }
  const parent = absolute.slice(0, absolute.lastIndexOf("/")) || "/";
  if (!recursive && !directories.has(parent)) throw new Error("parent directory does not exist.");
  const parts = absolute.slice(1).split("/");
  for (let i = 1; i <= parts.length; i++) {
    const current = parts.slice(0, i).join("/");
    if (project.files.some(file => file.name === current)) throw new Error("A file exists at this path.");
    directories.add("/" + current);
  }
  return { ...project, folders: [...directories].filter(item => item !== "/").map(item => item.slice(1)).sort() };
}

export function removeProjectPath(project: SandboxProject, path: string, recursive = false): SandboxProject {
  const absolute = projectPath(path), directories = projectDirectories(project);
  if (absolute === "/") throw new Error("Refusing to remove the project root.");
  const selected = (name: string) => name === absolute || name.startsWith(absolute + "/");
  const exists = directories.has(absolute) || project.files.some(file => projectPath(file.name) === absolute);
  if (!exists) throw new Error("Path does not exist.");
  const files = project.files.filter(file => !selected(projectPath(file.name)));
  if (!recursive && directories.has(absolute) && ([...directories].some(dir => dir !== absolute && selected(dir)) || files.length !== project.files.length)) {
    throw new Error("Directory is not empty; use recursive removal.");
  }
  if (!files.length) throw new Error("A project must keep at least one file.");
  const entry = project.entryFile && projectPath(project.entryFile);
  return { ...project, files, folders: [...directories].filter(dir => dir !== "/" && !selected(dir)).map(dir => dir.slice(1)).sort(),
    entryFile: entry && selected(entry) ? (files.find(file => file.lang === "js" && !file.content.startsWith("data:")) ?? files.find(file => !file.content.startsWith("data:")))?.name : project.entryFile };
}

/** Apply a selection atomically: callers retain the original project on any conflict. */
export function editProjectSelection(project: SandboxProject, paths: string[], operation: "copy" | "move" | "delete", targetDirectory = "/"): SandboxProject {
  const unique = [...new Set(paths.map(path => projectPath(path)))];
  if (unique.includes("/")) throw new Error("Cannot edit the project root.");
  const roots = unique.filter(path => !unique.some(parent => parent !== path && path.startsWith(parent + "/")));
  const target = projectPath(targetDirectory);
  let next = project;
  for (const path of roots) {
    next = operation === "delete"
      ? removeProjectPath(next, path, true)
      : transferProjectPath(next, path, (target === "/" ? "" : target) + "/" + path.split("/").at(-1), operation);
  }
  return next;
}
