"use client";

import { useEffect, useRef, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import {
  computeCropAndScale,
  cropRectToSource,
  sourceRectToCrop,
  normalizeRect,
  orderRedactionLayers,
  type CropPreset,
  type ImageExportFormat,
  type RedactionBox,
  type RedactionMode,
} from "./imageRedactorModel";
import "./studentUtilities.css";

export function ImageRedactorUtility() {
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [boxes, setBoxes] = useState<RedactionBox[]>([]);
  const [mode, setMode] = useState<RedactionMode>("blackout");
  const [preset, setPreset] = useState<CropPreset>("free");
  const [maxWidth, setMaxWidth] = useState("1600");
  const [format, setFormat] = useState<ImageExportFormat>("image/png");
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);
  const [status, setStatus] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadGeneration = useRef(0);
  const [loading, setLoading] = useState(false);
  useEffect(() => () => { ++loadGeneration.current; }, []);

  const loadFile = (file: File | undefined) => {
    if (!file) return;
    const generation = ++loadGeneration.current;
    setLoading(false);
    if (!file.type.startsWith("image/")) { setStatus("Select a PNG, JPEG, or WebP image file."); return; }
    setLoading(true); setDragStart(null); setDragCurrent(null); setStatus("Decoding selected image…");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (generation !== loadGeneration.current) return;
      setLoading(false);
      setImageEl(img);
      setBoxes([]);
      setStatus(`Loaded ${file.name} (${img.naturalWidth}×${img.naturalHeight}). Drag over sensitive info to redact.`);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (generation !== loadGeneration.current) return;
      setLoading(false);
      setStatus("Could not decode the selected image. Previous edits are unchanged.");
    };
    img.src = url;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageEl) return;
    const region = computeCropAndScale(imageEl.naturalWidth, imageEl.naturalHeight, preset, Number(maxWidth));
    canvas.width = region.outWidth;
    canvas.height = region.outHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imageEl, region.sx, region.sy, region.sw, region.sh, 0, 0, canvas.width, canvas.height);

    const drawBoxes = boxes.flatMap(box => {
      const clipped = sourceRectToCrop(box, region);
      return clipped ? [{ ...clipped, mode: box.mode }] : [];
    });
    if (dragStart && dragCurrent) {
      drawBoxes.push({ ...normalizeRect(dragStart.x, dragStart.y, dragCurrent.x, dragCurrent.y), mode });
    }
    for (const box of orderRedactionLayers(drawBoxes)) {
      const rx = Math.floor(box.x * canvas.width);
      const ry = Math.floor(box.y * canvas.height);
      const rw = Math.max(1, Math.ceil((box.x + box.width) * canvas.width) - rx);
      const rh = Math.max(1, Math.ceil((box.y + box.height) * canvas.height) - ry);
      if (box.mode === "blackout") {
        ctx.fillStyle = "#090d14";
        ctx.fillRect(rx, ry, rw, rh);
      } else {
        const block = Math.max(8, Math.round(Math.min(canvas.width, canvas.height) / 48));
        for (let py = ry; py < ry + rh; py += block) {
          for (let px = rx; px < rx + rw; px += block) {
            const sample = ctx.getImageData(Math.min(canvas.width - 1, px + Math.floor(block / 2)), Math.min(canvas.height - 1, py + Math.floor(block / 2)), 1, 1).data;
            ctx.fillStyle = `rgb(${sample[0]},${sample[1]},${sample[2]})`;
            ctx.fillRect(px, py, Math.min(block, rx + rw - px), Math.min(block, ry + rh - py));
          }
        }
      }
    }
  }, [imageEl, boxes, dragStart, dragCurrent, mode, preset, maxWidth]);

  const toNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / (rect.height || 1))),
    };
  };

  const exportImage = () => {
    const canvas = canvasRef.current;
    if (!canvas || !imageEl || loading || dragStart) return;
    canvas.toBlob(
      blob => {
        if (!blob || blob.type !== format) { setStatus("The selected format could not be exported. Try PNG instead."); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `clean-export.${format === "image/webp" ? "webp" : "png"}`;
        a.click();
        URL.revokeObjectURL(url);
        setStatus(`Exported clean metadata-free ${a.download} (${canvas.width}×${canvas.height}).`);
      },
      format,
      0.92,
    );
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions">
        <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
          <Upload size={15} /> Load screenshot / image
          <input type="file" accept="image/*" hidden onChange={e => { loadFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
        </label>
        {imageEl && (
          <>
            <button type="button" className="utility-chip" onClick={() => setBoxes(curr => curr.slice(0, -1))} disabled={loading || !boxes.length}>
              <RotateCcw size={13} /> Undo box
            </button>
            <button type="button" className="utility-chip" onClick={() => setBoxes([])} disabled={loading || !boxes.length}>Clear boxes</button>
          </>
        )}
      </div>

      <div className="utility-subgrid">
        <label className="utility-chem-field">
          <span>Redaction brush</span>
          <select disabled={loading || !!dragStart} value={mode} onChange={e => setMode(e.target.value as RedactionMode)}>
            <option value="blackout">Solid blackout</option>
            <option value="pixelate">Mosaic pixelate</option>
          </select>
        </label>
        <label className="utility-chem-field">
          <span>Crop aspect preset</span>
          <select disabled={loading || !!dragStart} value={preset} onChange={e => setPreset(e.target.value as CropPreset)}>
            <option value="free">Original aspect</option>
            <option value="16:9">16:9 Slide</option>
            <option value="4:3">4:3 Standard</option>
            <option value="1:1">1:1 Square</option>
            <option value="4:5">4:5 Portrait</option>
          </select>
        </label>
        <label className="utility-chem-field">
          <span>Max width (px)</span>
          <input disabled={loading || !!dragStart} inputMode="numeric" value={maxWidth} onChange={e => setMaxWidth(e.target.value)} />
        </label>
        <label className="utility-chem-field">
          <span>Output format</span>
          <select value={format} onChange={e => setFormat(e.target.value as ImageExportFormat)}>
            <option value="image/png">PNG (lossless)</option>
            <option value="image/webp">WebP (compact)</option>
          </select>
        </label>
      </div>

      <small>Output is resized proportionally to fit within 4096 pixels on either axis.</small>
      {(mode === "pixelate" || boxes.some(box => box.mode === "pixelate")) && <small>Pixelation can leave recognizable details. Use solid blackout for sensitive information.</small>}
      {imageEl ? (
        <>
          <div className="utility-canvas-wrap">
            <canvas
              style={{ touchAction: "none" }}
              ref={canvasRef}
              onPointerDown={e => { if (loading || e.button !== 0 || !e.isPrimary) return; e.currentTarget.setPointerCapture(e.pointerId); const pt = toNormalizedCoords(e); setDragStart(pt); setDragCurrent(pt); }}
              onPointerMove={e => { if (dragStart) setDragCurrent(toNormalizedCoords(e)); }}
              onPointerUp={e => {
                if (dragStart) {
                  const end = toNormalizedCoords(e);
                  const box = normalizeRect(dragStart.x, dragStart.y, end.x, end.y);
                  const crop = computeCropAndScale(imageEl.naturalWidth, imageEl.naturalHeight, preset, Number(maxWidth));
                  if (box.width > 0.01 && box.height > 0.01) setBoxes(curr => [...curr, { id: crypto.randomUUID(), ...cropRectToSource(box, crop), mode }]);
                }
                setDragStart(null);
                setDragCurrent(null);
              }}
              onPointerCancel={() => { setDragStart(null); setDragCurrent(null); }}
              onLostPointerCapture={() => { setDragStart(null); setDragCurrent(null); }}
            />
          </div>
          <button type="button" className="utility-primary-button" onClick={exportImage} disabled={loading || !!dragStart}>
            <Download size={15} /> Export clean image
          </button>
        </>
      ) : (
        <div className="utility-verdict">
          <strong>100% browser-local editing</strong> — Load a screenshot above, drag rectangles over student IDs/emails/grades, and export a metadata-free PNG or WebP without uploading anything.
        </div>
      )}

      {status && <p role="status">{status}</p>}
    </div>
  );
}
