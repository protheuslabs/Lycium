import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { TerminalCommandBackend, TerminalExecutionResult, TerminalSessionRecord } from "./terminalSessionService";

export interface BrowserTerminalContext {
  project: SandboxProject;
}

export interface BrowserTerminalResult extends TerminalExecutionResult {
  project?: SandboxProject;
}

function tokenize(command: string): string[] {
  const result: string[] = [];
  let value = "";
  let quote: "'" | '"' | null = null;
  let escaping = false;
  for (const character of command) {
    if (escaping) { value += character; escaping = false; continue; }
    if (character === "\\" && quote !== "'") { escaping = true; continue; }
    if (quote) { if (character === quote) quote = null; else value += character; continue; }
    if (character === "'" || character === '"') { quote = character; continue; }
    if (/\s/.test(character)) { if (value) { result.push(value); value = ""; } continue; }
    value += character;
  }
  if (escaping) value += "\\";
  if (quote) throw new Error("Unclosed quote in command.");
  if (value) result.push(value);
  return result;
}

export function resolveProjectPath(path: string, cwd = "/"): string {
  const initial = path.startsWith("/") ? [] : cwd.split("/").filter(Boolean);
  const segments = path.startsWith("/") ? path.split("/") : [...initial, ...path.split("/")];
  const resolved: string[] = [];
  for (const segment of segments) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (!resolved.length) throw new Error("Path must stay inside the project.");
      resolved.pop();
    } else if (segment.includes("\0")) throw new Error("Path contains an invalid character.");
    else resolved.push(segment);
  }
  return `/${resolved.join("/")}`;
}

function projectFolders(project: SandboxProject): Set<string> {
  const folders = new Set(["/"]);
  for (const folder of project.folders ?? []) {
    const absolute = resolveProjectPath(folder);
    folders.add(absolute);
    const parts = absolute.split("/").filter(Boolean);
    for (let index = 1; index < parts.length; index++) folders.add(`/${parts.slice(0, index).join("/")}`);
  }
  for (const file of project.files) {
    const parts = file.name.split("/").filter(Boolean);
    for (let index = 1; index < parts.length; index++) folders.add(`/${parts.slice(0, index).join("/")}`);
  }
  return folders;
}

function relativeToRoot(path: string): string { return path.replace(/^\//, ""); }
function parentPath(path: string): string { const parts = path.split("/").filter(Boolean); parts.pop(); return `/${parts.join("/")}`; }
function basename(path: string): string { return path.split("/").filter(Boolean).at(-1) ?? "/"; }
function languageForPath(path: string): SandboxProject["files"][number]["lang"] {
  const name = path.toLowerCase();
  return name.endsWith(".html") || name.endsWith(".htm") ? "html" : name.endsWith(".css") ? "css" : "js";
}

function withFolders(project: SandboxProject, folders: Set<string>): SandboxProject {
  return { ...project, folders: [...folders].filter((folder) => folder !== "/").map(relativeToRoot).sort() };
}

export function executeBrowserFilesystemCommand(command: string, session: Readonly<TerminalSessionRecord>, context: BrowserTerminalContext): BrowserTerminalResult {
  const args = tokenize(command);
  const [name, ...parameters] = args;
  if (!name) return { cwd: session.cwd, output: [] };
  let project = context.project;
  const cwd = session.cwd || "/";
  const folders = projectFolders(project);
  const target = (path = ".") => resolveProjectPath(path === "~" ? "/" : path, cwd);
  const fileAt = (absolute: string) => project.files.find((file) => `/${file.name}` === absolute);
  const output = (lines: string[] = [], nextCwd = cwd, changed = false): BrowserTerminalResult => ({ cwd: nextCwd, output: lines, ...(changed ? { project } : {}) });

  switch (name) {
    case "help":
      return output([
        "Browser project commands (operate only on this project's virtual files):",
        "  ls [path] · pwd · cd [path] · mkdir [-p] path · touch path",
        "  cat path · cp source destination · mv source destination · rm [-r] path",
        "  clear · help",
        "This is not an operating-system shell. npm, network, and process commands are not available.",
      ]);
    case "pwd": return output([cwd]);
    case "clear": return { cwd, output: [], clearOutput: true };
    case "ls": {
      const pathArg = parameters.find((parameter) => !parameter.startsWith("-")) ?? ".";
      const directory = target(pathArg);
      if (!folders.has(directory)) throw new Error(`ls: no such directory: ${pathArg}`);
      const prefix = directory === "/" ? "/" : `${directory}/`;
      const entries = new Map<string, boolean>();
      for (const folder of folders) if (folder.startsWith(prefix) && folder !== directory) {
        const child = folder.slice(prefix.length).split("/")[0];
        if (child) entries.set(child, true);
      }
      for (const file of project.files) {
        const absolute = `/${file.name}`;
        if (parentPath(absolute) !== directory) continue;
        entries.set(basename(absolute), false);
      }
      const lines = [...entries].sort(([left], [right]) => left.localeCompare(right)).map(([entry, isFolder]) => `${isFolder ? "\u001b[34m" : ""}${entry}${isFolder ? "/\u001b[0m" : ""}`);
      return output(lines.length ? lines : ["(empty)"]);
    }
    case "cd": {
      if (parameters.length > 1) throw new Error("cd: expected zero or one path.");
      const next = target(parameters[0] ?? "/");
      if (!folders.has(next)) throw new Error(`cd: no such directory: ${parameters[0] ?? "/"}`);
      return output([], next);
    }
    case "mkdir": {
      const recursive = parameters[0] === "-p";
      const paths = parameters.filter((parameter) => parameter !== "-p");
      if (!paths.length) throw new Error("mkdir: missing path.");
      for (const path of paths) {
        const absolute = target(path);
        if (absolute === "/") continue;
        if (!recursive && folders.has(absolute)) throw new Error(`mkdir: directory already exists: ${path}`);
        const parent = parentPath(absolute);
        if (!recursive && !folders.has(parent)) throw new Error(`mkdir: parent directory does not exist: ${parent}`);
        if (recursive) {
          const parts = absolute.split("/").filter(Boolean);
          for (let index = 1; index <= parts.length; index++) folders.add(`/${parts.slice(0, index).join("/")}`);
        } else folders.add(absolute);
      }
      project = withFolders(project, folders);
      return output(paths.map((path) => `created ${path}`), cwd, true);
    }
    case "touch": {
      if (!parameters.length) throw new Error("touch: missing path.");
      for (const path of parameters) {
        const absolute = target(path);
        const parent = parentPath(absolute);
        if (folders.has(absolute)) throw new Error(`touch: is a directory: ${path}`);
        if (!folders.has(parent)) throw new Error(`touch: parent directory does not exist: ${parent}`);
        if (!fileAt(absolute)) project = { ...project, files: [...project.files, { id: crypto.randomUUID(), name: relativeToRoot(absolute), lang: languageForPath(absolute), content: "" }] };
      }
      return output(parameters.map((path) => `created ${path}`), cwd, true);
    }
    case "cat": {
      if (!parameters.length) throw new Error("cat: missing path.");
      return output(parameters.flatMap((path) => {
        const absolute = target(path);
        const file = fileAt(absolute);
        if (!file) throw new Error(`cat: no such file: ${path}`);
        if (file.content.startsWith("data:")) throw new Error(`cat: ${path} is a binary asset and cannot be printed as text.`);
        return file.content.split("\n");
      }));
    }
    case "cp":
    case "mv": {
      if (parameters.length !== 2) throw new Error(`${name}: expected source and destination paths.`);
      const source = target(parameters[0]);
      const destinationInput = target(parameters[1]);
      if (folders.has(source)) throw new Error(`${name}: directory operations are not supported; use mkdir or move files individually.`);
      const sourceFile = fileAt(source);
      if (!sourceFile) throw new Error(`${name}: no such file: ${parameters[0]}`);
      const destination = folders.has(destinationInput) ? `${destinationInput === "/" ? "" : destinationInput}/${basename(source)}` : destinationInput;
      if (folders.has(destination)) throw new Error(`${name}: destination is a directory.`);
      if (!folders.has(parentPath(destination))) throw new Error(`${name}: destination directory does not exist.`);
      if (fileAt(destination)) throw new Error(`${name}: destination already exists: ${parameters[1]}`);
      if (name === "cp") project = { ...project, files: [...project.files, { ...sourceFile, id: crypto.randomUUID(), name: relativeToRoot(destination) }] };
      else project = {
        ...project,
        entryFile: project.entryFile === sourceFile.name ? relativeToRoot(destination) : project.entryFile,
        files: project.files.map((file) => file.id === sourceFile.id ? { ...file, name: relativeToRoot(destination), lang: languageForPath(destination) } : file),
      };
      return output([`${name === "cp" ? "copied" : "moved"} ${parameters[0]} → ${parameters[1]}`], cwd, true);
    }
    case "rm": {
      const recursive = parameters[0] === "-r" || parameters[0] === "-rf";
      const path = parameters.find((parameter) => !parameter.startsWith("-"));
      if (!path) throw new Error("rm: missing path.");
      const absolute = target(path);
      if (absolute === "/") throw new Error("rm: refusing to remove the project root.");
      if (fileAt(absolute)) {
        if (project.files.length <= 1) throw new Error("rm: a project must keep at least one file.");
        const files = project.files.filter((file) => `/${file.name}` !== absolute);
        const removedName = relativeToRoot(absolute);
        project = {
          ...project,
          files,
          entryFile: project.entryFile === removedName ? (files.find((file) => file.lang === "js" && !file.content.startsWith("data:")) ?? files.find((file) => !file.content.startsWith("data:")))?.name : project.entryFile,
        };
        return output([`removed ${path}`], cwd, true);
      }
      if (!folders.has(absolute)) throw new Error(`rm: no such file or directory: ${path}`);
      const descendants = project.files.some((file) => `/${file.name}`.startsWith(`${absolute}/`)) || [...folders].some((folder) => folder !== absolute && folder.startsWith(`${absolute}/`));
      if (descendants && !recursive) throw new Error(`rm: directory is not empty: ${path}; use rm -r to remove its contents.`);
      if (recursive) {
        const files = project.files.filter((file) => !`/${file.name}`.startsWith(`${absolute}/`));
        if (!files.length) throw new Error("rm: a project must keep at least one file.");
        project = {
          ...project,
          files,
          entryFile: project.entryFile?.startsWith(`${relativeToRoot(absolute)}/`)
            ? (files.find((file) => file.lang === "js" && !file.content.startsWith("data:")) ?? files.find((file) => !file.content.startsWith("data:")))?.name
            : project.entryFile,
        };
        for (const folder of [...folders]) if (folder === absolute || folder.startsWith(`${absolute}/`)) folders.delete(folder);
        project = withFolders(project, folders);
      } else { folders.delete(absolute); project = withFolders(project, folders); }
      const nextCwd = cwd === absolute || cwd.startsWith(`${absolute}/`) ? parentPath(absolute) : cwd;
      return output([`removed ${path}`], nextCwd, true);
    }
    default: throw new Error(`${name}: command not available in the browser project environment. Type help for supported commands.`);
  }
}

export const browserFilesystemBackend: TerminalCommandBackend<BrowserTerminalContext> = {
  descriptor: {
    id: "browser-project-filesystem",
    label: "Browser project filesystem",
    execution: "project-filesystem",
    processExecution: false,
    supportsCancellation: false,
  },
  execute: (command, session, context) => executeBrowserFilesystemCommand(command, session, context),
};
