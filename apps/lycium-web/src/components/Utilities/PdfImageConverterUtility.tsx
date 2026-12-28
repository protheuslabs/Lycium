"use client";

import { useState } from "react";
import { PdfToImageUtility } from "./PdfToImageUtility";
import { ImageToPdfUtility } from "./ImageToPdfUtility";
import "./studentUtilities.css";

export function PdfImageConverterUtility() {
  const [mode, setMode] = useState<"pdf-to-img" | "img-to-pdf">("pdf-to-img");

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row" role="group" aria-label="Conversion direction">
        <button type="button" className="utility-chip" aria-pressed={mode === "pdf-to-img"} onClick={() => setMode("pdf-to-img")}>PDF → PNG</button>
        <button type="button" className="utility-chip" aria-pressed={mode === "img-to-pdf"} onClick={() => setMode("img-to-pdf")}>Images → PDF</button>
      </div>
      <div hidden={mode !== "pdf-to-img"}><PdfToImageUtility /></div>
      <div hidden={mode !== "img-to-pdf"}><ImageToPdfUtility /></div>
    </div>
  );
}
