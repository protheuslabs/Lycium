import type { SandboxProject } from "./codePlaygroundHelpers";
import { projectPath } from "../../runtime/codeStudioFilesystem";

export function studioAgentAdapters(context: {
  currentProject(): SandboxProject;
  isCurrent(id: string): boolean;
  canDebug(id: string): boolean;
  replaceProject(expected: SandboxProject, next: SandboxProject): Promise<void>;
}) {
  return {
    git: async (operation: "gitStatus" | "gitHistory" | "gitDiff" | "gitStage" | "gitCommit" | "gitBranches" | "gitBranch" | "gitUnstage" | "gitCheckout" | "gitPlanMerge" | "gitMerge" | "gitResolveMerge", args: Record<string, unknown>) => {
      const project = context.currentProject();
      const repo = await (await import("../../runtime/codeStudioGit")).openStudioGit(project);
      if (!context.isCurrent(project.id)) throw new Error("Active project changed.");
      if (operation === "gitStatus") return { branch: await repo.currentBranch(), rows: await repo.status() };
      if (operation === "gitBranches") return repo.branches();
      if (operation === "gitResolveMerge") {
        const ref = args.ref as string;
        if (!(await repo.branches()).includes(ref)) throw new Error("Local branch not found.");
        await repo.sync(project);
        const plan = await repo.planMerge(ref);
        if (plan.oursOid !== args.oursOid || plan.theirsOid !== args.theirsOid) throw new Error("Branches changed. Preview the merge again.");
        if (!context.isCurrent(project.id) || context.currentProject() !== project) throw new Error("Active project changed.");
        const resolutions = JSON.parse(args.resolutions as string) as { path: string; content: string }[];
        await context.replaceProject(project, project);
        const result = await repo.resolveMerge(plan, resolutions, { name: args.name as string, email: args.email as string });
        await context.replaceProject(project, await repo.readWorkingTree(project));
        return { resolved: true, ...result };
      }
      if (operation === "gitMerge") {
        const ref = args.ref as string;
        if (!(await repo.branches()).includes(ref)) throw new Error("Local branch not found.");
        await repo.sync(project);
        const plan = await repo.planMerge(ref);
        if (plan.conflicts.length) throw new Error("Merge conflicts require review in the Git panel.");
        if (!context.isCurrent(project.id) || context.currentProject() !== project) throw new Error("Active project changed.");
        await context.replaceProject(project, project);
        const result = await repo.mergeBranch(ref, { name: args.name as string, email: args.email as string });
        await context.replaceProject(project, await repo.readWorkingTree(project));
        return { ...result, alreadyMerged: Boolean(result.alreadyMerged) };
      }
      if (operation === "gitCheckout" || operation === "gitPlanMerge") {
        const ref = args.ref as string;
        await repo.sync(project);
        const status = await repo.status();
        if (status.some(([, head, work, stage]) => head !== 1 || work !== 1 || stage !== 1)) {
          throw new Error("Commit or remove working changes before switching or planning a merge.");
        }
        if (operation === "gitPlanMerge") return repo.planMerge(ref);
        if (!((await repo.branches()).includes(ref))) throw new Error("Local branch not found.");
        if (!context.isCurrent(project.id)) throw new Error("Active project changed.");
        await repo.checkout(ref);
        const next = await repo.readWorkingTree(project);
        await context.replaceProject(project, next);
        return { ref };
      }
      if (operation === "gitBranch") {
        const ref = args.ref as string;
        await repo.branch(ref);
        return { ref };
      }
      if (operation === "gitUnstage") {
        const paths = args.paths as string[];
        await repo.unstage(paths);
        return { paths };
      }
      if (operation === "gitHistory") return (await repo.log()).slice(0, 100).map(({ oid, commit }) => ({ oid, message: commit.message, author: commit.author.name, timestamp: commit.author.timestamp }));
      if (operation === "gitDiff") return (await import("../../runtime/codeStudioGitInspection")).inspectGitDiff(repo, project, args.path as string);
      if (operation === "gitStage") {
        const paths = args.paths as string[];
        await repo.sync(project); await repo.stage(paths); return { paths };
      }
      return { oid: await repo.commit(args.message as string, { name: args.name as string, email: args.email as string }) };
    },
    debug: async (path: string, line: number, signal: AbortSignal) => {
      const project = context.currentProject();
      const file = project.files.find(item => item.name === projectPath(path).slice(1));
      if (!file || file.lang !== "js" || file.content.startsWith("data:")) throw new Error("Select a JavaScript source file.");
      const { inspectStudioBreakpoint } = await import("../../runtime/codeStudioDebugClient");
      if (!context.isCurrent(project.id) || !context.canDebug(project.id)) throw new Error("Debug access changed.");
      return inspectStudioBreakpoint(file.content, line, signal);
    },
  };
}
