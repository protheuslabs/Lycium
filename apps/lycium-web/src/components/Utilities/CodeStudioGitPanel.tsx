"use client";
import { useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import type { openStudioGit } from "../../runtime/codeStudioGit";

export function CodeStudioGitPanel({ project, onCheckout }: { project: SandboxProject; onCheckout: (project: SandboxProject) => Promise<void> }) {
  const [repo, setRepo] = useState<Awaited<ReturnType<typeof openStudioGit>> | null>(null);
  const [rows, setRows] = useState<[string, number, number, number][]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [branch, setBranch] = useState("");
  const [checkoutBranch, setCheckoutBranch] = useState("");
  const [branches, setBranches] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const action = async (fn: () => Promise<void>) => {
    setBusy(true); setNotice("");
    try { await fn(); } catch (error) { setNotice(error instanceof Error ? error.message : "Git operation failed."); }
    finally { setBusy(false); }
  };
  const refresh = async (current: NonNullable<typeof repo>) => {
    await current.sync(project); setRows(await current.status()); setBranches(await current.branches()); setSelected([]);
  };
  return <section className="cp-dock-panel cp-history-panel" aria-label="Local Git">
    <header><strong>Local Git</strong></header>
    <p>Browser-local repository. Refresh copies the current editor files into Git; commits never push to a remote.</p>
    <button className="cp-btn" disabled={busy} onClick={() => void action(async () => {
      const current = repo ?? await (await import("../../runtime/codeStudioGit")).openStudioGit(project);
      await refresh(current); setRepo(current);
    })}>{repo ? "Refresh working tree" : "Initialize local repository"}</button>
    {repo && <>
      {rows.map(([path, head, work, stage]) => <label key={path}><input type="checkbox" checked={selected.includes(path)} onChange={() => setSelected(old => old.includes(path) ? old.filter(p => p !== path) : [...old, path])} /> {path} · {head === work && work === stage ? "clean" : stage === work ? "staged" : "changed"}</label>)}
      <button disabled={busy || !selected.length} onClick={() => void action(async () => { await repo.stage(selected); setRows(await repo.status()); setSelected([]); })}>Stage selected</button>
      <button disabled={busy || !selected.length} onClick={() => void action(async () => { await repo.unstage(selected); setRows(await repo.status()); setSelected([]); })}>Unstage selected</button>
      <label>Commit message <input value={message} onChange={e => setMessage(e.target.value)} /></label>
      <label>Author <input value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Email <input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <button disabled={busy || !message || !name || !email} onClick={() => void action(async () => {
        const oid = await repo.commit(message, { name, email }); setNotice("Committed " + oid); setMessage(""); setRows(await repo.status());
      })}>Commit staged files</button>
      <button disabled={busy} onClick={() => void action(async () => {
        const commits = await repo.log(); setNotice(commits.map(item => item.oid.slice(0, 8) + " " + item.commit.message).join("\n"));
      })}>Show history</button>
      <label>New branch <input value={branch} onChange={e => setBranch(e.target.value)} /></label>
      <button disabled={busy || !branch.trim()} onClick={() => void action(async () => {
        await repo.branch(branch.trim()); setBranches(await repo.branches()); setNotice("Branch created."); setBranch("");
      })}>Create branch</button>
      <label>Checkout branch <select value={checkoutBranch} onChange={e => setCheckoutBranch(e.target.value)}>
        <option value="">Select branch</option>{branches.map(ref => <option key={ref} value={ref}>{ref}</option>)}
      </select></label>
      <button disabled={busy || !checkoutBranch} onClick={() => {
        if (!window.confirm("Save a snapshot and replace editor files with this branch?")) return;
        void action(async () => {
          await repo.checkout(checkoutBranch);
          await onCheckout(await repo.readWorkingTree(project));
          setRows(await repo.status()); setSelected([]); setNotice("Checked out " + checkoutBranch);
        });
      }}>Checkout branch</button>
      <button disabled={busy || !checkoutBranch} onClick={() => void action(async () => {
        if (!window.confirm("Fast-forward the current branch to the selected branch? Commit editor changes first.")) return;
        await repo.sync(project);
        const result = await repo.mergeFastForward(checkoutBranch);
        const next = await repo.readWorkingTree(project);
        await onCheckout(next);
        setRows(await repo.status()); setSelected([]);
        setNotice(result.alreadyMerged ? "Already up to date." : "Fast-forward merge completed.");
      })}>Fast-forward selected branch</button>
    </>}
    {notice && <pre role="status">{notice}</pre>}
  </section>;
}
