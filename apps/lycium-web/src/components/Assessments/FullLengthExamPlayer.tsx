"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Flag, MinusCircle, PlusCircle } from "lucide-react";
import QuickToolsLauncher from "../Utilities/QuickToolsLauncher";
import { getCorrectExamOptionId, getStimulus, gradeExamResponse } from "./examPrepEngine";
import { advanceFullLengthExam, fullLengthTimeRemaining, type FullLengthExamRun } from "./fullLengthExam";

type Props = { run: FullLengthExamRun; onRunChange: (run: FullLengthExamRun) => void; onBack: () => void };

const referenceSheet = [
  "Circle: A = πr², C = 2πr",
  "Rectangle: A = lw",
  "Triangle: A = ½bh",
  "Rectangular prism: V = lwh",
  "Right triangle: a² + b² = c²",
  "Quadratic formula: x = (−b ± √(b² − 4ac)) / 2a",
];

function formatClock(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

export default function FullLengthExamPlayer({ run, onRunChange, onBack }: Props) {
  const [now, setNow] = useState(Date.now());
  const [showCalculator, setShowCalculator] = useState(false);
  const [showReference, setShowReference] = useState(false);
  const currentModule = run.form.modules[run.moduleIndex];
  const currentQuestion = currentModule?.questions[run.questionIndex];
  const currentStimulus = currentQuestion ? getStimulus(currentQuestion, currentModule?.stimuli) : undefined;
  const remaining = fullLengthTimeRemaining(run, now);
  const results = useMemo(() => run.form.modules.flatMap(module => module.questions.map(question => ({
    question,
    module,
    response: run.responses[question.id] ?? "",
    correct: gradeExamResponse(question, run.responses[question.id] ?? "", module.displayedOptionIdsByQuestionId[question.id]),
  }))), [run.form, run.responses]);
  const correctCount = results.filter(item => item.correct).length;
  const skillResults = useMemo(() => {
    const bySkill = new Map<string, { skill: string; correct: number; attempted: number }>();
    for (const result of results) {
      const skill = result.question.skill;
      const entry = bySkill.get(skill) ?? { skill, correct: 0, attempted: 0 };
      entry.attempted += 1;
      if (result.correct) entry.correct += 1;
      bySkill.set(skill, entry);
    }
    return [...bySkill.values()].sort((left, right) => left.correct / left.attempted - right.correct / right.attempted || left.skill.localeCompare(right.skill));
  }, [results]);

  const update = (change: (previous: FullLengthExamRun) => FullLengthExamRun) => {
    const next = change(run);
    onRunChange(next);
    setNow(Date.now());
  };

  useEffect(() => {
    if (run.stage === "complete") return;
    const timer = window.setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      if (fullLengthTimeRemaining(run, tick) === 0) onRunChange(advanceFullLengthExam(run, tick));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [run, onRunChange]);

  const setResponse = (questionId: string, response: string) => update(previous => ({
    ...previous,
    responses: { ...previous.responses, [questionId]: response },
  }));

  const toggleFlag = (questionId: string) => update(previous => ({
    ...previous,
    reviewFlags: previous.reviewFlags.includes(questionId)
      ? previous.reviewFlags.filter(id => id !== questionId)
      : [...previous.reviewFlags, questionId],
  }));

  const toggleEliminated = (questionId: string, optionId: string) => update(previous => {
    const current = previous.eliminatedOptionIdsByQuestionId[questionId] ?? [];
    const next = current.includes(optionId) ? current.filter(id => id !== optionId) : [...current, optionId];
    return { ...previous, eliminatedOptionIdsByQuestionId: { ...previous.eliminatedOptionIdsByQuestionId, [questionId]: next } };
  });

  const setQuestionIndex = (questionIndex: number) => update(previous => ({ ...previous, questionIndex }));
  const nextQuestion = () => currentModule && update(previous => ({ ...previous, questionIndex: Math.min(previous.questionIndex + 1, currentModule.questions.length - 1) }));
  const previousQuestion = () => update(previous => ({ ...previous, questionIndex: Math.max(previous.questionIndex - 1, 0) }));

  if (run.stage === "complete") {
    return <section className="full-exam-player" aria-labelledby="full-exam-result-title">
      <div className="full-exam-toolbar"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Assessment Library</button><span>Completed · {run.form.title}</span></div>
      <h2 id="full-exam-result-title">Practice result: {correctCount} of {results.length}</h2>
      <p className="exam-prep-feedback">Raw accuracy: {Math.round(correctCount / Math.max(results.length, 1) * 100)}%. This is descriptive practice feedback, not an official or calibrated SAT/ACT score.</p>
      <section className="full-exam-skill-results" aria-labelledby="full-exam-skill-title"><h3 id="full-exam-skill-title">Skill review</h3>{skillResults.map(item => <div key={item.skill}><span>{item.skill}</span><strong>{item.correct}/{item.attempted}</strong></div>)}</section>
      {run.form.modules.map(module => <section className="full-exam-solutions" key={module.id}><h3>{module.title} · worked solutions</h3>{module.questions.map((question, index) => {
        const response = run.responses[question.id] ?? "";
        const correct = gradeExamResponse(question, response, module.displayedOptionIdsByQuestionId[question.id]);
        const correctOptionId = getCorrectExamOptionId(question);
        const correctAnswer = question.type === "single-choice" ? question.options?.[question.optionIds?.indexOf(correctOptionId ?? "") ?? -1] : question.answer;
        return <article key={question.id} className="full-exam-solution"><strong>Question {index + 1}: {correct ? "Correct" : "Review"}</strong><p>{question.prompt}</p>{!correct && <p>Your answer: {response || "No answer"} · Correct answer: {correctAnswer}</p>}<p>{question.explanation}</p></article>;
      })}</section>)}
      <button className="exam-prep-submit" type="button" onClick={onBack}>Back to Assessment Library</button>
    </section>;
  }

  if (run.stage === "break") {
    return <section className="full-exam-player full-exam-break" aria-labelledby="full-exam-break-title">
      <div className="full-exam-toolbar"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Save and leave</button><span>Scheduled break · {formatClock(remaining)}</span></div>
      <h2 id="full-exam-break-title">You have a break</h2>
      <p>The next timed module begins when the break ends. You can continue early or return later; the timer resumes from the saved break deadline.</p>
      <button className="exam-prep-submit" type="button" onClick={() => update(previous => advanceFullLengthExam(previous))}>Continue to {run.form.modules[run.moduleIndex]?.title ?? "the next module"} <ArrowRight size={16}/></button>
    </section>;
  }

  if (!currentModule || !currentQuestion) return <section className="full-exam-player"><p role="alert">This saved exam module is unavailable.</p><button type="button" onClick={onBack}>Back to Assessment Library</button></section>;

  const questionIds = currentModule.questions.map(question => question.id);
  const currentDisplayedOptions = currentModule.displayedOptionIdsByQuestionId[currentQuestion.id] ?? currentQuestion.optionIds ?? [];
  const eliminated = run.eliminatedOptionIdsByQuestionId[currentQuestion.id] ?? [];
  const moduleAnswered = currentModule.questions.filter(question => Boolean(run.responses[question.id]?.trim())).length;
  const overallIndex = run.form.modules.slice(0, run.moduleIndex).reduce((sum, module) => sum + module.questionCount, 0) + run.questionIndex + 1;
  const mathModule = currentModule.section === "sat-math" || currentModule.section === "act-math";

  return <section className="full-exam-player" aria-labelledby="full-exam-title">
    <div className="full-exam-toolbar"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Save and leave</button><span>{run.form.title}</span><strong className={remaining < 300 ? "is-low-time" : ""} aria-live="polite">{formatClock(remaining)}</strong></div>
    <div className="full-exam-progress"><span>{currentModule.title}</span><span>Question {run.questionIndex + 1} of {currentModule.questionCount} · {moduleAnswered} answered</span><span>Total {overallIndex} of {run.form.questionCount}</span></div>
    <h2 id="full-exam-title">{currentModule.title}</h2>
    <div className="full-exam-tools">{mathModule && <><button type="button" onClick={() => setShowCalculator(open => !open)}>Calculator</button>{run.form.framework === "sat" && <button type="button" onClick={() => setShowReference(open => !open)}>Reference sheet</button>}</>}
      <button type="button" aria-pressed={run.reviewFlags.includes(currentQuestion.id)} onClick={() => toggleFlag(currentQuestion.id)}><Flag size={15}/> {run.reviewFlags.includes(currentQuestion.id) ? "Remove review flag" : "Mark for review"}</button>
      {showReference && <aside className="full-exam-reference" aria-label="Lycium math reference sheet">{referenceSheet.map(item => <p key={item}>{item}</p>)}</aside>}
      {showCalculator && <div className="full-exam-calculator"><QuickToolsLauncher initialUtilityId="scientific-calculator"/></div>}
    </div>
    <div className="full-exam-workspace">
      {currentStimulus && <aside className="full-exam-passage"><strong>{currentStimulus.title}</strong>{currentStimulus.body && <p>{currentStimulus.body}</p>}{currentStimulus.rows && <table><tbody>{currentStimulus.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => rowIndex === 0 ? <th key={cellIndex}>{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table>}</aside>}
      <article className="full-exam-question" data-question-id={currentQuestion.id}>
        <div className="exam-prep-question-heading"><span>Question {run.questionIndex + 1}</span><span>{currentQuestion.domain} · {currentQuestion.skill}</span></div>
        <p className="exam-prep-prompt">{currentQuestion.prompt}</p>
        {currentQuestion.type === "single-choice" ? <fieldset><legend>Choose one answer</legend>{currentDisplayedOptions.map((optionId, optionIndex) => {
          const sourceIndex = currentQuestion.optionIds!.indexOf(optionId);
          const option = currentQuestion.options![sourceIndex]!;
          const isEliminated = eliminated.includes(optionId);
          return <div className={`full-exam-option ${isEliminated ? "is-eliminated" : ""}`} key={optionId}>
            <label><input type="radio" name={currentQuestion.id} value={optionId} checked={run.responses[currentQuestion.id] === optionId} onChange={() => setResponse(currentQuestion.id, optionId)}/><span>{String.fromCharCode(65 + optionIndex)}. {option}</span></label>
            <button type="button" aria-label={`${isEliminated ? "Restore" : "Eliminate"} answer ${String.fromCharCode(65 + optionIndex)}`} aria-pressed={isEliminated} onClick={() => toggleEliminated(currentQuestion.id, optionId)}>{isEliminated ? <PlusCircle size={16}/> : <MinusCircle size={16}/>}</button>
          </div>;
        })}</fieldset> : <label className="exam-prep-numeric"><span>Your answer</span><input type="number" step="any" inputMode="decimal" value={run.responses[currentQuestion.id] ?? ""} onChange={event => setResponse(currentQuestion.id, event.target.value)}/></label>}
      </article>
    </div>
    <nav className="full-exam-question-nav" aria-label="Questions in this module">{currentModule.questions.map((question, index) => <button type="button" key={question.id} aria-current={index === run.questionIndex ? "step" : undefined} aria-label={`Question ${index + 1}${run.responses[question.id]?.trim() ? ", answered" : ", unanswered"}${run.reviewFlags.includes(question.id) ? ", flagged for review" : ""}`} className={`${run.responses[question.id]?.trim() ? "is-answered" : ""} ${run.reviewFlags.includes(question.id) ? "is-flagged" : ""}`} onClick={() => setQuestionIndex(index)}>{index + 1}</button>)}</nav>
    <div className="full-exam-navigation"><button type="button" disabled={run.questionIndex === 0} onClick={previousQuestion}><ArrowLeft size={16}/> Previous</button><button type="button" disabled={run.questionIndex >= currentModule.questionCount - 1} onClick={nextQuestion}>Next <ArrowRight size={16}/></button><button type="button" className="full-exam-finish-module" onClick={() => {
      if (window.confirm("End this timed module now? Unanswered questions will be submitted blank, and this module cannot be reopened.")) update(previous => advanceFullLengthExam(previous));
    }}>{run.moduleIndex === run.form.modules.length - 1 ? "Finish exam" : "End module"}</button></div>
    <p className="exam-prep-feedback" role="status">Answers, flags, and the timer are saved on this device. When time expires, this module submits automatically.</p>
  </section>;
}
