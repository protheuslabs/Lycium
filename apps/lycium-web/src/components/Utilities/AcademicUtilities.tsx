"use client";

import { useEffect, useState } from "react";
import { calculateGpaSummary, calculateWeightedGrade, countText, keywordFrequencies, estimateReadingAndSpeaking, requiredFinalExamScore, roundMinimumExamScore, combineGpaPeriods, requiredFutureGpa } from "./AcademicUtilityModel";
import type { GradeScale } from "./AcademicUtilityModel";
import "./utilityVisuals.css";

function Input({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: "text" | "number" }) { return <label className="utility-chem-field"><span>{label}</span><input type={type} inputMode={type === "number" ? "decimal" : undefined} value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Output({ children }: { children: React.ReactNode }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function Alert({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function rounded(value: number, digits = 2) { return Number(value.toFixed(digits)).toString(); }

const GPA_STORE = "lycium.gpa-calculator.state";
function splitList(value: string) { return value.split(/[\s,;]+/).map(item => item.trim()).filter(Boolean); }
export function GpaUtility() {
  const [rows, setRows] = useState([{ grade: "A", credit: "3" }, { grade: "B+", credit: "4" }, { grade: "A-", credit: "3" }]), [scale, setScale] = useState<GradeScale>("4.0"), [previousGpa, setPreviousGpa] = useState(""), [previousCredits, setPreviousCredits] = useState(""), [targetGpa, setTargetGpa] = useState("3.5"), [futureCredits, setFutureCredits] = useState("15"), [hydrated, setHydrated] = useState(false); let result = "—", cumulative = "", planner = "", error = "";
  const grades = rows.map(row => row.grade).join(", "), credits = rows.map(row => row.credit).join(", ");
  const writeLists = (nextGrades: string, nextCredits: string) => {
    const gradeList = splitList(nextGrades), creditList = splitList(nextCredits);
    const count = Math.max(gradeList.length, creditList.length, 1);
    setRows(Array.from({ length: count }, (_, index) => ({ grade: gradeList[index] ?? "", credit: creditList[index] ?? "" })));
  };
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(GPA_STORE) ?? "null") as { grades?: string; credits?: string; scale?: GradeScale; rows?: Array<{ grade: string; credit: string }> } | null;
      if (stored?.rows?.length) setRows(stored.rows);
      else if (stored?.grades || stored?.credits) writeLists(stored.grades ?? "", stored.credits ?? "");
      if (stored?.scale === "4.0" || stored?.scale === "4.3" || stored?.scale === "5.0") setScale(stored.scale);
    } catch { /* Keep defaults when storage is unavailable. */ }
    setHydrated(true);
  }, []);
  useEffect(() => { if (!hydrated) return; try { localStorage.setItem(GPA_STORE, JSON.stringify({ grades, credits, scale, rows })); } catch { /* Ignore unavailable storage. */ } }, [hydrated, grades, credits, scale, rows]);
  try { const { gpa: current, gradedCredits } = calculateGpaSummary(grades, credits, scale); result = rounded(current, 3); const priorCredits = previousCredits.trim() ? Number(previousCredits) : 0; const priorGpa = previousGpa.trim() ? Number(previousGpa) : 0; if (!Number.isFinite(priorCredits) || priorCredits < 0 || priorCredits > 10000) throw new Error("Previous credits must be between 0 and 10,000."); if (priorCredits > 0) { if (!previousGpa.trim() || !Number.isFinite(priorGpa) || priorGpa < 0 || priorGpa > Number(scale)) throw new Error(`Enter a previous cumulative GPA from 0 to ${scale}.`); cumulative = rounded(combineGpaPeriods([{ gpa: priorGpa, credits: priorCredits }, { gpa: current, credits: gradedCredits }]), 3); } if (targetGpa.trim() && futureCredits.trim()) { const needed = requiredFutureGpa(cumulative ? Number(cumulative) : current, (cumulative ? priorCredits : 0) + gradedCredits, Number(targetGpa), Number(futureCredits), Number(scale)); planner = needed > Number(scale) ? `A ${rounded(needed, 3)} GPA is required, which is above the ${scale} scale.` : needed <= 0 ? "The target is already secured even with a 0.0 in the remaining credits." : `Need a ${rounded(needed, 3)} GPA across the next ${futureCredits} credits to reach ${targetGpa}.`; } } catch (cause) { error = cause instanceof Error ? cause.message : "Check grades and credits."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Grading scale</span><select value={scale} onChange={event => setScale(event.target.value as GradeScale)}><option value="4.0">4.0 scale</option><option value="4.3">4.3 scale (A+ = 4.3)</option><option value="5.0">5.0 scale</option></select></label>
    <div className="utility-course-table" role="table" aria-label="Course grades and credits">{rows.map((row, index) => <div className="utility-course-row" role="row" key={index}><label>Course {index + 1}<input aria-label={`Course ${index + 1} grade`} value={row.grade} onChange={event => setRows(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, grade: event.target.value } : item))}/></label><label>Credits<input aria-label={`Course ${index + 1} credits`} inputMode="decimal" value={row.credit} onChange={event => setRows(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, credit: event.target.value } : item))}/></label><button type="button" className="utility-chem-action" onClick={() => setRows(current => current.filter((_, itemIndex) => itemIndex !== index))} disabled={rows.length < 2}>Remove</button></div>)}<button type="button" className="utility-chem-action" onClick={() => setRows(current => [...current, { grade: "", credit: "" }])}>Add course</button></div>
    <Input label="Course grades (comma-separated)" value={grades} onChange={value => writeLists(value, credits)}/><Input label="Course credits in matching order" value={credits} onChange={value => writeLists(grades, value)}/>
    <Output>Current term GPA: {result}</Output><details className="gpa-cumulative-inputs"><summary>Include previous cumulative GPA</summary><div className="utility-chem-grid"><Input label="Previous cumulative GPA" value={previousGpa} onChange={setPreviousGpa} type="number"/><Input label="Previously graded credits" value={previousCredits} onChange={setPreviousCredits} type="number"/></div>{cumulative && <Output>Cumulative GPA after this term: {cumulative}</Output>}</details>
    <details className="gpa-planner-inputs"><summary>GPA planner</summary><div className="utility-chem-grid"><Input label="Target GPA" value={targetGpa} onChange={setTargetGpa} type="number"/><Input label="Future credits" value={futureCredits} onChange={setFutureCredits} type="number"/></div>{planner && <p className="utility-finance-detail">{planner}</p>}</details>
    <Alert>{error}</Alert><small>Uses a common plus/minus mapping; institutional grade-point policies vary. Enter one grade and credit value per course. Course rows stay in this browser after reload.</small></div>;
}

const WEIGHTED_STORE = "lycium.weighted-grade.state";
export function WeightedGradeUtility() {
  const [rows, setRows] = useState([{ name: "Homework", score: "90", weight: "40" }, { name: "Exams", score: "85", weight: "60" }]), [whatIfCategory, setWhatIfCategory] = useState("1"), [whatIfScore, setWhatIfScore] = useState(""), [hydrated, setHydrated] = useState(false); let result = "—", projection = "", error = "", letter = "";
  const scores = rows.map(row => row.score).join(", "), weights = rows.map(row => row.weight).join(", "), names = rows.map(row => row.name).join(", ");
  const writeLists = (nextScores: string, nextWeights: string, nextNames = names) => {
    const scoreList = splitList(nextScores), weightList = splitList(nextWeights), nameList = nextNames.split(",").map(item => item.trim());
    const count = Math.max(scoreList.length, weightList.length, 1);
    setRows(Array.from({ length: count }, (_, index) => ({ name: nameList[index] || `Category ${index + 1}`, score: scoreList[index] ?? "", weight: weightList[index] ?? "" })));
  };
  useEffect(() => { try { const stored = JSON.parse(localStorage.getItem(WEIGHTED_STORE) ?? "null") as { scores?: string; weights?: string; names?: string; rows?: Array<{ name: string; score: string; weight: string }> } | null; if (stored?.rows?.length) setRows(stored.rows); else if (stored?.scores || stored?.weights) writeLists(stored.scores ?? "", stored.weights ?? "", stored.names ?? ""); } catch { /* Keep defaults. */ } setHydrated(true); }, []);
  useEffect(() => { if (!hydrated) return; try { localStorage.setItem(WEIGHTED_STORE, JSON.stringify({ scores, weights, names, rows })); } catch { /* Ignore unavailable storage. */ } }, [hydrated, scores, weights, names, rows]);
  try { const numeric = calculateWeightedGrade(scores, weights); result = `${rounded(numeric)}%`; letter = numeric >= 90 ? "A" : numeric >= 80 ? "B" : numeric >= 70 ? "C" : numeric >= 60 ? "D" : "F"; if (whatIfScore.trim()) { const scoreList = scores.split(/[\s,;]+/).filter(Boolean).map(Number), index=Number(whatIfCategory)-1; if (!Number.isInteger(index)||index<0||index>=scoreList.length) throw new Error("Choose an existing category number."); scoreList[index]=Number(whatIfScore); projection=`Projected grade with category ${whatIfCategory} at ${rounded(Number(whatIfScore))}%: ${rounded(calculateWeightedGrade(scoreList.join(","),weights))}%`; } } catch (cause) { error = cause instanceof Error ? cause.message : "Check scores and weights."; }
  const categoryCount=rows.length;
  const weightTotal = rows.map(row => Number(row.weight)).filter(Number.isFinite).reduce((sum, value) => sum + value, 0);
  return <div className="utility-chemistry">
    <div className="utility-course-table" role="table" aria-label="Weighted grade categories">{rows.map((row, index) => <div className="utility-course-row is-weighted" role="row" key={index}><label>Name<input aria-label={`Category ${index + 1} name`} value={row.name} onChange={event => setRows(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))}/></label><label>Score %<input aria-label={`Category ${index + 1} score`} inputMode="decimal" value={row.score} onChange={event => setRows(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, score: event.target.value } : item))}/></label><label>Weight %<input aria-label={`Category ${index + 1} weight`} inputMode="decimal" value={row.weight} onChange={event => setRows(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, weight: event.target.value } : item))}/></label><button type="button" className="utility-chem-action" disabled={rows.length < 2} onClick={() => setRows(current => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button></div>)}<button type="button" className="utility-chem-action" onClick={() => setRows(current => [...current, { name: `Category ${current.length + 1}`, score: "", weight: "" }])}>Add category</button><p className="utility-finance-detail">Weight total: {Number(weightTotal.toFixed(4))}%</p></div>
    <Input label="Category scores (%)" value={scores} onChange={value => writeLists(value, weights)}/><Input label="Category weights (%)" value={weights} onChange={value => writeLists(scores, value)}/>
    <Output>{result}</Output>{letter && <p className="utility-finance-detail">Letter grade on a common 90/80/70/60 scale: {letter}</p>}<section className="utility-what-if"><strong>What if a future score changes?</strong><div className="utility-chem-grid"><label className="utility-chem-field"><span>Category number</span><select value={whatIfCategory} onChange={event=>setWhatIfCategory(event.target.value)}>{Array.from({length:Math.max(1,categoryCount)},(_,i)=><option key={i+1} value={i+1}>{rows[i]?.name || `Category ${i+1}`}</option>)}</select></label><Input label="Projected score (%)" value={whatIfScore} onChange={setWhatIfScore}/></div>{projection&&<output aria-live="polite">{projection}</output>}</section><Alert>{error}</Alert><small>Enter scores and weights in matching order. Weights must total 100%; no automatic normalization is applied. Letter bands use a common 90/80/70/60 scale.</small></div>;
}

export function FinalExamGradeUtility() {
  const [target, setTarget] = useState("90"), [current, setCurrent] = useState("85"), [completedWeight, setCompletedWeight] = useState("80"), [finalWeight, setFinalWeight] = useState("20"); let result = "—", error = "";
  const incomplete = [target, current, completedWeight, finalWeight].some(value => !value.trim());
  if (!incomplete) try { const score = requiredFinalExamScore(Number(target), Number(current), Number(completedWeight), Number(finalWeight)); result = score <= 0 ? "Already at target" : score > 100 ? `${rounded(score) === "100" ? "More than 100" : rounded(score)}% needed (not attainable on a 100-point exam)` : `${roundMinimumExamScore(score)}% needed`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check the grade weights."; }
  let targets: {label:string;score:string}[]=[]; if (!incomplete && !error) try { targets=[90,80,70,60].map(value=>{const score=requiredFinalExamScore(value,Number(current),Number(completedWeight),Number(finalWeight));return{label:`${value}% course grade`,score:score<=0?"Already at target":score>100?`${rounded(score) === "100" ? "More than 100" : rounded(score)}% · not attainable`:`${roundMinimumExamScore(score)}%`};}); } catch { targets=[]; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Input label="Target course grade (%)" value={target} onChange={setTarget}/><Input label="Current grade on completed work (%)" value={current} onChange={setCurrent}/><Input label="Completed course weight (%)" value={completedWeight} onChange={setCompletedWeight}/><Input label="Final exam weight (%)" value={finalWeight} onChange={setFinalWeight}/></div><Output>{result}</Output><Alert>{incomplete ? "Enter your target, current grade, and both weights." : error}</Alert>{targets.length>0&&<table className="utility-target-table"><caption>Required exam scores by course target</caption><tbody>{targets.map(row=><tr key={row.label}><th scope="row">{row.label}</th><td>{row.score}</td></tr>)}</tbody></table>}<small>Assumes the current grade applies only to completed work. Completed and final weights must add to 100%. Attainable minimum scores round up to the nearest 0.01%.</small></div>;
}

const WORD_STORE = "lycium.word-counter.text";
export function WordCounterUtility() {
  const [text, setText] = useState(""), [excludeCommon, setExcludeCommon] = useState(false), [hydrated, setHydrated] = useState(false); const counts = countText(text);
  useEffect(() => { try { setText(localStorage.getItem(WORD_STORE) ?? ""); } catch { /* Keep empty draft. */ } setHydrated(true); }, []);
  useEffect(() => { if (!hydrated) return; try { localStorage.setItem(WORD_STORE, text); } catch { /* Ignore unavailable storage. */ } }, [hydrated, text]);
  const keywords = keywordFrequencies(text.replace(/https?:\/\/\S+/gi, " "), excludeCommon);
  const reading = counts.words ? estimateReadingAndSpeaking(String(counts.words), "220", "130") : null;
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Text</span><textarea aria-label="Text to count" rows={8} value={text} onChange={event => setText(event.target.value)}/></label><div className="utility-row-actions"><button type="button" className="utility-chem-action" onClick={() => setText("")}>Clear text</button><button type="button" className="utility-chem-action" onClick={() => void navigator.clipboard?.writeText(text)}>Copy text</button></div><div className="utility-word-counts" aria-live="polite">{Object.entries({ Words: counts.words, Characters: counts.characters, "Characters without spaces": counts.charactersWithoutSpaces, Sentences: counts.sentences, Paragraphs: counts.paragraphs, "Reading time": reading?.reading ?? "—", "Speaking time": reading?.speaking ?? "—" }).map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><section className="utility-keyword-frequency"><h3>Keyword frequency</h3><label><input type="checkbox" checked={excludeCommon} onChange={event=>setExcludeCommon(event.target.checked)}/> Exclude common words</label>{keywords.length?<ol>{keywords.map(([word,count])=><li key={word}><span>{word}</span><strong>{count}</strong></li>)}</ol>:<p>Enter text to see repeated words.</p>}</section><small>Counts Unicode letters and numbers as words; sentence boundaries are estimated from terminal punctuation. Keyword counts ignore capitalization, URLs, and group straight and curly apostrophes. Hyphenated terms stay together. Reading time uses 220 wpm and speaking time uses 130 wpm.</small></div>;
}

export function ReadingTimeUtility() {
  const [words, setWords] = useState("1000"), [readingRate, setReadingRate] = useState("220"), [speakingRate, setSpeakingRate] = useState("130");
  const [useScript, setUseScript] = useState(false), [script, setScript] = useState("");
  const scriptWordCount = useScript ? countText(script).words : null;
  const { reading, speaking, errors } = estimateReadingAndSpeaking(
    scriptWordCount === null ? words : script.trim() ? String(scriptWordCount) : "",
    readingRate,
    speakingRate,
  );
  const presets = [
    { name: "Careful study", rate: "150", kind: "reading" },
    { name: "Normal reading", rate: "220", kind: "reading" },
    { name: "Public speaking", rate: "130", kind: "speaking" },
  ] as const;
  return (
    <div className="utility-chemistry">
      <label className="utility-row-actions"><input type="checkbox" checked={useScript} onChange={event => setUseScript(event.target.checked)} /> Estimate from pasted text</label>
      {useScript && <label className="utility-chem-field"><span>Text to estimate</span><textarea rows={5} value={script} onChange={event => setScript(event.target.value)} /><small>{scriptWordCount} words · Pasted text is not saved.</small></label>}
      <div className="utility-chem-grid">
        {!useScript && <Input label="Word count" value={words} onChange={setWords} type="number" />}
        <Input label="Reading rate (words/min)" value={readingRate} onChange={setReadingRate} type="number" />
        <Input label="Speaking rate (words/min)" value={speakingRate} onChange={setSpeakingRate} type="number" />
      </div>
      <div className="utility-reading-presets" role="group" aria-label="Reading and speaking speed presets">
        {presets.map(preset => <button type="button" key={preset.name}
          aria-pressed={(preset.kind === "reading" ? readingRate : speakingRate) === preset.rate}
          onClick={() => (preset.kind === "reading" ? setReadingRate : setSpeakingRate)(preset.rate)}
        >{preset.name} · {preset.rate} wpm</button>)}
      </div>
      <div className="utility-word-counts"><div><span>Reading time</span><strong>{reading ?? "—"}</strong></div><div><span>Speaking time</span><strong>{speaking ?? "—"}</strong></div></div>
      <Alert>{errors.join(" ")}</Alert>
      <small>Rates are configurable estimates. Actual time varies with reading pace, pauses, and delivery style.</small>
    </div>
  );
}
