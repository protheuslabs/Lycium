"use client";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { inspectProjectAssets, moveReferencedAsset, removeUnreferencedAsset } from "../../runtime/codeStudioAssets";
import { CodeStudioAssetPreview } from "./CodeStudioAssetPreview";

export function CodeStudioAssetsPanel({ activeProject, updateProject }: { activeProject: SandboxProject; updateProject: (updater: (project: SandboxProject) => SandboxProject) => void }) {
  return (
      <details className="cp-asset-inspector">
        <summary>Assets and references</summary>
        <p>Literal references only. Dynamic references may not be detected; review before deleting.</p>
        {inspectProjectAssets(activeProject).assets.map(asset => <div key={asset.name}>
          <strong>{asset.name}</strong> · {asset.bytes} bytes
          <small>{asset.references.length ? "Used by " + asset.references.join(", ") : "No literal references found"}</small>
          <CodeStudioAssetPreview name={asset.name} content={activeProject.files.find(file => file.name === asset.name)?.content ?? ""} />
          <button type="button" onClick={() => {
            const destination = window.prompt("Move asset to project path (references will be updated)", asset.name);
            if (!destination || destination === asset.name) return;
            try { const next = moveReferencedAsset(activeProject, asset.name, destination); updateProject(() => next); }
            catch (error) { window.alert(error instanceof Error ? error.message : "Move failed."); }
          }}>Move</button>
          {!asset.references.length && <button type="button" onClick={() => {
            if (!window.confirm("No literal references were found. Dynamic references may still exist. Delete " + asset.name + "?")) return;
            try { const next = removeUnreferencedAsset(activeProject, asset.name); updateProject(() => next); }
            catch (error) { window.alert(error instanceof Error ? error.message : "Delete failed."); }
          }}>Delete</button>}
        </div>)}
        {inspectProjectAssets(activeProject).missing.map(ref => <p key={ref.from + ref.start}>Missing: {ref.literal} in {ref.from}</p>)}
      </details>
  );
}
