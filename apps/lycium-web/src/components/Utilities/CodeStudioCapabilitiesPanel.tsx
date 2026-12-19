"use client";
import { AGENT_PERMISSIONS, type CodeStudioAgent } from "../../runtime/codeStudioAgent";
import { CODE_STUDIO_CAPABILITIES } from "./codeStudioCapabilities";

export function CodeStudioCapabilitiesPanel({ agent, projectId, onClose, onChange }: {
  agent: CodeStudioAgent; projectId: string; onClose(): void; onChange(): void;
}) {
  return (
    <section className="cp-capability-panel" aria-label="Runtime capabilities">
        <header><strong>Runtime capabilities</strong><button type="button" className="cp-btn" onClick={() => onClose()}>Close</button></header>
        <fieldset><legend>Agent permissions for this project</legend>
          <p>Execution can access the network. Grants last for this workspace session.</p>
          {AGENT_PERMISSIONS.map(permission => <label key={permission} style={{ display: "block" }}>
            <input type="checkbox" checked={agent.permissions(projectId).includes(permission)}
              onChange={event => { agent.setPermission(projectId, permission, event.target.checked); onChange(); }} /> {permission}
          </label>)}
          <details><summary>Agent activity</summary>{agent.history().map((entry, index) => <p key={index}>{entry.operation} · {entry.outcome} · {new Date(entry.time).toLocaleTimeString()}</p>)}</details>
        </fieldset>
        <div><p><b>Runtime</b><span>{CODE_STUDIO_CAPABILITIES.runtime}</span></p><p><b>Browser runtime</b><span>{CODE_STUDIO_CAPABILITIES.languages.browserRuntime.join(" · ")}</span></p><p><b>Transformed</b><span>{CODE_STUDIO_CAPABILITIES.languages.transformed.join(" · ")}</span></p><p><b>Editor only</b><span>{CODE_STUDIO_CAPABILITIES.languages.editorOnly.join(" · ")}</span></p><p><b>Frameworks</b><span>{CODE_STUDIO_CAPABILITIES.frameworks.join(" · ")}</span></p><p><b>Compilation</b><span>{CODE_STUDIO_CAPABILITIES.compilation}</span></p><p><b>Project intelligence</b><span>{CODE_STUDIO_CAPABILITIES.projectIntelligence}</span></p><p><b>Agent interface</b><span>{CODE_STUDIO_CAPABILITIES.agentInterface}</span></p><p><b>Browser APIs</b><span>{CODE_STUDIO_CAPABILITIES.browserApis.join(" · ")}</span></p><p><b>Security</b><span>{CODE_STUDIO_CAPABILITIES.security}</span></p><p><b>Limits</b><span>{CODE_STUDIO_CAPABILITIES.limitations.join(" · ")}</span></p></div>
      </section>

  );
}
