"use client";

import { useMemo, useState } from "react";
import DOMPurify from "dompurify";
import katex from "katex";
import type { NotebookMimeBundle, NotebookOutput } from "./notebookModel";

function joinText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.join("");
  return value === undefined ? "" : JSON.stringify(value, null, 2);
}

function safeHtml(value: string): string {
  const clean = DOMPurify.sanitize(value, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "style", "link", "img", "video", "audio", "source"],
    FORBID_ATTR: ["style", "src", "srcset", "background"],
  });
  const template = document.createElement("template");
  template.innerHTML = clean;
  for (const anchor of template.content.querySelectorAll<HTMLAnchorElement>("a[href^='http']")) {
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
  }
  return template.innerHTML;
}

function safeSvg(value: string): string {
  const clean = DOMPurify.sanitize(value, {
    USE_PROFILES: { svg: true, svgFilters: false },
    FORBID_TAGS: ["script", "foreignObject", "style", "image"],
    FORBID_ATTR: ["style", "href", "xlink:href"],
  });
  const template = document.createElement("template");
  template.innerHTML = clean;
  for (const element of template.content.querySelectorAll("*")) {
    for (const attribute of Array.from(element.attributes)) {
      if (/url\(\s*['"]?(?!#)/i.test(attribute.value)) element.removeAttribute(attribute.name);
    }
  }
  return template.innerHTML;
}

function DataFrameTable({ value }: { value: string }) {
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<{ column: number; descending: boolean } | null>(null);
  const parsed = useMemo(() => {
    try {
      const data = JSON.parse(value) as { columns?: unknown[]; index?: unknown[]; data?: unknown[][] };
      if (!Array.isArray(data.columns) || !Array.isArray(data.data)) return null;
      return { columns: data.columns.slice(0, 30), index: Array.isArray(data.index) ? data.index.slice(0, 100) : [], rows: data.data.slice(0, 100).map(row => Array.isArray(row) ? row.slice(0, 30) : []) };
    } catch { return null; }
  }, [value]);
  if (!parsed) return <pre className="notebook-output-text">{value}</pre>;
  const rows = parsed.rows.map((row, index) => ({ row, index })).filter(({ row, index }) =>
    [parsed.index[index], ...row].some(cell => String(cell ?? "").toLowerCase().includes(filter.toLowerCase())));
  if (sort) rows.sort((a, b) => {
    const x = sort.column < 0 ? parsed.index[a.index] : a.row[sort.column];
    const y = sort.column < 0 ? parsed.index[b.index] : b.row[sort.column];
    const order = typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""), undefined, { numeric: true });
    return sort.descending ? -order : order;
  });
  return <div className="notebook-dataframe-explorer">
    <label>Filter rows <input aria-label="Filter DataFrame rows" value={filter} onChange={e => setFilter(e.target.value)}/></label>
    <small>Showing {rows.length} of {parsed.rows.length} preview rows</small>
    <div className="notebook-output-table-wrap" role="region" aria-label="DataFrame output" tabIndex={0}><table className="notebook-output-table"><thead><tr>
      <th scope="col">#</th>{parsed.columns.map((column, index) => <th scope="col" key={`${String(column)}-${index}`}>
        <button type="button" onClick={() => setSort(s => ({ column: index, descending: s?.column === index ? !s.descending : false }))}>{String(column)}{sort?.column === index ? sort.descending ? " ↓" : " ↑" : ""}</button>
      </th>)}</tr></thead><tbody>{rows.map(({ row, index }) => <tr key={index}><th scope="row">{String(parsed.index[index] ?? index)}</th>{row.map((cell, columnIndex) => <td key={columnIndex}>{cell === null ? "" : String(cell)}</td>)}</tr>)}</tbody></table></div>
  </div>;
}

function MimeView({ data }: { data: NotebookMimeBundle }) {
  const dataframe = data["application/vnd.lycium.dataframe+json"];
  if (typeof dataframe === "string") return <DataFrameTable value={dataframe}/>;
  const png = data["image/png"];
  if (typeof png === "string" && png.length < 9_000_000 && /^[a-zA-Z0-9+/=]+$/.test(png)) return <img className="notebook-output-image" src={`data:image/png;base64,${png}`} alt="Notebook-generated plot" loading="lazy"/>;
  const jpeg = data["image/jpeg"];
  if (typeof jpeg === "string" && jpeg.length < 9_000_000 && /^[a-zA-Z0-9+/=]+$/.test(jpeg)) return <img className="notebook-output-image" src={`data:image/jpeg;base64,${jpeg}`} alt="Notebook-generated image" loading="lazy"/>;
  const svg = data["image/svg+xml"];
  if (typeof svg === "string") return <div className="notebook-output-svg" dangerouslySetInnerHTML={{ __html: safeSvg(svg) }}/>;
  const html = data["text/html"];
  if (typeof html === "string") return <div className="notebook-output-html" dangerouslySetInnerHTML={{ __html: safeHtml(html) }}/>;
  const latex = data["text/latex"];
  if (typeof latex === "string") {
    const expression = latex.replace(/^\$\$|\$\$$/g, "").trim();
    let rendered = "";
    try { rendered = katex.renderToString(expression, { displayMode: true, throwOnError: false, trust: false, output: "htmlAndMathml" }); }
    catch { rendered = ""; }
    return rendered ? <div className="notebook-output-latex" dangerouslySetInnerHTML={{ __html: safeHtml(rendered) }}/> : <pre className="notebook-output-text">{latex}</pre>;
  }
  const json = data["application/json"];
  if (json !== undefined) return <pre className="notebook-output-text">{typeof json === "string" ? json : JSON.stringify(json, null, 2)}</pre>;
  return <pre className="notebook-output-text">{joinText(data["text/plain"]) || "Output type is preserved in the notebook file but is not displayed here."}</pre>;
}

export function NotebookOutputView({ output }: { output: NotebookOutput }) {
  if (output.output_type === "stream") return <pre className={output.name === "stderr" ? "notebook-output-text is-stderr" : "notebook-output-text"}>{joinText(output.text)}</pre>;
  if (output.output_type === "error") return <div className="notebook-output-error"><strong>{output.ename}: {output.evalue}</strong>{output.traceback.length > 0 && <pre>{output.traceback.join("\n")}</pre>}</div>;
  if (output.output_type === "unsupported") return <details className="notebook-output-unsupported"><summary>Preserved output not rendered by this kernel</summary><pre className="notebook-output-text">{JSON.stringify(output.original, null, 2)}</pre></details>;
  return <div className="notebook-output-display">{output.output_type === "execute_result" && output.execution_count !== null && <span className="notebook-result-count">Out[{output.execution_count}]</span>}<MimeView data={output.data}/></div>;
}
