import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { projectPath } from "./codeStudioFilesystem";
import { strToU8, zipSync } from "fflate";
import { readCodeArchive } from "../components/Utilities/codeStudioArchive";
import { isStudioTextFile, studioBytesToDataUrl, studioDataUrlToBytes, studioMimeType } from "./codeStudioFileContent";
import { boundedGitHttp, publicGitUrl } from "./codeStudioGitTransport";

export type StudioMergeConflict = { path: string; base: string; ours: string; theirs: string };
export type StudioMergeResolution = { path: string; content: string };
export type StudioMergePlan = { ours: string; theirs: string; oursOid: string; theirsOid: string; conflicts: StudioMergeConflict[] };

/** Local Git repository per project. Explicit snapshots never overwrite the editor implicitly. */
export async function openStudioGit(project: SandboxProject) {
  // isomorphic-git expects Buffer in browser builds. Load it only for Git.
  if (!(globalThis as typeof globalThis & { Buffer?: unknown }).Buffer) {
    const { Buffer } = await import("buffer");
    (globalThis as typeof globalThis & { Buffer?: unknown }).Buffer = Buffer;
  }
  const [{ default: git }, { default: LightningFS }] = await Promise.all([
    import("isomorphic-git"), import("@isomorphic-git/lightning-fs"),
  ]);
  const fs = new LightningFS("lycium-git-" + project.id);
  const p = fs.promises;
  const dir = "/project";
  const exists = async (path: string) => { try { await p.stat(path); return true; } catch { return false; } };
  const mkdir = async (path: string) => {
    let current = "";
    for (const part of path.split("/").filter(Boolean)) {
      current += "/" + part;
      if (!(await exists(current))) await p.mkdir(current);
    }
  };
  await mkdir(dir);
  const initialized = await exists(dir + "/.git");
  const safePath = (name: string) => {
    const path = projectPath(name).slice(1);
    if (!path || path.split("/").some(part => part.toLowerCase() === ".git")) throw new Error("Reserved Git path.");
    return path;
  };
  // isomorphic-git's merge driver can receive only a basename. Never guess
  // between identically named files in different directories.
  const mergePaths = async (ours: string, theirs: string) => {
    const paths = new Set([...(await git.listFiles({ fs, dir, ref: ours })), ...(await git.listFiles({ fs, dir, ref: theirs }))]);
    return (name: string) => {
      if (name.includes("/") && paths.has(name)) return safePath(name);
      const matches = [...paths].filter(path => path.split("/").at(-1) === name);
      if (matches.length !== 1) throw new Error("Ambiguous merge driver path: " + name);
      return safePath(matches[0]!);
    };
  };
  const materializeMerge = async (branch: string) => {
    const tracked = await git.listFiles({ fs, dir });
    const oid = await git.resolveRef({ fs, dir, ref: branch });
    const committed = await git.listFiles({ fs, dir, ref: oid });
    await git.checkout({ fs, dir, ref: branch, force: true });
    for (const path of tracked) {
      if (committed.includes(path)) continue;
      const target = dir + "/" + safePath(path);
      if (await exists(target)) await p.unlink(target);
      await git.remove({ fs, dir, filepath: path });
    }
    for (const path of committed) {
      const target = dir + "/" + safePath(path);
      await mkdir(target.slice(0, target.lastIndexOf("/")));
      const { blob } = await git.readBlob({ fs, dir, oid, filepath: path });
      await p.writeFile(target, blob);
      await git.add({ fs, dir, filepath: path });
    }
  };
  const sync = async (currentProject: SandboxProject) => {
    if (!initialized && !(await exists(dir + "/.git"))) await git.init({ fs, dir, defaultBranch: "main" });
    const names = new Set(currentProject.files.map(file => safePath(file.name)));
    for (const file of currentProject.files) {
      const path = safePath(file.name);
      await mkdir(dir + "/" + path.split("/").slice(0, -1).join("/"));
      const content = file.content.startsWith("data:") ? studioDataUrlToBytes(file.content) : file.content;
      await p.writeFile(dir + "/" + path, content);
    }
    const matrix = await git.statusMatrix({ fs, dir });
    for (const [path, , work] of matrix) {
      if (work !== 0 && !names.has(path)) await p.unlink(dir + "/" + path);
    }
  };
  return {
    isRepository: () => exists(dir + "/.git/HEAD"),
    clonePublic: async (input: string) => {
      const url = publicGitUrl(input);
      if (await exists(dir + "/.git")) throw new Error("Clone requires a fresh project.");
      try {
        await git.clone({ fs, dir, url, http: boundedGitHttp(url), depth: 1, singleBranch: true, noTags: true });
        const paths = await git.listFiles({ fs, dir });
        if (paths.length > 500) throw new Error("Repository exceeds the 500-file limit.");
        return await git.currentBranch({ fs, dir, fullname: false });
      } catch (error) {
        const remove = async (path: string): Promise<void> => {
          const stat = await p.stat(path);
          if (!stat.isDirectory()) { await p.unlink(path); return; }
          for (const name of await p.readdir(path)) await remove(path + "/" + name);
          await p.rmdir(path);
        };
        if (await exists(dir)) for (const name of await p.readdir(dir)) await remove(dir + "/" + name);
        throw error;
      }
    },
    fetchPublic: async () => {
      const configured = await git.getConfig({ fs, dir, path: "remote.origin.url" });
      if (typeof configured !== "string") throw new Error("This repository has no public origin.");
      const url = publicGitUrl(configured);
      return git.fetch({ fs, dir, url, remote: "origin", http: boundedGitHttp(url), singleBranch: true, depth: 1, tags: false });
    },
    pullPublic: async (currentProject: SandboxProject) => {
      await sync(currentProject);
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) throw new Error("Commit or remove working changes before pulling.");
      const configured = await git.getConfig({ fs, dir, path: "remote.origin.url" });
      if (typeof configured !== "string") throw new Error("This repository has no public origin.");
      const url = publicGitUrl(configured);
      const branch = await git.currentBranch({ fs, dir, fullname: false });
      if (!branch) throw new Error("Select a local branch before pulling.");
      await git.fetch({ fs, dir, url, remote: "origin", ref: branch, http: boundedGitHttp(url), singleBranch: true, depth: 1, tags: false });
      await git.merge({ fs, dir, ours: branch, theirs: `refs/remotes/origin/${branch}`, fastForwardOnly: true, abortOnConflict: true });
      await materializeMerge(branch);
    },
    exportRepository: async () => {
      if (!(await exists(dir + "/.git/HEAD"))) throw new Error("Initialize the repository first.");
      const entries: Record<string, Uint8Array> = {};
      let size = 0;
      const collect = async (path: string) => {
        for (const name of await p.readdir(dir + "/.git/" + path)) {
          const relative = path ? path + "/" + name : name;
          if (!/^(HEAD|packed-refs|index|objects(?:\/.*)?|refs(?:\/.*)?|logs(?:\/.*)?)$/.test(relative)) continue;
          const full = dir + "/.git/" + relative;
          const stat = await p.stat(full);
          if (stat.isDirectory()) { await collect(relative); continue; }
          const data = await p.readFile(full);
          const bytes = typeof data === "string" ? strToU8(data) : data;
          size += bytes.length;
          if (size > 10 * 1024 * 1024 || Object.keys(entries).length >= 512) throw new Error("Repository exceeds archive limits.");
          entries[".git/" + relative] = bytes;
        }
      };
      await collect("");
      return zipSync(entries);
    },
    importRepository: async (file: File) => {
      if (await exists(dir + "/.git")) throw new Error("Import requires a project without an existing Git repository.");
      const entries = await readCodeArchive(file);
      const paths = Object.keys(entries);
      if (!entries[".git/HEAD"] || !paths.some(path => /^\.git\/objects\/(?:[a-f0-9]{2}\/|pack\/)/.test(path))) throw new Error("Archive lacks Git history.");
      if (paths.some(path => !/^\.git\/(?:HEAD|packed-refs|index|objects\/(?:[a-f0-9]{2}\/[a-f0-9]{38}|pack\/pack-[a-f0-9]{40}\.(?:pack|idx))|refs\/(?:heads|tags)\/[a-zA-Z0-9_./-]+|logs\/(?:HEAD|refs\/(?:heads|tags)\/[a-zA-Z0-9_./-]+))$/.test(path))) throw new Error("Archive contains unsupported Git metadata.");
      const head = new TextDecoder().decode(entries[".git/HEAD"]).trim();
      if (!/^ref: refs\/heads\/[a-zA-Z0-9_./-]+$/.test(head) || head.includes("..")) throw new Error("Invalid repository HEAD.");
      // Initialize trusted config locally; never import configuration, hooks or credentials.
      const removeTree = async (path: string): Promise<void> => {
        const stat = await p.stat(path);
        if (!stat.isDirectory()) { await p.unlink(path); return; }
        for (const name of await p.readdir(path)) await removeTree(path + "/" + name);
        await p.rmdir(path);
      };
      try {
        await git.init({ fs, dir, defaultBranch: "main" });
        for (const path of paths) {
          const relative = path.slice(".git/".length);
          const target = dir + "/.git/" + relative;
          await mkdir(target.slice(0, target.lastIndexOf("/")));
          await p.writeFile(target, entries[path]!);
        }
        await git.resolveRef({ fs, dir, ref: "HEAD" });
        await git.checkout({ fs, dir, force: true });
      } catch (error) {
        if (await exists(dir + "/.git")) await removeTree(dir + "/.git");
        throw error;
      }
    },
    sync,
    status: () => git.statusMatrix({ fs, dir }),
    stage: async (paths: string[]) => {
      for (const name of paths) {
        const filepath = safePath(name);
        if (await exists(dir + "/" + filepath)) await git.add({ fs, dir, filepath });
        else await git.remove({ fs, dir, filepath });
      }
    },
    unstage: async (paths: string[]) => { for (const name of paths) await git.resetIndex({ fs, dir, filepath: safePath(name) }); },
    commit: (message: string, author: { name: string; email: string }) => {
      if (!message.trim() || !author.name.trim() || !author.email.includes("@")) throw new Error("Commit message and author identity are required.");
      return git.commit({ fs, dir, message, author });
    },
    log: () => git.log({ fs, dir }),
    headFile: async (name: string): Promise<Uint8Array | null> => {
      const filepath = safePath(name);
      const tracked = await git.listFiles({ fs, dir, ref: "HEAD" });
      if (!tracked.includes(filepath)) return null;
      const oid = await git.resolveRef({ fs, dir, ref: "HEAD" });
      return (await git.readBlob({ fs, dir, oid, filepath })).blob;
    },
    branch: (ref: string) => git.branch({ fs, dir, ref }),
    checkout: (ref: string) => git.checkout({ fs, dir, ref }),
    mergeFastForward: async (theirs: string) => {
      const ours = await git.currentBranch({ fs, dir, fullname: false });
      if (!ours || !theirs || ours === theirs) throw new Error("Select a different local branch.");
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) {
        throw new Error("Commit or remove working changes before merging.");
      }
      const result = await git.merge({ fs, dir, ours, theirs, fastForwardOnly: true, abortOnConflict: true });
      // Merge advances the ref; refresh the index and worktree from that ref.
      await materializeMerge(ours);
      return result;
    },
    mergeBranch: async (theirs: string, author: { name: string; email: string }) => {
      const ours = await git.currentBranch({ fs, dir, fullname: false });
      if (!ours || !theirs || ours === theirs) throw new Error("Select a different local branch.");
      if (!author.name.trim() || !author.email.includes("@")) throw new Error("Merge author identity is required.");
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) {
        throw new Error("Commit or remove working changes before merging.");
      }
      const result = await git.merge({ fs, dir, ours, theirs, abortOnConflict: true, author,
        message: `Merge ${theirs} into ${ours}` });
      await materializeMerge(ours);
      return result;
    },
    planMerge: async (theirs: string): Promise<StudioMergePlan> => {
      const ours = await git.currentBranch({ fs, dir, fullname: false });
      if (!ours || !theirs || ours === theirs) throw new Error("Select a different local branch.");
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) throw new Error("Commit or remove working changes before merging.");
      const oursOid = await git.resolveRef({ fs, dir, ref: ours });
      const theirsOid = await git.resolveRef({ fs, dir, ref: theirs });
      const conflicts: StudioMergeConflict[] = [];
      const resolvePath = await mergePaths(ours, theirs);
      // The library's built-in driver handles clean text merges; use a dry run to
      // collect conflicts without changing the index, worktree or branch.
      try {
        await git.merge({ fs, dir, ours, theirs, dryRun: true, abortOnConflict: true,
          author: { name: "Merge preview", email: "preview@localhost" },
          mergeDriver: ({ path, contents }) => {
            if (!isStudioTextFile(path)) throw new Error("Binary merge conflicts require manual external resolution: " + path);
            conflicts.push({ path: resolvePath(path), base: contents[0] ?? "", ours: contents[1] ?? "", theirs: contents[2] ?? "" });
            return { cleanMerge: false, mergedText: contents[1] ?? "" };
          },
        });
      } catch (error) {
        const data = (error as { data?: { deleteByUs?: string[]; deleteByTheirs?: string[] } })?.data;
        if (!conflicts.length || !(error instanceof Error) || error.name !== "MergeConflictError" || data?.deleteByUs?.length || data?.deleteByTheirs?.length) throw error;
      }
      return { ours, theirs, oursOid, theirsOid, conflicts };
    },
    resolveMerge: async (plan: StudioMergePlan, resolutions: StudioMergeResolution[], author: { name: string; email: string }) => {
      if (!author.name.trim() || !author.email.includes("@")) throw new Error("Merge author identity is required.");
      if (await git.currentBranch({ fs, dir, fullname: false }) !== plan.ours ||
        await git.resolveRef({ fs, dir, ref: plan.ours }) !== plan.oursOid || await git.resolveRef({ fs, dir, ref: plan.theirs }) !== plan.theirsOid) throw new Error("Branches changed. Preview the merge again.");
      const matrix = await git.statusMatrix({ fs, dir });
      if (matrix.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) throw new Error("Commit or remove working changes before merging.");
      const choices = new Map(resolutions.map(item => [safePath(item.path), item.content]));
      if (!plan.conflicts.length || choices.size !== plan.conflicts.length || plan.conflicts.some(item => !choices.has(item.path))) throw new Error("Resolve every conflict before merging.");
      if ([...choices.values()].some(content => /^(?:<<<<<<< |=======\s*$|>>>>>>> )/m.test(content))) throw new Error("Remove conflict markers before committing the merge.");
      const resolvePath = await mergePaths(plan.ours, plan.theirs);
      const result = await git.merge({ fs, dir, ours: plan.ours, theirs: plan.theirs, abortOnConflict: true, author,
        message: `Merge ${plan.theirs} into ${plan.ours}`,
        mergeDriver: ({ path }) => {
          const content = choices.get(resolvePath(path));
          if (content === undefined) throw new Error("Unexpected merge conflict: " + path);
          return { cleanMerge: true, mergedText: content };
        },
      });
      await materializeMerge(plan.ours);
      return result;
    },
    branches: () => git.listBranches({ fs, dir }),
    currentBranch: () => git.currentBranch({ fs, dir, fullname: false }),
    readWorkingTree: async (base: SandboxProject): Promise<SandboxProject> => {
      const paths = await git.listFiles({ fs, dir });
      const files = await Promise.all(paths.map(async name => {
        const bytes = await p.readFile(dir + "/" + safePath(name));
        const old = base.files.find(file => file.name === name);
        const binary = !isStudioTextFile(name);
        let content: string;
        if (binary) {
          const data = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
          content = studioBytesToDataUrl(data, studioMimeType(name));
        } else content = typeof bytes === "string" ? bytes : new TextDecoder().decode(bytes);
        const lang = /\.html?$/i.test(name) ? "html" as const : /\.css$/i.test(name) ? "css" as const : "js" as const;
        return { id: old?.id ?? crypto.randomUUID(), name, lang, content };
      }));
      if (!files.length) throw new Error("The branch has no tracked project files.");
      return { ...base, files, entryFile: files.some(file => file.name === base.entryFile) ? base.entryFile : undefined,
        folders: [...new Set(files.flatMap(file => file.name.split("/").slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join("/"))))] };
    },
  };
}
