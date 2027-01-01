"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Copy, RotateCcw } from "lucide-react";
import { evaluateScientificExpression, formatUtilityNumber, type AngleMode } from "./utilityModel";
import type { UtilityComponentProps } from "./utilityRegistry";

type Key = { label: string; token?: string; action?: "clear" | "delete" | "equals"; tone?: "operator" | "utility" | "equals" };
const keypad: Key[][] = [
  [{label:"sin",token:"sin("},{label:"cos",token:"cos("},{label:"tan",token:"tan("},{label:"π",token:"π"},{label:"e",token:"e"}],
  [{label:"log",token:"log("},{label:"ln",token:"ln("},{label:"√",token:"sqrt(",tone:"utility"},{label:"x²",token:"^2",tone:"utility"},{label:"xʸ",token:"^(",tone:"utility"}],
  [{label:"(",token:"("},{label:")",token:")"},{label:"%",token:"÷100",tone:"utility"},{label:"DEL",action:"delete",tone:"utility"},{label:"AC",action:"clear",tone:"utility"}],
  [{label:"7",token:"7"},{label:"8",token:"8"},{label:"9",token:"9"},{label:"÷",token:"÷",tone:"operator"}],
  [{label:"4",token:"4"},{label:"5",token:"5"},{label:"6",token:"6"},{label:"×",token:"×",tone:"operator"}],
  [{label:"1",token:"1"},{label:"2",token:"2"},{label:"3",token:"3"},{label:"−",token:"−",tone:"operator"}],
  [{label:"0",token:"0"},{label:".",token:"."},{label:"Ans",token:"Ans",tone:"utility"},{label:"+",token:"+",tone:"operator"},{label:"=",action:"equals",tone:"equals"}],
];

export default function ScientificCalculator({ initialInput = "", onResult }: UtilityComponentProps) {
  const expressionId = `scientific-calculator-expression-${useId()}`;
  const [expression, setExpression] = useState(initialInput);
  const [angleMode, setAngleMode] = useState<AngleMode>("deg");
  const [result, setResult] = useState<number | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Array<{ expression: string; result: string; angleMode: AngleMode }>>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const calculate = () => {
    try {
      const source = expression.replace(/\bAns\b/g, answer === null ? "0" : `(${answer})`);
      const value = evaluateScientificExpression(source, angleMode);
      setResult(value); setAnswer(value); setError(""); onResult?.(String(value)); setHistory(prev => [{ expression: source, result: String(value), angleMode }, ...prev].slice(0, 50));
    } catch (cause) { setResult(null); setError(cause instanceof Error ? cause.message : "Could not evaluate that expression."); }
  };
  const invalidateDisplay = () => { setResult(null); setError(""); };
  const changeAngleMode = (mode: AngleMode) => {
    if (mode !== angleMode) { setAngleMode(mode); invalidateDisplay(); }
  };
  const append = (token: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? expression.length;
    const end = input?.selectionEnd ?? expression.length;
    const value = token === "Ans" ? (answer === null ? "0" : String(answer)) : token;
    setExpression(current => `${current.slice(0, start)}${value}${current.slice(end)}`);
    invalidateDisplay();
    requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.setSelectionRange(start + value.length, start + value.length); });
  };
  const clear = () => { setExpression(""); setResult(null); setError(""); inputRef.current?.focus(); };
  const removePrevious = () => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? expression.length;
    const end = input?.selectionEnd ?? expression.length;
    if (start !== end) setExpression(current => `${current.slice(0, start)}${current.slice(end)}`);
    else if (start > 0) setExpression(current => `${current.slice(0, start - 1)}${current.slice(end)}`);
    if (start !== end || start > 0) invalidateDisplay();
    const caret = start !== end ? start : Math.max(0, start - 1);
    requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.setSelectionRange(caret, caret); });
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") { event.preventDefault(); calculate(); }
    if (event.key === "Escape") { event.preventDefault(); clear(); }
  };
  const activateKey = (key: Key) => {
    if (key.action === "equals") calculate();
    else if (key.action === "clear") clear();
    else if (key.action === "delete") removePrevious();
    else if (key.token) append(key.token === "−" ? "-" : key.token);
  };
  useEffect(() => { setExpression(initialInput); setResult(null); setError(""); }, [initialInput]);

  return <section className="utility-calculator" aria-label="Scientific calculator">
    <details className="utility-calculator-history" open={historyOpen} onToggle={event => setHistoryOpen((event.target as HTMLDetailsElement).open)}><summary>History ({history.length})</summary>{history.length === 0 ? <p className="utility-calculator-history-empty">No calculations yet.</p> : <ul aria-label="Calculation history">{history.slice(0, 10).map((entry, index) => <li key={`${entry.result}-${index}`}><form onSubmit={event => { event.preventDefault(); setExpression(entry.expression); setAngleMode(entry.angleMode); invalidateDisplay(); setHistoryOpen(false); inputRef.current?.focus();} }><button type="submit" className="utility-calculator-history-item"><span>{entry.expression} <small>({entry.angleMode.toUpperCase()})</small></span><output>{entry.result}</output></button></form></li>)}</ul>}{history.length > 0 && <button type="button" className="utility-calculator-history-clear" onClick={() => setHistory([])}>Clear history</button>}</details>
    <div className="utility-calculator-display">
      <div className="utility-calculator-display-toolbar">
        <div role="group" aria-label="Angle units"><button type="button" aria-pressed={angleMode === "deg"} onClick={() => changeAngleMode("deg")}>DEG</button><button type="button" aria-pressed={angleMode === "rad"} onClick={() => changeAngleMode("rad")}>RAD</button></div>
        <button type="button" aria-label="Clear calculator" title="Clear calculator" onClick={clear}><RotateCcw size={16}/></button>
      </div>
      <input ref={inputRef} id={expressionId} aria-label="Calculator expression" value={expression} onChange={event => { setExpression(event.target.value); invalidateDisplay(); }} onKeyDown={handleKeyDown} placeholder="Enter an expression" autoComplete="off" inputMode="text" />
      <div className="utility-calculator-answer" aria-live="polite">{error ? <span role="alert">{error}</span> : result === null ? <span className="utility-calculator-answer-placeholder">{expression ? "Press = to calculate" : "0"}</span> : <><output>{formatUtilityNumber(result)}</output><button type="button" aria-label="Copy result" title="Copy result" onClick={() => { void navigator.clipboard?.writeText(String(result)); }}><Copy size={15}/></button></>}</div>
    </div>
    <div className="utility-calculator-keypad" aria-label="Calculator keypad">{keypad.flatMap((row,rowIndex)=>row.map((key,keyIndex)=><button key={`${rowIndex}-${keyIndex}`} type="button" aria-label={key.action === "equals" ? "Equals" : key.label} className={`utility-calculator-key${key.tone?` is-${key.tone}`:""}`} style={{ gridColumn: keyIndex + 1, gridRow: key.action === "equals" ? "4 / span 4" : rowIndex + 1 }} onClick={()=>activateKey(key)}>{key.label}</button>))}</div>
    <p className="utility-calculator-hint">Use the keypad or type an expression. Press Enter to calculate.</p>
  </section>;
}
