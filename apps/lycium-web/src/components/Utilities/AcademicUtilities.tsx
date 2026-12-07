"use client";

import { useState } from "react";
import { calculateGpa, calculateWeightedGrade, countText, estimateDuration, requiredFinalExamScore } from "./AcademicUtilityModel";
import type { GradeScale } from "./AcademicUtilityModel";

function Input({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: "text" | "number" }) { return <label className="utility-chem-field"><span>{label}</span><input type={type} inputMode={type === "number" ? "decimal" : undefined} value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Output({ children }: { children: React.ReactNode }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function Alert({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function rounded(value: number, digits = 2) { return Number(value.toFixed(digits)).toString(); }

export function GpaUtility() {
  const [grades, setGrades] = useState("A, B+, A-"), [credits, setCredits] = useState("3, 4, 3"), [scale, setScale] = useState<GradeScale>("4.0"); let result = "—", error = "";
  try { result = rounded(calculateGpa(grades, credits, scale), 3); } catch (cause) { error = cause instanceof Error ? cause.message : "Check grades and credits."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Grading scale</span><select value={scale} onChange={event => setScale(event.target.value as GradeScale)}><option value="4.0">4.0 scale</option><option value="4.3">4.3 scale (A+ = 4.3)</option><option value="5.0">5.0 scale</option></select></label><Input label="Course grades (comma-separated)" value={grades} onChange={setGrades}/><Input label="Course credits in matching order" value={credits} onChange={setCredits}/><Output>{result} GPA</Output><Alert>{error}</Alert><small>Uses a common plus/minus mapping; institutional grade-point policies vary. Enter one grade and credit value per course.</small></div>;
}

export function WeightedGradeUtility() {
  const [scores, setScores] = useState("90, 85"), [weights, setWeights] = useState("40, 60"); let result = "—", error = "";
  try { result = `${rounded(calculateWeightedGrade(scores, weights))}%`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check scores and weights."; }
  return <div className="utility-chemistry"><Input label="Category scores (%)" value={scores} onChange={setScores}/><Input label="Category weights (%)" value={weights} onChange={setWeights}/><Output>{result}</Output><Alert>{error}</Alert><small>Enter scores and weights in matching order. Weights must total 100%; no automatic normalization is applied.</small></div>;
}

export function FinalExamGradeUtility() {
  const [target, setTarget] = useState("90"), [current, setCurrent] = useState("85"), [completedWeight, setCompletedWeight] = useState("80"), [finalWeight, setFinalWeight] = useState("20"); let result = "—", error = "";
  try { const score = requiredFinalExamScore(Number(target), Number(current), Number(completedWeight), Number(finalWeight)); result = score <= 0 ? "Already at target" : score > 100 ? `${rounded(score)}% needed (not attainable on a 100-point exam)` : `${rounded(score)}% needed`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check the grade weights."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Input label="Target course grade (%)" value={target} onChange={setTarget}/><Input label="Current grade on completed work (%)" value={current} onChange={setCurrent}/><Input label="Completed course weight (%)" value={completedWeight} onChange={setCompletedWeight}/><Input label="Final exam weight (%)" value={finalWeight} onChange={setFinalWeight}/></div><Output>{result}</Output><Alert>{error}</Alert><small>Assumes the current grade applies only to completed work. Completed and final weights must add to 100%.</small></div>;
}

export function WordCounterUtility() {
  const [text, setText] = useState(""); const counts = countText(text);
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Text</span><textarea aria-label="Text to count" rows={8} value={text} onChange={event => setText(event.target.value)}/></label><div className="utility-word-counts" aria-live="polite">{Object.entries({ Words: counts.words, Characters: counts.characters, "Characters without spaces": counts.charactersWithoutSpaces, Sentences: counts.sentences, Paragraphs: counts.paragraphs }).map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><small>Counts Unicode letters and numbers as words; sentence boundaries are estimated from terminal punctuation.</small></div>;
}

export function ReadingTimeUtility() {
  const [words, setWords] = useState("1000"), [readingRate, setReadingRate] = useState("220"), [speakingRate, setSpeakingRate] = useState("130"); let reading = "—", speaking = "—", error = "";
  try { reading = estimateDuration(Number(words), Number(readingRate)).display; speaking = estimateDuration(Number(words), Number(speakingRate)).display; } catch (cause) { error = cause instanceof Error ? cause.message : "Check word count and rates."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Input label="Word count" value={words} onChange={setWords} type="number"/><Input label="Reading rate (words/min)" value={readingRate} onChange={setReadingRate} type="number"/><Input label="Speaking rate (words/min)" value={speakingRate} onChange={setSpeakingRate} type="number"/></div><div className="utility-word-counts"><div><span>Reading time</span><strong>{reading}</strong></div><div><span>Speaking time</span><strong>{speaking}</strong></div></div><Alert>{error}</Alert><small>Rates are configurable estimates. Actual time varies with reading pace, pauses, and delivery style.</small></div>;
}
