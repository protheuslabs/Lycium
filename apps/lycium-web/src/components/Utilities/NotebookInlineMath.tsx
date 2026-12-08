"use client";

import { Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import MathField from "../Math/MathField";

function InlineMathView({ node, updateAttributes }: NodeViewProps) {
  return <NodeViewWrapper as="span" className="lycium-notebook-inline-math" contentEditable={false}>
    <MathField value={String(node.attrs.latex || "")} label="Inline equation" variant="practice"
      onChange={latex => updateAttributes({ latex })}/>
  </NodeViewWrapper>;
}

export const NotebookInlineMath = Node.create({
  name: "notebookInlineMath",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() { return { latex: { default: "x = y" } }; },
  parseHTML() { return [{ tag: "span[data-notebook-inline-math]", getAttrs: element => ({ latex: (element as HTMLElement).dataset.latex || "" }) }]; },
  renderHTML({ node }) { return ["span", { "data-notebook-inline-math": "", "data-latex": node.attrs.latex }, String(node.attrs.latex || "")]; },
  addNodeView() { return ReactNodeViewRenderer(InlineMathView); },
  markdownTokenName: "notebookInlineMath",
  markdownTokenizer: {
    name: "notebookInlineMath",
    level: "inline",
    start: source => source.indexOf("$"),
    tokenize: source => {
      const match = /^\$((?:\\.|[^$\n])+)\$/.exec(source);
      if (!match || !/[\\=+*/^_{}<>]/.test(match[1])) return undefined;
      return { type: "notebookInlineMath", raw: match[0], latex: match[1] };
    },
  },
  parseMarkdown: token => ({ type: "notebookInlineMath", attrs: { latex: String(token.latex || "") } }),
  renderMarkdown: node => `$${String(node.attrs?.latex || "")}$`,
});
