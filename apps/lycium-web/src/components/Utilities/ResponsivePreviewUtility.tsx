"use client";

import { useState, useSyncExternalStore } from "react";
import { RefreshCw, ExternalLink, RotateCw } from "lucide-react";
import { normalizePreviewUrl, validateViewport } from "./responsivePreviewModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

const VIEWPORTS = [
  { label: "Mobile (390×600)", width: 390, height: 600 },
  { label: "Tablet (768×600)", width: 768, height: 600 },
  { label: "Desktop (1024×600)", width: 1024, height: 600 },
] as const;

export function ResponsivePreviewUtility() {
  const [url, setUrl] = useState("/Lycium/tools");
  const [address, setAddress] = useState("/Lycium/tools");
  const [addressError, setAddressError] = useState("");
  const [width, setWidth] = useState(390);
  const [height, setHeight] = useState(600);
  const [lastValidViewport, setLastValidViewport] = useState({ width: 390, height: 600 });
  const [reloadKey, setReloadKey] = useState(0);
  const baseOrigin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  let normalizedUrl = "", error = "";
  try { if (baseOrigin) normalizedUrl = normalizePreviewUrl(address, baseOrigin); validateViewport(width, height); }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check preview settings."; }

  const changeViewport = (nextWidth: number, nextHeight: number) => {
    setWidth(nextWidth); setHeight(nextHeight);
    try { setLastValidViewport(validateViewport(nextWidth, nextHeight)); } catch { /* Keep the loaded document until valid dimensions are entered. */ }
  };
  const applyPreset = (viewport: typeof VIEWPORTS[number]) => changeViewport(viewport.width, viewport.height);

  return (
    <div className="utility-chemistry responsive-preview-workspace">
      <form className="utility-row-actions preview-address-bar" onSubmit={event => {
        event.preventDefault();
        try { normalizePreviewUrl(url, baseOrigin); setAddress(url); setReloadKey(key => key + 1); }
        catch (cause) { setAddressError(cause instanceof Error ? cause.message : "Invalid address."); return; }
        setAddressError("");
      }}>
        <input aria-label="Preview URL" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com or /local/path" />
        <button type="submit" className="utility-chip">Go</button>
        <button type="button" className="utility-chip" disabled={!!error} onClick={() => setReloadKey(key => key + 1)}><RefreshCw size={14}/> Reload</button>
        {normalizedUrl && <a className="utility-chip" href={normalizedUrl} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Open separately</a>}
      </form>
      <div className="utility-row-actions preview-viewport-toolbar"><div className="utility-chip-row">{VIEWPORTS.map(viewport => <button key={viewport.label} type="button" className="utility-chip" aria-pressed={width === viewport.width && height === viewport.height} onClick={() => applyPreset(viewport)}>{viewport.label}</button>)}</div><label className="utility-chem-field"><span>Width</span><input type="number" aria-label="Viewport width" min={240} max={1920} value={width} onChange={event => changeViewport(Number(event.target.value), height)}/></label><label className="utility-chem-field"><span>Height</span><input type="number" aria-label="Viewport height" min={320} max={1440} value={height} onChange={event => changeViewport(width, Number(event.target.value))}/></label>
        <button type="button" className="utility-chip" disabled={height < 240 || height > 1920 || width < 320 || width > 1440} onClick={() => { changeViewport(height, width); }}><RotateCw size={14}/> Rotate</button></div>
      {addressError && <p role="alert">{addressError}</p>}
      {error && <p role="alert">{error} Showing the last valid viewport.</p>}
      <p>Sites that prevent embedding may not load here. Use Open separately to view those pages.</p>

      <div className="responsive-preview-stage" role="region" aria-label={`Preview viewport ${lastValidViewport.width} by ${lastValidViewport.height} pixels`}>
        {normalizedUrl && <iframe key={reloadKey} title="Responsive preview" src={normalizedUrl} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-forms allow-same-origin" style={lastValidViewport} />}
      </div>
    </div>
  );
}
