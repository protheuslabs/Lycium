import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

type Change = { path: string; kind: "added" | "modified" | "deleted" };
type Event = { revision: number; changes: Change[] };

/** Bounded metadata-only change journal. Revisions are local to this session. */
export class StudioWatch {
  private projects = new Map<string, { files: Map<string, string>; revision: number; events: Event[] }>();
  observe(project: SandboxProject) {
    const files = new Map(project.files.map(file => [file.name, file.content]));
    const prior = this.projects.get(project.id);
    if (!prior) {
      if (this.projects.size >= 20) this.projects.delete(this.projects.keys().next().value!);
      this.projects.set(project.id, { files, revision: 0, events: [] });
      return;
    }
    const changes: Change[] = [];
    for (const path of new Set([...prior.files.keys(), ...files.keys()])) {
      if (prior.files.get(path) !== files.get(path)) changes.push({ path, kind: !prior.files.has(path) ? "added" : !files.has(path) ? "deleted" : "modified" });
    }
    if (!changes.length) return;
    prior.files = files;
    prior.events.push({ revision: ++prior.revision, changes });
    if (prior.events.length > 50) prior.events.shift();
  }
  since(projectId: string, revision: number) {
    if (!Number.isSafeInteger(revision) || revision < 0) throw new Error("Invalid watch revision.");
    const state = this.projects.get(projectId);
    if (!state) return { revision: 0, reset: true, events: [] };
    const reset = revision > state.revision || revision < (state.events[0]?.revision ?? 1) - 1;
    return { revision: state.revision, reset, events: reset ? [] : structuredClone(state.events.filter(event => event.revision > revision)) };
  }
}
