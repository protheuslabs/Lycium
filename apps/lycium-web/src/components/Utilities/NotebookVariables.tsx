"use client";
import { useState } from "react";
import type { NotebookKernelHandle } from "./NotebookKernelFrame";
import { NotebookOutputView } from "./NotebookOutputView";
import type { NotebookOutput } from "./notebookModel";

type Variable = { name: string; type: string; shape: string; preview: string };
export function NotebookVariables({ kernel, ready }: { kernel: NotebookKernelHandle | null; ready: boolean }) {
  const [variables, setVariables] = useState<Variable[]>([]);
  const [output, setOutput] = useState<NotebookOutput[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    if (!kernel || !ready) return;
    setBusy(true); setMessage("");
    try {
      const result = await kernel.run(crypto.randomUUID(),
        '[{"name": k, "type": type(v).__name__, "shape": str(getattr(v, "shape", ""))[:80], "preview": __lycium_reprlib.repr(v)[:160]} for k, v in list(globals().items()) if not k.startswith("_") and k not in ("In", "Out")][:200]', "python");
      const item = result.find(r => r.output_type === "execute_result");
      const data = item?.output_type === "execute_result" ? item.data["application/json"] : undefined;
      if (!Array.isArray(data)) throw new Error("The kernel could not list variables.");
      setVariables(data.filter((v): v is Variable => Boolean(v && typeof v.name === "string" && typeof v.type === "string")));
      setOutput([]);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Inspection failed."); }
    finally { setBusy(false); }
  }
  async function inspect(name: string) {
    if (!kernel || !ready) return;
    setBusy(true);
    try { setOutput(await kernel.run(crypto.randomUUID(), `globals().get(${JSON.stringify(name)})`, "python")); }
    catch { setMessage("Could not inspect this variable."); }
    finally { setBusy(false); }
  }
  return <section aria-label="Python variables" className="notebook-variable-inspector">
    <header><strong>Python variables</strong> <button type="button" disabled={!ready || busy} onClick={() => void refresh()}>Refresh variables</button></header>
    {!ready && <p>Run a Python cell to start the kernel.</p>}
    {message && <p role="alert">{message}</p>}
    <div style={{ overflow: "auto", maxHeight: 220 }}><table><thead><tr><th>Name</th><th>Type</th><th>Shape</th><th>Preview</th></tr></thead>
      <tbody>{variables.map(v => <tr key={v.name}><td><button type="button" disabled={busy || !ready} onClick={() => void inspect(v.name)}>{v.name}</button></td><td>{v.type}</td><td>{v.shape}</td><td>{v.preview}</td></tr>)}</tbody></table></div>
    {output.map((item, index) => <NotebookOutputView key={index} output={item}/>)}
  </section>;
}
