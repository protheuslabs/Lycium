"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useMemo, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { BooleanGateDiagram } from "./BooleanGateDiagram";
import { karnaughMap } from "./booleanKarnaugh";
import { analyzeBooleanExpression, evaluateBoolAst } from "./booleanAlgebraModel";
import "./studentUtilities.css";

const EXAMPLES = [
  "(A AND B) OR (NOT A AND C)",
  "(A ^ B) AND C",
  "(A + B) * (!A + C)",
  "A -> B",
];

export function BooleanAlgebraUtility() {
  const [expression, setExpression] = useState(EXAMPLES[0]!);
  const [liveInputs, setLiveInputs] = useState<Record<string, boolean>>({});

  let analysis: ReturnType<typeof analyzeBooleanExpression> | null = null;
  let error = "";
  try {
    analysis = analyzeBooleanExpression(expression);
  } catch (err) {
    error = err instanceof Error ? err.message : "Invalid boolean formula.";
  }

  const interactiveValue = useMemo(() => {
    if (!analysis) return false;
    return evaluateBoolAst(analysis.ast, liveInputs);
  }, [analysis, liveInputs]);

  const map = analysis ? karnaughMap(analysis) : null;

  const exportTable = () => {
    if (!analysis) return;
    const csv = [["Index", ...analysis.variables, "Output"], ...analysis.rows.map(row =>
      [String(row.mintermIndex), ...analysis!.variables.map(name => row.inputs[name] ? "1" : "0"), row.output ? "1" : "0"])].map(row => row.join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "truth-table.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy simplified expression" text={analysis?.simplifiedSop ?? ""}/></div>
      <div className="utility-chip-row" aria-label="Boolean examples">
        {EXAMPLES.map(example => (
          <button key={example} type="button" className="utility-chip" aria-pressed={expression === example} onClick={() => setExpression(example)}>
            {example}
          </button>
        ))}
      </div>

      <label className="utility-chem-field">
        <span>Boolean formula (AND, OR, NOT, XOR, NAND, NOR, -&gt;, !, &amp;, |, ^)</span>
        <input aria-label="Boolean expression" value={expression} onChange={e => setExpression(e.target.value)} placeholder="(A AND B) OR NOT C" />
      </label>

      {error && <p role="alert">{error}</p>}

      {analysis && (
        <>
          {analysis.variables.length > 0 && (
            <div className="utility-list-card">
              <div className="utility-row-actions">
                <strong style={{ fontSize: ".8rem" }}>Interactive switches:</strong>
                {analysis.variables.map(name => {
                  const active = Boolean(liveInputs[name]);
                  return (
                    <button
                      key={name}
                      type="button"
                      className="utility-chip"
                      aria-pressed={active}
                      onClick={() => setLiveInputs(curr => ({ ...curr, [name]: !curr[name] }))}
                    >
                      {name} = {active ? "1" : "0"}
                    </button>
                  );
                })}
                <span>Output: <strong>{interactiveValue ? "1 (TRUE)" : "0 (FALSE)"}</strong></span>
              </div>
            </div>
          )}

          <div className="utility-data-results">
            <div><span>Simplified SOP (Quine–McCluskey)</span><strong><output aria-live="polite">{analysis.simplifiedSop}</output></strong></div>
            <div><span>Canonical SOP</span><strong>{analysis.canonicalSop}</strong></div>
            <div><span>Canonical POS</span><strong>{analysis.canonicalPos}</strong></div>
          </div>

          <BooleanGateDiagram ast={analysis.ast}/>
          {map && <section className="utility-list-card" aria-label="Karnaugh map">
            <strong>Karnaugh map</strong>
            <p>Select a cell to inspect its input combination. Gray-code ordering keeps adjacent cells one bit apart.</p>
            <div className="utility-table-scroll"><table className="utility-table-compact">
              <thead><tr><th>{map.rowVariables.join("") || "–"} / {map.columnVariables.join("")}</th>
                {map.columns.map(col => <th key={col}>{col}</th>)}</tr></thead>
              <tbody>{map.rows.map(row => <tr key={row.label}><th>{row.label || "–"}</th>
                {row.cells.map(cell => <td key={cell.mintermIndex}>
                  <button type="button" className="utility-chip" aria-label={`Minterm ${cell.mintermIndex}, output ${Number(cell.output)}`}
                    aria-pressed={analysis!.variables.every(v => Boolean(liveInputs[v]) === cell.inputs[v])}
                    onClick={() => setLiveInputs(cell.inputs)}>{Number(cell.output)} <small>m{cell.mintermIndex}</small></button>
                </td>)}</tr>)}</tbody>
            </table></div>
          </section>}
          <div className="utility-row-actions" style={{ flexWrap: "wrap", justifyContent: "space-between" }}>
            <strong>Truth table · {analysis.rows.length} rows</strong>
            <div className="utility-chip-row">
              <button type="button" className="utility-chip" onClick={() => setLiveInputs({})}><RotateCcw size={14}/> Reset switches</button>
              <button type="button" className="utility-chip" onClick={exportTable}><Download size={14}/> Export CSV</button>
            </div>
          </div>
          <div className="utility-table-scroll" role="region" aria-label="Scrollable truth table" tabIndex={0}>
            <table className="utility-table-compact" aria-label="Truth table">
              <thead>
                <tr>
                  <th>m</th>
                  {analysis.variables.map(v => <th key={v}>{v}</th>)}
                  <th>Output</th>
                </tr>
              </thead>
              <tbody>
                {analysis.rows.map(row => (
                  <tr key={row.mintermIndex} className={row.output ? "is-true" : undefined}>
                    <td>m{row.mintermIndex}</td>
                    {analysis.variables.map(v => <td key={v}>{row.inputs[v] ? "1" : "0"}</td>)}
                    <td><strong>{row.output ? "1" : "0"}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
