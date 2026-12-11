"use client";

import { useState } from "react";
import { Download, Upload } from "lucide-react";
import "./studentUtilities.css";

export function ImageMetadataUtility() {
  const [info, setInfo] = useState<{ name: string; type: string; size: number; width: number; height: number; cleanUrl: string } | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const cleanUrl = canvas.toDataURL("image/png");
        setInfo({ name: file.name, type: file.type, size: file.size, width: img.naturalWidth, height: img.naturalHeight, cleanUrl });
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Select Image
        <input type="file" accept="image/*" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
      </label>

      {info && (
        <>
          <div className="utility-data-results">
            <div><span>Dimensions</span><strong>{info.width} × {info.height} px</strong></div>
            <div><span>Original size / type</span><strong>{(info.size / 1024).toFixed(1)} KB · {info.type}</strong></div>
          </div>
          <a href={info.cleanUrl} download={`${info.name.replace(/\.[^.]+$/, "")}-clean.png`} className="utility-primary-button" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Download size={14} /> Download Metadata-Free PNG
          </a>
        </>
      )}
    </div>
  );
}
