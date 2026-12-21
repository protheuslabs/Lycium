import { useEffect, type RefObject } from "react";

// Match across PDF.js text spans as well as ordinary reading paragraphs.
export function useNarrationHighlight(root: RefObject<HTMLElement | null>, sentence: string) {
  useEffect(() => {
    const element = root.current;
    const api = globalThis as unknown as { Highlight?: new (...ranges: Range[]) => unknown; CSS?: { highlights?: Map<string, unknown> } };
    const registry = api.CSS?.highlights;
    const Highlight = api.Highlight;
    if (!element || !registry || !Highlight || !sentence) return;
    const update = () => {
      const nodes: { node: Text; start: number; end: number }[] = [];
      let text = "";
      const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const value = node.textContent ?? "";
        if (!value.trim()) continue;
        if (text) text += " ";
        const start = text.length;
        text += value;
        nodes.push({ node: node as Text, start, end: text.length });
      }
      const escaped = sentence.trim().split(/\s+/).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
      const match = escaped ? new RegExp(escaped, "i").exec(text) : null;
      if (!match) { registry.delete("library-narration"); return; }
      const first = nodes.find(item => item.end > match.index);
      const last = nodes.find(item => item.end >= match.index + match[0].length);
      if (!first || !last || match.index < first.start) return;
      const range = new Range();
      range.setStart(first.node, match.index - first.start);
      range.setEnd(last.node, match.index + match[0].length - last.start);
      registry.set("library-narration", new Highlight(range));
    };
    update();
    let frame = 0;
    const observer = new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); });
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => { observer.disconnect(); cancelAnimationFrame(frame); registry.delete("library-narration"); };
  }, [root, sentence]);
}
