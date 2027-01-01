"use client";

import { useState } from "react";
import { calculateGpaSummary, weightedGradeSummary, estimateWordBudget, countText, keywordFrequencies, estimateReadingAndSpeaking, requiredFinalExamScore, roundMinimumExamScore, combineGpaPeriods } from "./AcademicUtilityModel";
import type { GradeScale } from "./AcademicUtilityModel";

function Input({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: "text" | "number" }) { return <label className="utility-chem-field"><span>{label}</span><input type={type} inputMode={type === "number" ? "decimal" : undefined} value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Output({ children }: { children: React.ReactNode }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function Alert({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function rounded(value: number, digits = 2) { return Number(value.toFixed(digits)).toString(); }

export function GpaUtility() {
  const [grades, setGrades] = useState("A, B+, A-"), [credits, setCredits] = useState("3, 4, 3"), [scale, setScale] = useState<GradeScale>("4.0"), [previousGpa, setPreviousGpa] = useState(""), [previousCredits, setPreviousCredits] = useState(""); let result = "—", cumulative = "", error = "", includedCredits = 0;
  try { const { gpa: current, gradedCredits } = calculateGpaSummary(grades, credits, scale); result = rounded(current, 3); includedCredits = gradedCredits; const priorCredits = previousCredits.trim() ? Number(previousCredits) : 0; const priorGpa = previousGpa.trim() ? Number(previousGpa) : 0; if (!Number.isFinite(priorCredits) || priorCredits < 0 || priorCredits > 10000) throw new Error("Previous credits must be between 0 and 10,000."); if (priorCredits > 0) { if (!previousGpa.trim() || !Number.isFinite(priorGpa) || priorGpa < 0 || priorGpa > Number(scale)) throw new Error(`Enter a previous cumulative GPA from 0 to ${scale}.`); cumulative = rounded(combineGpaPeriods([{ gpa: priorGpa, credits: priorCredits }, { gpa: current, credits: gradedCredits }]), 3); } } catch (cause) { error = cause instanceof Error ? cause.message : "Check grades and credits."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Grading scale</span><select value={scale} onChange={event => setScale(event.target.value as GradeScale)}><option value="4.0">4.0 scale</option><option value="4.3">4.3 scale (A+ = 4.3)</option><option value="5.0">5.0 scale</option></select></label><Input label="Course grades (comma-separated)" value={grades} onChange={setGrades}/><Input label="Course credits in matching order" value={credits} onChange={setCredits}/><Output>Current term GPA: {result}</Output>{result !== "—" && <small>Graded credits included: {includedCredits}</small>}<details className="gpa-cumulative-inputs"><summary>Include previous cumulative GPA</summary><div className="utility-chem-grid"><Input label="Previous cumulative GPA" value={previousGpa} onChange={setPreviousGpa} type="number"/><Input label="Previously graded credits" value={previousCredits} onChange={setPreviousCredits} type="number"/></div>{cumulative && <Output>Cumulative GPA after this term: {cumulative}</Output>}</details><Alert>{error}</Alert><small>Uses a common plus/minus mapping; institutional grade-point policies vary. Enter one grade and credit value per course. P (pass) and W (withdrawal) are excluded from graded credits; check your institution’s policy.</small></div>;
}

export function WeightedGradeUtility() {
  const [scores, setScores] = useState("90, 85"), [weights, setWeights] = useState("40, 60"), [whatIfCategory, setWhatIfCategory] = useState("1"), [whatIfScore, setWhatIfScore] = useState(""); let result = "—", projection = "", error = "";
  try { const summary = weightedGradeSummary(scores, weights); result = `${rounded(summary.grade)}%${summary.gradedWeight < 100 - 1e-8 ? ` on ${rounded(summary.gradedWeight)}% of course weight` : ""}`; if (whatIfScore.trim()) { const scoreList = scores.split(/[\s,;]+/).filter(Boolean), index=Number(whatIfCategory)-1; if (!Number.isInteger(index)||index<0||index>=scoreList.length) throw new Error("Choose an existing category number."); scoreList[index]=whatIfScore.trim(); if (!Number.isFinite(Number(whatIfScore)) || Number(whatIfScore) < 0 || Number(whatIfScore) > 100) throw new Error("Projected score must be between 0 and 100 percent."); const projected = weightedGradeSummary(scoreList.join(","),weights); projection=`Projected grade with category ${whatIfCategory} at ${rounded(Number(whatIfScore))}%: ${rounded(projected.grade)}%${projected.gradedWeight < 100 - 1e-8 ? ` on ${rounded(projected.gradedWeight)}% of course weight` : ""}`; } } catch (cause) { error = cause instanceof Error ? cause.message : "Check scores and weights."; }
  const categoryCount=scores.split(/[\s,;]+/).filter(Boolean).length;
  return <div className="utility-chemistry"><Input label="Category scores (%)" value={scores} onChange={value=>{setScores(value); if (Number(whatIfCategory)>value.split(/[\s,;]+/).filter(Boolean).length) {setWhatIfCategory("1"); setWhatIfScore("");}}}/><Input label="Category weights (%)" value={weights} onChange={setWeights}/><Output>{result}</Output><section className="utility-what-if"><strong>What if a future score changes?</strong><div className="utility-chem-grid"><label className="utility-chem-field"><span>Category number</span><select value={whatIfCategory} onChange={event=>setWhatIfCategory(event.target.value)}>{Array.from({length:Math.max(1,categoryCount)},(_,i)=><option key={i+1} value={i+1}>Category {i+1}</option>)}</select></label><Input label="Projected score (%)" value={whatIfScore} onChange={setWhatIfScore}/></div>{projection&&<output aria-live="polite">{projection}</output>}</section><Alert>{error}</Alert><small>Enter scores and weights in matching order. Weights must total 100%. Enter - for an ungraded category; the current grade uses only scored categories and shows the included course weight.</small></div>;
}

export function FinalExamGradeUtility() {
  const [target, setTarget] = useState("90"), [current, setCurrent] = useState("85"), [completedWeight, setCompletedWeight] = useState("80"), [finalWeight, setFinalWeight] = useState("20"); let result = "—", error = "";
  const incomplete = [target, current, completedWeight, finalWeight].some(value => !value.trim());
  if (!incomplete) try { const score = requiredFinalExamScore(Number(target), Number(current), Number(completedWeight), Number(finalWeight)); result = score <= 0 ? "Already at target" : score > 100 ? `${rounded(score) === "100" ? "More than 100" : rounded(score)}% needed (not attainable on a 100-point exam)` : `${roundMinimumExamScore(score)}% needed`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check the grade weights."; }
  let targets: {label:string;score:string}[]=[]; if (!incomplete && !error) try { targets=[90,80,70,60].map(value=>{const score=requiredFinalExamScore(value,Number(current),Number(completedWeight),Number(finalWeight));return{label:`${value}% course grade`,score:score<=0?"Already at target":score>100?`${rounded(score) === "100" ? "More than 100" : rounded(score)}% · not attainable`:`${roundMinimumExamScore(score)}%`};}); } catch { targets=[]; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Input label="Target course grade (%)" value={target} onChange={setTarget}/><Input label="Current grade on completed work (%)" value={current} onChange={setCurrent}/><Input label="Completed course weight (%)" value={completedWeight} onChange={setCompletedWeight}/><Input label="Final exam weight (%)" value={finalWeight} onChange={setFinalWeight}/></div><Output>{result}</Output><Alert>{incomplete ? "Enter your target, current grade, and both weights." : error}</Alert>{targets.length>0&&<p>Attainable course grades: {rounded(Number(current)*Number(completedWeight)/100)}%–{rounded(Number(current)*Number(completedWeight)/100+Number(finalWeight))}% (exam scores from 0 to 100%).</p>}{targets.length>0&&<table className="utility-target-table"><caption>Required exam scores by course target</caption><tbody>{targets.map(row=><tr key={row.label}><th scope="row">{row.label}</th><td>{row.score}</td></tr>)}</tbody></table>}<small>Assumes the current grade applies only to completed work. Completed and final weights must add to 100%. Attainable minimum scores round up to the nearest 0.01%.</small></div>;
}

export function WordCounterUtility() {
  const [text, setText] = useState(""), [excludeCommon, setExcludeCommon] = useState(false), [selection, setSelection] = useState("");
  const scopedText = selection || text; const counts = countText(scopedText);
  const keywords = keywordFrequencies(scopedText, excludeCommon);
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Text</span><textarea aria-label="Text to count" rows={8} value={text} onChange={event => {setText(event.target.value);setSelection("");}} onSelect={event=>{const {value,selectionStart,selectionEnd}=event.currentTarget;setSelection(value.slice(selectionStart,selectionEnd));}}/></label><p role="status">{selection ? "Counting selected text" : "Counting full text"}</p><div className="utility-word-counts" aria-live="polite">{Object.entries({ Words: counts.words, Characters: counts.characters, "Characters without spaces": counts.charactersWithoutSpaces, Sentences: counts.sentences, Paragraphs: counts.paragraphs }).map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><section className="utility-keyword-frequency"><h3>Keyword frequency</h3><label><input type="checkbox" checked={excludeCommon} onChange={event=>setExcludeCommon(event.target.checked)}/> Exclude common words</label>{keywords.length?<ol>{keywords.map(([word,count])=><li key={word}><span>{word}</span><strong>{count}</strong></li>)}</ol>:<p>Enter text to see repeated words.</p>}</section><small>Counts Unicode letters and numbers as words; sentence boundaries are estimated from terminal punctuation, ignoring decimal points between digits. Keyword counts ignore capitalization and group straight and curly apostrophes. Hyphenated terms stay together.</small></div>;
}

export function ReadingTimeUtility() {
  const [words, setWords] = useState("1000"), [readingRate, setReadingRate] = useState("220"), [speakingRate, setSpeakingRate] = useState("130");
  const [useScript, setUseScript] = useState(false), [script, setScript] = useState(""), [minutesBudget,setMinutesBudget] = useState("");
  const scriptWordCount = useScript ? countText(script).words : null;
  const { reading, speaking, errors } = estimateReadingAndSpeaking(
    scriptWordCount === null ? words : script.trim() ? String(scriptWordCount) : "",
    readingRate,
    speakingRate,
  );
  const readingBudget = estimateWordBudget(minutesBudget,readingRate), speakingBudget = estimateWordBudget(minutesBudget,speakingRate);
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
      <section className="utility-what-if" aria-label="Word budget"><strong>Plan a time budget</strong><Input label="Available time (minutes)" value={minutesBudget} onChange={setMinutesBudget} type="number"/>{minutesBudget.trim() && <p role="status">Reading: {readingBudget === null ? "—" : readingBudget.toLocaleString()} words · Speaking: {speakingBudget === null ? "—" : speakingBudget.toLocaleString()} words</p>}</section>
      <small>Rates are configurable estimates. Actual time varies with reading pace, pauses, and delivery style.</small>
    </div>
  );
}
