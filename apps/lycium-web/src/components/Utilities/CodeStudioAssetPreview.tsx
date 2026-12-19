"use client";

import { useEffect, useState } from "react";
import { assetPreviewKind } from "../../runtime/codeStudioAssets";

export function CodeStudioAssetPreview({ name, content }: { name: string; content: string }) {
  const [open, setOpen] = useState(false);
  const [font, setFont] = useState("");
  const [error, setError] = useState("");
  const svg = /\.svg$/i.test(name) && !content.startsWith("data:");
  const previewContent = svg ? "data:image/svg+xml," + encodeURIComponent(content) : content;
  const kind = svg ? "image" : assetPreviewKind(content);
  useEffect(() => {
    if (!open || kind !== "font") return;
    let active = true;
    const face = new FontFace("studio-asset-" + crypto.randomUUID(), `url(${content})`);
    void face.load().then(loaded => {
      if (!active) return;
      document.fonts.add(loaded); setFont(loaded.family); setError("");
    }).catch(() => { if (active) setError("Font could not be loaded."); });
    return () => { active = false; document.fonts.delete(face); };
  }, [open, kind, content]);
  if (!kind) return null;
  return <div>
    <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? "Hide preview" : "Preview"}</button>
    {open && (kind === "image" ? <img src={previewContent} alt={`Preview of ${name}`} style={{ display: "block", maxWidth: "100%", maxHeight: 180 }} />
      : kind === "audio" ? <audio controls preload="none" src={content} />
      : kind === "video" ? <video controls preload="none" src={content} style={{ maxWidth: "100%", maxHeight: 180 }} />
      : error ? <p role="alert">{error}</p> : <p style={{ fontFamily: font || "inherit", fontSize: "1.25rem" }}>The quick brown fox jumps over the lazy dog. 0123456789</p>)}
  </div>;
}
