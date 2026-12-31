"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Copy, RotateCcw } from "lucide-react";
import { evaluateScientificExpression, formatUtilityNumber, type AngleMode } from "./utilityModel";
import type { UtilityComponentProps } from "./utilityRegistry";

type Key = { label: string; token?: string; action?: "clear" | "delete" | "equals" | "memory-add" | "memory-recall" | "memory-clear" | "factorial"; tone?: "operator" | "utility" | "equals" };
const HISTORY_KEY = "lycium.scientific-calculator.history";
const MODE_KEY = "lycium.scientific-calculator.angle-mode";
const MEMORY_KEY = "lycium.scientific-calculator.memory";

function keypad(second: boolean): Key[][] {
  return [
    [{label: second ? "sin⁻¹" : "sin", token: second ? "asin(" : "sin("},{label: second ? "cos⁻¹" : "cos", token: second ? "acos(" : "cos("},{label: second ? "tan⁻¹" : "tan", token: second ? "atan(" : "tan("},{label:"π",token:"π"},{label:"e",token:"e"}],
    [{label:"log",token:"log("},{label:"ln",token:"ln("},{label:"√",token:"sqrt(",tone:"utility"},{label:"x²",token:"^2",tone:"utility"},{label:"xʸ",token:"^(",tone:"utility"}],
    [{label:"(",token:"("},{label:")",token:")"},{label:"%",token:"%",tone:"utility"},{label:"DEL",action:"delete",tone:"utility"},{label:"AC",action:"clear",tone:"utility"}],
    [{label:"7",token:"7"},{label:"8",token:"8"},{label:"9",token:"9"},{label:"÷",token:"÷",tone:"operator"}],
    [{label:"4",token:"4"},{label:"5",token:"5"},{label:"6",token:"6"},{label:"×",token:"×",tone:"operator"}],
    [{label:"1",token:"1"},{label:"2",token:"2"},{label:"3",token:"3"},{label:"−",token:"−",tone:"operator"}],
    [{label:"0",token:"0"},{label:".",token:"."},{label:"Ans",token:"Ans",tone:"utility"},{label:"+",token:"+",tone:"operator"},{label:"=",action:"equals",tone:"equals"}],
  ];
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

export default function ScientificCalculator({ initialInput = "", onResult }: UtilityComponentProps) {
  const expressionId = `scientific-calculator-expression-${useId()}`;
  const [expression, setExpression] = useState(initialInput);
  const [angleMode, setAngleMode] = useState<AngleMode>("deg");
  const [result, setResult] = useState<number | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Array<{ expression: string; result: string; }>>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [second, setSecond] = useState(false);
  const [memory, setMemory] = useState(0);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHistory(readStored(HISTORY_KEY, [] as Array<{ expression: string; result: string }>).slice(0, 50));
    const storedMode = readStored<AngleMode | "">(MODE_KEY, "");
    if (storedMode === "deg" || storedMode === "rad" || storedMode === "grad") setAngleMode(storedMode);
    const storedMemory = Number(readStored(MEMORY_KEY, 0));
    if (Number.isFinite(storedMemory)) setMemory(storedMemory);
  }, []);

  const persistHistory = (next: Array<{ expression: string; result: string }>) => {
    setHistory(next);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next.slice(0, 50))); } catch { /* Keep the in-memory history when storage is unavailable. */ }
  };
  const persistMode = (mode: AngleMode) => {
    setAngleMode(mode);
    try { localStorage.setItem(MODE_KEY, JSON.stringify(mode)); } catch { /* Ignore unavailable storage. */ }
  };
  const persistMemory = (value: number) => {
    setMemory(value);
    try { localStorage.setItem(MEMORY_KEY, JSON.stringify(value)); } catch { /* Ignore unavailable storage. */ }
  };

  const calculate = () => {
    try {
      const source = expression.replace(/\bAns\b/g, answer === null ? "0" : `(${answer})`);
      const value = evaluateScientificExpression(source, angleMode);
      setResult(value); setAnswer(value); setError(""); onResult?.(String(value)); persistHistory([{ expression: source, result: formatUtilityNumber(value) }, ...history].slice(0, 50));
    } catch (cause) { setResult(null); setError(cause instanceof Error ? cause.message : "Could not evaluate that expression."); }
  };
  const append = (token: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? expression.length;
    const end = input?.selectionEnd ?? expression.length;
    const value = token === "Ans" ? (answer === null ? "0" : String(answer)) : token;
    setExpression(current => `${current.slice(0, start)}${value}${current.slice(end)}`);
    setError("");
    setResult(null);
    requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.setSelectionRange(start + value.length, start + value.length); });
  };
  const clear = () => { setExpression(""); setResult(null); setError(""); inputRef.current?.focus(); };
  const removePrevious = () => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? expression.length;
    const end = input?.selectionEnd ?? expression.length;
    if (start !== end) setExpression(current => `${current.slice(0, start)}${current.slice(end)}`);
    else if (start > 0) setExpression(current => `${current.slice(0, start - 1)}${current.slice(end)}`);
    setError(""); inputRef.current?.focus();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") { event.preventDefault(); calculate(); }
    if (event.key === "Escape") { event.preventDefault(); clear(); }
  };
  const activateKey = (key: Key) => {
    if (key.action === "equals") calculate();
    else if (key.action === "clear") clear();
    else if (key.action === "delete") removePrevious();
    else if (key.action === "factorial") append("!");
    else if (key.action === "memory-add") persistMemory(memory + (result ?? answer ?? 0));
    else if (key.action === "memory-recall") append(String(memory));
    else if (key.action === "memory-clear") persistMemory(0);
    else if (key.token) append(key.token === "−" ? "-" : key.token);
  };
  useEffect(() => { setExpression(initialInput); setResult(null); }, [initialInput]);

  return <section className="utility-calculator" aria-label="Scientific calculator">
    <details className="utility-calculator-history" open={historyOpen} onToggle={event => setHistoryOpen((event.target as HTMLDetailsElement).open)}><summary>History ({history.length})</summary>{history.length === 0 ? <p className="utility-calculator-history-empty">No calculations yet.</p> : <ul aria-label="Calculation history">{history.slice(0, 10).map((entry, index) => <li key={`${entry.result}-${index}`}><form onSubmit={event => { event.preventDefault(); setExpression(entry.expression); setHistoryOpen(false);} }><button type="submit" className="utility-calculator-history-item"><span>{entry.expression}</span><output>{entry.result}</output></button></form></li>)}</ul>}{history.length > 0 && <button type="button" className="utility-calculator-history-clear" onClick={() => persistHistory([])}>Clear history</button>}</details>
    <div className="utility-calculator-display">
      <div className="utility-calculator-display-toolbar">
        <div role="group" aria-label="Angle units"><button type="button" aria-pressed={angleMode === "deg"} onClick={() => persistMode("deg")}>DEG</button><button type="button" aria-pressed={angleMode === "rad"} onClick={() => persistMode("rad")}>RAD</button><button type="button" aria-pressed={angleMode === "grad"} onClick={() => persistMode("grad")}>GRAD</button></div>
        <div className="utility-calculator-memory" role="group" aria-label="Calculator memory">
          <button type="button" aria-pressed={second} onClick={() => setSecond(value => !value)}>2nd</button>
          <button type="button" onClick={() => append("!")} aria-label="n!">n!</button>
          <button type="button" onClick={() => append("abs(")} aria-label="Absolute value">abs</button>
          <button type="button" onClick={() => persistMemory(memory + (result ?? answer ?? 0))} aria-label="Add to memory">M+</button>
          <button type="button" onClick={() => persistMemory(0)} aria-label="Clear memory">MC</button>
          <button type="button" onClick={() => append(String(memory))} aria-label="Recall memory">MR</button>
          <span aria-live="polite">{memory ? `M ${formatUtilityNumber(memory)}` : ""}</span>
        </div>
        <button type="button" aria-label="Clear calculator" title="Clear calculator" onClick={clear}><RotateCcw size={16}/></button>
      </div>
      <input ref={inputRef} id={expressionId} aria-label="Calculator expression" value={expression} onChange={event => { setExpression(event.target.value); setError(""); setResult(null); }} onKeyDown={handleKeyDown} placeholder="Enter an expression" autoComplete="off" inputMode="text" />
      <div className="utility-calculator-answer" aria-live="polite">{error ? <span role="alert">{error}</span> : result === null ? <span className="utility-calculator-answer-placeholder">{expression ? "Press = to calculate" : "0"}</span> : <><output>{formatUtilityNumber(result)}</output><button type="button" aria-label="Copy result" title="Copy result" onClick={() => { void navigator.clipboard?.writeText(String(result)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }); }}><Copy size={15}/></button>{copied && <span className="utility-calculator-copied">Copied</span>}</>}</div>
    </div>
    <div className="utility-calculator-keypad" aria-label="Calculator keypad">{keypad(second).flatMap((row,rowIndex)=>row.map((key,keyIndex)=><button key={`${rowIndex}-${keyIndex}`} type="button" aria-label={key.action === "equals" ? "Equals" : key.label} className={`utility-calculator-key${key.tone?` is-${key.tone}`:""}`} style={{ gridColumn: keyIndex + 1, gridRow: key.action === "equals" ? "4 / span 4" : rowIndex + 1 }} onClick={()=>activateKey(key)}>{key.label}</button>))}</div>
    <p className="utility-calculator-hint">Use the keypad or type an expression. Press Enter to calculate. 2nd switches to inverse trigonometric functions.</p>
  </section>;
}
