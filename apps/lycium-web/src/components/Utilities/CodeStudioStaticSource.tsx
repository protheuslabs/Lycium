"use client";

import { useMemo } from "react";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { markdown } from "@codemirror/lang-markdown";
import { classHighlighter, highlightTree } from "@lezer/highlight";

/** Read-only syntax rendering without creating an editor or starting a runtime. */
export function CodeStudioStaticSource({ name, source }: { name: string; source: string }) {
  const spans = useMemo(() => {
    const language = /\.html?$/i.test(name) ? html() : /\.css$/i.test(name) ? css()
      : /\.py$/i.test(name) ? python() : /\.md$/i.test(name) ? markdown()
      : javascript({ typescript: /\.tsx?$/i.test(name), jsx: /\.[jt]sx$/i.test(name) });
    const result: { text: string; classes?: string }[] = [];
    let position = 0;
    highlightTree(language.language.parser.parse(source), classHighlighter, (from, to, classes) => {
      if (from > position) result.push({ text: source.slice(position, from) });
      result.push({ text: source.slice(from, to), classes });
      position = to;
    });
    if (position < source.length) result.push({ text: source.slice(position) });
    return result;
  }, [name, source]);
  return <pre className="cs-static-source"><code>{spans.map((span, i) => <span key={i} className={span.classes}>{span.text}</span>)}</code></pre>;
}
