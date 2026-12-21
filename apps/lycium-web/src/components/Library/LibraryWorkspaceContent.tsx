

import { createElement } from "react";
import { BookOpen } from "lucide-react";
import type { LibraryContentBlock,LibraryEdition,LibraryStructuredListItem } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import { libraryAssetUrl } from "./libraryRepository";
import "./library.css";

export const inlineTags = new Set(["a", "abbr", "b", "br", "code", "em", "i", "math", "mfrac", "mi", "mn", "mo", "mrow", "msub", "msubsup", "msup", "msqrt", "mroot", "mtext", "mspace", "mover", "munder", "munderover", "mtable", "mtr", "mtd", "q", "s", "small", "span", "strong", "sub", "sup", "u", "var"]);

export function renderImportedMarkup(markup: string) {
  if (typeof DOMParser === "undefined") return null;
  const documentFragment = new DOMParser().parseFromString(markup, "text/html").body;
  const render = (node: Node, key: number): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof Element)) return null;
    const tag = node.localName.toLowerCase();
    const children = Array.from(node.childNodes).map((child, index) => render(child, index));
    if (!inlineTags.has(tag)) return children;
    const props: Record<string, string> = {};
    if (tag === "a") {
      const href = node.getAttribute("href") ?? "";
      const scheme = new URL(href, window.location.href).protocol;
      if (href && !href.startsWith("//") && ["http:", "https:", "mailto:"].includes(scheme)) props.href = href;
    }
    if (tag === "math" && ["inline", "block"].includes(node.getAttribute("display") ?? "")) props.display = node.getAttribute("display")!;
    return createElement(tag, { ...props, key }, ...children);
  };
  return Array.from(documentFragment.childNodes).map((node, index) => render(node, index));
}

export function ContentBlock({ block, assets }: { block: LibraryContentBlock; assets: LibraryEdition["assets"] }) {
  const id = { id: block.id };
  if (block.type === "heading") return <h2 {...id} className={`library-text-heading level-${block.level ?? 2}`}>{block.html ? renderImportedMarkup(block.html) : block.text}</h2>;
  if (block.type === "equation") return <div {...id} className="library-equation">{block.html ? renderImportedMarkup(block.html) : block.text}</div>;
  if (block.type === "list") {
    const List = block.ordered ? "ol" : "ul";
    const items = block.structuredItems ?? (block.items ?? []).map(text => ({ text }));
    const renderItems = (entries: LibraryStructuredListItem[]): React.ReactNode => entries.map((item, index) => <li key={index}>{item.text}{item.children?.length ? (item.childrenOrdered ? <ol>{renderItems(item.children)}</ol> : <ul>{renderItems(item.children)}</ul>) : null}</li>);
    return <List {...id} className="library-text-list">{renderItems(items)}</List>;
  }
  if (block.type === "learning-objectives") return <aside {...id} className="library-learning-objectives"><strong>Learning objectives</strong>{block.text && <p>{block.text}</p>}{Boolean(block.items?.length) && <ul>{block.items!.map((item, index) => <li key={index}>{item}</li>)}</ul>}</aside>;
  if (block.type === "table") return <div {...id} className="library-table-wrap">{block.caption && <strong>{block.caption}</strong>}{block.rows.length ? <table><thead><tr>{(block.headers ?? []).map((cell, index) => <th key={index}>{cell}</th>)}</tr></thead><tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table> : <p>{block.sourceText}</p>}{block.note && <small>{block.note}</small>}</div>;
  if (block.type === "figure") {
    const asset = assets.find(item => item.id === block.assetId);
    return <figure {...id} className="library-local-figure">{asset ? <img src={libraryAssetUrl(asset.path)} alt={asset.alt ?? block.caption ?? "Textbook figure"} loading="lazy"/> : <div className="library-figure-unavailable"><BookOpen size={20}/><span>Figure image is not included in this text edition.</span></div>}{block.caption && <figcaption>{block.caption}</figcaption>}{block.note && <small>{block.note}</small>}{(block.attribution ?? asset?.attribution) && <small>{block.attribution ?? asset?.attribution}</small>}</figure>;
  }
  if (block.type === "exercise") {
    const renderQuestions = (items: NonNullable<typeof block.questions>): React.ReactNode => items.map((item, index) => <li key={`${item.label}-${index}`}><span>{item.label}) {item.text}</span>{item.children?.length ? <ol className="library-exercise-subquestions">{renderQuestions(item.children)}</ol> : null}</li>);
    return <aside {...id} className="library-worked-example is-exercise"><strong>Exercise{block.label ? " " + block.label : ""}</strong>{block.text && <p>{block.text}</p>}{Boolean(block.questions?.length) && <ul className="library-exercise-questions">{renderQuestions(block.questions!)}</ul>}{block.note && <small>{block.note}</small>}</aside>;
  }
  if (block.type === "worked-example" || block.type === "solution") return <aside {...id} className={`library-worked-example is-${block.type}`}><strong>{block.type === "worked-example" ? "Worked example" : "Solution"}</strong><p>{block.text}</p></aside>;
  if (block.type === "generic" && block.note) return <aside {...id} className="library-asset-note"><span>{block.text}</span><small>{block.note}</small></aside>;
  return <p {...id} className={block.type === "generic" ? "library-generic-block" : "library-text-paragraph"}>{block.html ? renderImportedMarkup(block.html) : block.text}</p>;
}

export function SearchSnippet({ hit }: { hit: LibrarySearchHit }) {
  const text = hit.snippet ?? hit.passage.text;
  const parts = text.split(/(LYCIUM_HL_START|LYCIUM_HL_END)/g);
  const plainTextLength = text.replace(/LYCIUM_HL_START|LYCIUM_HL_END/g, "").length;
  let highlighted = false;
  let remaining = 280;
  const rendered = parts.map((part, index) => {
    if (part === "LYCIUM_HL_START") { highlighted = true; return null; }
    if (part === "LYCIUM_HL_END") { highlighted = false; return null; }
    if (!remaining) return null;
    const visible = part.slice(0, remaining);
    remaining -= visible.length;
    return highlighted ? <mark key={index}>{visible}</mark> : <span key={index}>{visible}</span>;
  });
  return <>{rendered}{plainTextLength > 280 ? "…" : null}</>;
}
