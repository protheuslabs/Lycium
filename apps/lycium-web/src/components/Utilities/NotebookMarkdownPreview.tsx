"use client";

import React, { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import katex from "katex";
import { Marked } from "marked";
import type { NotebookMimeBundle } from "./notebookModel";

type Props = { source: string; attachments?: Record<string, NotebookMimeBundle>; className?: string };

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const marked = new Marked({ gfm: true, breaks: false });
marked.use({ extensions: [
  {
    name: "lyciumBlockMath", level: "block",
    start: source => source.indexOf("$$"),
    tokenizer(source) {
      const match = /^\$\$\s*\n?([\s\S]+?)\n?\$\$(?:\n|$)/.exec(source);
      return match ? { type: "lyciumBlockMath", raw: match[0], text: match[1] } : undefined;
    },
    renderer(token) { return `<div class="notebook-math-token" data-lycium-display="block" data-lycium-latex="${escapeAttribute(token.text)}"></div>`; },
  },
  {
    name: "lyciumInlineMath", level: "inline",
    start: source => source.indexOf("$"),
    tokenizer(source) {
      const match = /^\$((?:\\.|[^$\n])+?)\$/.exec(source);
      return match ? { type: "lyciumInlineMath", raw: match[0], text: match[1] } : undefined;
    },
    renderer(token) { return `<span class="notebook-math-token" data-lycium-display="inline" data-lycium-latex="${escapeAttribute(token.text)}"></span>`; },
  },
] });

function sanitizedMarkdown(source: string, attachments?: Record<string, NotebookMimeBundle>): string {
  const raw = marked.parse(source, { async: false });
  const sourceTemplate = document.createElement("template");
  sourceTemplate.innerHTML = raw;
  for (const image of sourceTemplate.content.querySelectorAll("img[src^='attachment:']")) {
    const src = image.getAttribute("src") ?? "";
    const bundle = attachments?.[src.slice("attachment:".length)];
    const imageMime = ["image/png", "image/jpeg", "image/gif", "image/webp"].find(mime => bundle?.[mime] !== undefined);
    const rawPayload = imageMime ? bundle?.[imageMime] : undefined;
    const payload = Array.isArray(rawPayload) ? rawPayload.join("") : rawPayload;
    if (imageMime && typeof payload === "string" && /^[a-zA-Z0-9+/=]+$/.test(payload)) {
      image.setAttribute("src", `data:${imageMime};base64,${payload}`);
    }
  }
  const clean = DOMPurify.sanitize(sourceTemplate.innerHTML, { ADD_ATTR: ["data-lycium-display", "data-lycium-latex"], USE_PROFILES: { html: true } });
  const template = document.createElement("template");
  template.innerHTML = clean;
  for (const image of template.content.querySelectorAll("img")) {
    const resolvedSrc = image.getAttribute("src") ?? "";
    const safeRasterData = /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(resolvedSrc);
    if (!safeRasterData && !resolvedSrc.startsWith("blob:")) {
      const placeholder = document.createElement("span");
      placeholder.className = "notebook-blocked-image";
      placeholder.textContent = image.alt ? `Image: ${image.alt} (remote image blocked)` : "Remote image blocked";
      image.replaceWith(placeholder);
    }
  }
  for (const anchor of template.content.querySelectorAll("a[href^='http']")) {
    anchor.setAttribute("target", "_blank");
    anchor.setAttribute("rel", "noopener noreferrer");
  }
  for (const element of template.content.querySelectorAll<HTMLElement>(".notebook-math-token")) {
    const latex = element.dataset.lyciumLatex ?? "";
    try {
      katex.render(latex, element, {
        displayMode: element.dataset.lyciumDisplay === "block",
        throwOnError: false,
        trust: false,
        strict: "ignore",
        output: "htmlAndMathml",
      });
    } catch {
      element.textContent = latex;
    }
  }
  return template.innerHTML;
}

export function NotebookMarkdownPreview({ source, attachments, className = "" }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const html = useMemo(() => mounted ? sanitizedMarkdown(source, attachments) : "", [mounted, source, attachments]);
  return <div className={`notebook-markdown-preview ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
