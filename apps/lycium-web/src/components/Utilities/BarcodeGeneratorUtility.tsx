"use client";

import "./utilityRefinement.css";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { code39Checksum, encodeCode39 } from "./barcodeModel";
import "./studentUtilities.css";
import "./barcodeGeneratorRefinements.css";

export function BarcodeGeneratorUtility() {
  const [value, setValue] = useState("LYCIUM-2026");
  const [checksum, setChecksum] = useState(false);
  const [wideRatio, setWideRatio] = useState(2.5);
  const [quietZone, setQuietZone] = useState(12);
  const [exportError, setExportError] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const normalized = value.trim().toUpperCase();
  const check = checksum && /^[0-9A-Z. $/+%-]+$/.test(normalized) ? code39Checksum(normalized) : "";
  const encoded = normalized + check;
  let bars: Array<{ x: number; width: number; bar: boolean }> = [];
  let error = "";
  try { bars = encodeCode39(normalized, 2, Math.round(wideRatio * 2), 2, checksum); } catch (cause) { error = cause instanceof Error ? cause.message : "Cannot encode this value."; }
  const width = Math.max(120, (bars.at(-1)?.x ?? 0) + (bars.at(-1)?.width ?? 0) + quietZone * 2);

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const blob = new Blob([svgRef.current.outerHTML], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "barcode.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPng = async () => {
    if (!svgRef.current || error) return;
    setExportError("");
    const svgUrl = URL.createObjectURL(new Blob([svgRef.current.outerHTML], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const image = new Image();
      image.src = svgUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width * 4;
      canvas.height = 304;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas export is unavailable.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("PNG encoding failed.")), "image/png"));
      const pngUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a"); anchor.href = pngUrl; anchor.download = "barcode.png"; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : "PNG export failed.");
    } finally { URL.revokeObjectURL(svgUrl); }
  };

  return (
    <div className="utility-chemistry utility-refined barcode-generator">
      <div className="utility-subgrid barcode-controls">
        <label className="utility-chem-field"><span>Barcode value</span><input value={value} maxLength={40} onChange={(e) => setValue(e.target.value)} aria-describedby="barcode-format-help" /></label>
        <label className="utility-chem-field"><span>Wide-to-narrow ratio <output>{wideRatio.toFixed(1)}×</output></span><input type="range" min="2" max="3.5" step="0.5" value={wideRatio} onChange={event => setWideRatio(Number(event.target.value))}/></label>
      </div>
      <label className="utility-chem-field"><span>Quiet zone <output>{quietZone}px</output></span><input type="range" min={12} max={48} value={quietZone} onChange={e => setQuietZone(Number(e.target.value))}/></label>
      <label className="utility-chip"><input type="checkbox" checked={checksum} onChange={e => setChecksum(e.target.checked)}/> Include modulo-43 checksum</label>
      {check && !error && <small role="status">Check character · {check}</small>}
      <small id="barcode-format-help">Code 39 · A–Z, 0–9, spaces, and - . $ / + % · Max 40 characters</small>

      {error ? <p role="alert" className="utility-verdict is-fail">{error}</p> : <div className="barcode-preview"><svg ref={svgRef} role="img" aria-label={`Code 39 barcode for ${value}`} width={width} height="76" viewBox={`0 0 ${width} 76`}><rect width={width} height="76" fill="#fff" />{bars.filter(element => element.bar).map((bar, i) => <rect key={i} x={quietZone + bar.x} y="8" width={bar.width} height="44" fill="#0f172a" />)}<text x={width / 2} y="69" textAnchor="middle" fill="#0f172a" fontSize="10" fontFamily="monospace">{encoded}</text></svg></div>}

      {!error && <UtilityCopyButton label="Copy encoded value" text={encoded}/>}
      <div className="barcode-export-actions"><button type="button" className="utility-primary-button" disabled={!!error} onClick={downloadSvg}><Download size={14} /> SVG</button><button type="button" className="utility-chip" disabled={!!error} onClick={() => void downloadPng()}><Download size={14} /> PNG</button></div>
      {exportError && <p role="alert">{exportError}</p>}
    </div>
  );
}
