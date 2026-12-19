import type { SandboxProject } from "./codePlaygroundHelpers";

export interface StudioFileUndo {
  before: SandboxProject;
  after: SandboxProject;
}

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Apply the inverse of a file operation without replacing unrelated edits. */
export function undoStudioFileOperation(current: SandboxProject, record: StudioFileUndo): SandboxProject {
  const { before, after } = record;
  if (current.id !== before.id || current.id !== after.id) throw new Error("Project does not match.");
  const oldFiles = new Map(before.files.map(file => [file.id, file]));
  const newFiles = new Map(after.files.map(file => [file.id, file]));
  const files = new Map(current.files.map(file => [file.id, file]));
  for (const id of new Set([...oldFiles.keys(), ...newFiles.keys()])) {
    const oldFile = oldFiles.get(id);
    const newFile = newFiles.get(id);
    if (equal(oldFile, newFile)) continue;
    if (!equal(files.get(id), newFile)) throw new Error("An affected file has changed since this operation.");
    if (oldFile) files.set(id, oldFile);
    else files.delete(id);
  }
  const names = new Set<string>();
  for (const file of files.values()) {
    if (names.has(file.name)) throw new Error("A file now occupies a restored path.");
    names.add(file.name);
  }
  const oldFolders = new Set(before.folders ?? []);
  const newFolders = new Set(after.folders ?? []);
  const folders = new Set(current.folders ?? []);
  for (const folder of new Set([...oldFolders, ...newFolders])) {
    if (oldFolders.has(folder) === newFolders.has(folder)) continue;
    if (folders.has(folder) !== newFolders.has(folder)) throw new Error("An affected folder has changed.");
    if (oldFolders.has(folder)) folders.add(folder);
    else {
      if ([...files.values()].some(file => file.name.startsWith(folder + "/")) ||
          [...folders].some(path => path.startsWith(folder + "/") && oldFolders.has(path) === newFolders.has(path))) {
        throw new Error("A new item exists inside an affected folder.");
      }
      folders.delete(folder);
    }
  }
  const result = { ...current, files: [...files.values()], folders: [...folders] };
  for (const key of ["entryFile", "previewDocument"] as const) {
    if (equal(before[key], after[key])) continue;
    if (!equal(current[key], after[key])) throw new Error("An affected project setting has changed.");
    result[key] = before[key];
  }
  if (!equal(before.files.find(f => f.name === "package.json"), after.files.find(f => f.name === "package.json"))) {
    result.browserPackageLock = undefined;
    result.browserTypeFiles = undefined;
  }
  return result;
}
