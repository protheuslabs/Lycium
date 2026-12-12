"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpenCheck, RotateCcw } from "lucide-react";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { hostedSupabaseLearnerRecordsRepository } from "../../runtime/supabaseLearnerRecordsRepository";
import { createSectionForm, getStimulus, gradeExamResponse, getCorrectExamOptionId, sectionQuestions } from "./examPrepEngine";
import { examQuestionBank, examSectionCatalog, getExamQuestionRevision, type ExamFramework, type ExamSectionId } from "./examPrepBank";

type FormState = ReturnType<typeof createSectionForm>;
type SavedPractice = { form: FormState; responses: Record<string, string>; startedAt: string; submittedAt?: string };
type PracticeHistoryRecord = Pick<SavedPractice, "form" | "responses" | "startedAt" | "submittedAt"> & { submittedAt: string };
const userScopedKey = (userId: string | undefined, key: string) => `${key}:${userId ?? "anonymous"}`;
const seenKey = (userId: string | undefined, framework: ExamFramework, section: ExamSectionId) => userScopedKey(userId, `lycium-exam-prep-seen:${framework}:${section}`);
const writingPrompt = "Some communities are considering using vacant public spaces for shared gardens. Write an essay in which you explain your position on whether a community garden is a worthwhile use of public space. Support your position with reasons and examples, and address a different perspective.";
const writingRubric = ["Ideas and analysis: states a clear position and develops relevant reasons", "Development and support: uses specific examples and explains how they support the position", "Organization: presents a purposeful progression of ideas and clear relationships", "Language use: uses precise wording and follows standard written English conventions"];

export default function ExamPrepLibrary() {
  const auth = useSupabaseCourseAuth();
  const [active, setActive] = useState<SavedPractice | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);
  const [history, setHistory] = useState<PracticeHistoryRecord[]>([]);
  const [writingMode, setWritingMode] = useState(false);
  const [writing, setWriting] = useState("");
  const [writingSaved, setWritingSaved] = useState(false);
  const userId = auth.session?.userId;
  const currentActiveKey = userScopedKey(userId, "lycium-exam-prep-active-v1");
  const currentHistoryKey = userScopedKey(userId, "lycium-exam-prep-history-v1");
  const currentWritingKey = userScopedKey(userId, "lycium-exam-prep-act-writing-v1");
  const questionCount = examQuestionBank.length;
  const sat = examSectionCatalog.filter(item => item.framework === "sat");
  const act = examSectionCatalog.filter(item => item.framework === "act");
  const result = useMemo(() => active?.submittedAt ? active.form.questions.map(question => ({ question, response: active.responses[question.id] ?? "", correct: gradeExamResponse(question, active.responses[question.id] ?? "", active.form.displayedOptionIdsByQuestionId?.[question.id]) })) : [], [active]);
  const correctCount = result.filter(item => item.correct).length;

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      try {
        const pending = JSON.parse(localStorage.getItem(currentActiveKey) ?? "null") as SavedPractice | null;
        setActive(pending?.form?.questions?.length === 4 ? pending : null);
        const savedHistory = JSON.parse(localStorage.getItem(currentHistoryKey) ?? "[]") as PracticeHistoryRecord[];
        setHistory(savedHistory);
        setHistoryCount(savedHistory.length);
        const savedWriting = JSON.parse(localStorage.getItem(currentWritingKey) ?? "null") as { response?: string; submitted?: boolean } | null;
        setWriting(savedWriting?.response ?? ""); setWritingSaved(savedWriting?.submitted === true);
      } catch { /* An invalid local practice snapshot can be safely discarded. */ }
    });
    return () => { mounted = false; };
  }, [currentActiveKey, currentHistoryKey, currentWritingKey]);

  useEffect(() => {
    const accessToken = auth.session?.accessToken;
    if (!accessToken || !hostedSupabaseLearnerRecordsRepository) return;
    let current = true;
    void Promise.all(examSectionCatalog.map(async section => {
      const assessmentId = `lycium-${section.framework}-${section.section}-sampler`;
      const attempts = await hostedSupabaseLearnerRecordsRepository!.listStandaloneAssessmentAttempts(assessmentId, 1, "practice", accessToken);
      return attempts.flatMap(attempt => {
        const response = attempt.response as { answers?: Array<{ questionId?: string; questionRevision?: number; response?: string | number; displayedOptionIds?: string[] }>; displayedOptionIdsByQuestionId?: Record<string, string[]>; blueprintId?: string; formRevision?: number; formId?: string; startedAt?: string; submittedAt?: string };
        const questions = (response.answers ?? []).map(answer => getExamQuestionRevision(answer.questionId ?? "", answer.questionRevision ?? 1)).filter((question): question is (typeof examQuestionBank)[number] => Boolean(question));
        const sectionInfo = examSectionCatalog.find(item => item.framework === section.framework && item.section === section.section);
        if (questions.length !== 4) return [];
        return [{
          form: { id: response.formId ?? assessmentId, revision: response.formRevision ?? 1, blueprintId: response.blueprintId ?? (section.framework === "sat" ? "sat-digital-current" : "act-enhanced-current"), framework: section.framework, section: section.section, title: `${section.framework.toUpperCase()} ${sectionInfo?.title ?? section.section} practice`, questions, displayedOptionIdsByQuestionId: response.displayedOptionIdsByQuestionId ?? Object.fromEntries((response.answers ?? []).filter(answer => answer.displayedOptionIds).map(answer => [answer.questionId ?? "", answer.displayedOptionIds!])), repeatedQuestionCount: 0, notice: "Private account attempt restored." },
          responses: Object.fromEntries((response.answers ?? []).map(answer => [answer.questionId ?? "", String(answer.response ?? "")])),
          startedAt: response.startedAt ?? attempt.submitted_at, submittedAt: response.submittedAt ?? attempt.submitted_at,
        } satisfies PracticeHistoryRecord];
      });
    })).then(groups => {
      if (!current) return;
      const merged = new Map<string, PracticeHistoryRecord>();
      const localHistory = JSON.parse(localStorage.getItem(currentHistoryKey) ?? "[]") as PracticeHistoryRecord[];
      [...groups.flat(), ...localHistory].forEach(item => merged.set(`${item.form.id}:${item.submittedAt}`, item));
      const next = [...merged.values()].sort((left, right) => right.submittedAt.localeCompare(left.submittedAt)).slice(0, 100);
      setHistory(next); setHistoryCount(next.length);
    }).catch(() => { if (current) setMessage("Some account-synced practice history could not be loaded. Device history remains available."); });
    return () => { current = false; };
  }, [auth.session?.accessToken, currentHistoryKey]);

  const start = (framework: ExamFramework, section: ExamSectionId) => {
    try {
      const exposureKey = seenKey(userId, framework, section);
      const seen = JSON.parse(localStorage.getItem(exposureKey) ?? "[]") as string[];
      const form = createSectionForm(framework, section, crypto.getRandomValues(new Uint32Array(1))[0]!, seen);
      const next: SavedPractice = { form, responses: {}, startedAt: new Date().toISOString() };
      localStorage.setItem(exposureKey, JSON.stringify([...new Set([...seen, ...form.questions.map(question => question.id)])]));
      localStorage.setItem(currentActiveKey, JSON.stringify(next));
      setActive(next); setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "This section sampler is not available yet."); }
  };

  const answer = (questionId: string, value: string) => setActive(current => {
    if (!current || current.submittedAt) return current;
    const next = { ...current, responses: { ...current.responses, [questionId]: value } };
    localStorage.setItem(currentActiveKey, JSON.stringify(next));
    return next;
  });

  const submit = async () => {
    if (!active || active.submittedAt) return;
    setSaving(true);
    const submittedAt = new Date().toISOString();
    const completed = { ...active, submittedAt };
    const answers = completed.form.questions.map(question => ({ questionId: question.id, questionRevision: question.revision, response: completed.responses[question.id] ?? "", displayedOptionIds: completed.form.displayedOptionIdsByQuestionId?.[question.id], correct: gradeExamResponse(question, completed.responses[question.id] ?? "", completed.form.displayedOptionIdsByQuestionId?.[question.id]) }));
    const score = answers.filter(item => item.correct).length;
    const record = { framework: completed.form.framework, section: completed.form.section, blueprintId: completed.form.blueprintId, formRevision: completed.form.revision, formId: completed.form.id, score, maxScore: answers.length, scorePercent: score / answers.length * 100, startedAt: completed.startedAt, submittedAt, answers };
    try {
      const previous = JSON.parse(localStorage.getItem(currentHistoryKey) ?? "[]") as PracticeHistoryRecord[];
      const savedHistory = [{ form: completed.form, responses: completed.responses, startedAt: completed.startedAt, submittedAt }, ...previous].slice(0, 100);
      localStorage.setItem(currentHistoryKey, JSON.stringify(savedHistory));
      localStorage.setItem(currentActiveKey, JSON.stringify(completed));
      setHistory(savedHistory);
      setHistoryCount(savedHistory.length);
    } catch { setMessage("Your result is visible here, but this device could not save local history."); }
    setActive(completed);
    if (auth.session && hostedSupabaseLearnerRecordsRepository) {
      try {
        const assessmentId = `lycium-${completed.form.framework}-${completed.form.section}-sampler`;
        const previous = await hostedSupabaseLearnerRecordsRepository.listStandaloneAssessmentAttempts(assessmentId, 1, "practice", auth.session.accessToken);
        const attemptNumber = Math.max(0, ...previous.map(item => item.attempt_number)) + 1;
        await hostedSupabaseLearnerRecordsRepository.saveStandaloneAssessmentAttempt({ id: crypto.randomUUID(), assessment_id: assessmentId, assessment_revision: 1, activity_id: "practice", attempt_number: attemptNumber, score, max_score: answers.length, score_percent: score / answers.length * 100, response: record, submitted_at: submittedAt }, auth.session.accessToken);
        setMessage("Practice result saved to your account and this device. This is raw practice accuracy, not an official exam score.");
      } catch { setMessage("Practice result saved on this device. Account sync is unavailable; this is raw practice accuracy, not an official exam score."); }
    } else setMessage("Practice result saved on this device. Sign in to keep account history across devices. This is raw practice accuracy, not an official exam score.");
    setSaving(false);
  };

  const close = () => { localStorage.removeItem(currentActiveKey); setActive(null); setMessage(""); };

  return <section className="exam-prep-library" aria-labelledby="exam-prep-title">
    <header className="exam-prep-heading"><div><p className="exam-prep-eyebrow">Public assessment library</p><h2 id="exam-prep-title">SAT and ACT preparation</h2><p>Original Lycium practice questions with skill tags, worked explanations, and device or account history.</p></div><span className="exam-prep-count">{questionCount} original questions</span></header>
      {!active && !writingMode ? <>
      <div className="exam-prep-products">
        <article className="exam-prep-product"><div><span className="exam-prep-mark">SAT</span><h3>Digital SAT</h3><p>Reading and Writing plus Math, aligned to current section domains. Untimed four-question samplers are available now.</p></div><div className="exam-prep-sections">{sat.map(item => <button key={item.section} type="button" onClick={() => start(item.framework, item.section)}><span><strong>{item.title}</strong><small>{item.subtitle} · {sectionQuestions(item.framework, item.section).length} in bank</small></span><ArrowRight size={17}/></button>)}</div></article>
        <article className="exam-prep-product"><div><span className="exam-prep-mark act-mark">ACT</span><h3>Enhanced ACT</h3><p>English, Mathematics, Reading, optional Science, and optional Writing practice from original questions and shared stimuli.</p></div><div className="exam-prep-sections">{act.map(item => <button key={item.section} type="button" onClick={() => start(item.framework, item.section)}><span><strong>{item.title}</strong><small>{item.subtitle} · {sectionQuestions(item.framework, item.section).length} in bank</small></span><ArrowRight size={17}/></button>)}<button type="button" onClick={() => setWritingMode(true)}><span><strong>Writing (optional)</strong><small>Original essay prompt · rubric self-review · unscored</small></span><ArrowRight size={17}/></button></div></article>
      </div>
      {history.length > 0 && <section className="exam-prep-history" aria-labelledby="exam-prep-history-title"><h3 id="exam-prep-history-title">Recent practice</h3>{history.slice(0, 5).map((item, index) => { const correct = item.form.questions.filter(question => gradeExamResponse(question, item.responses[question.id] ?? "", item.form.displayedOptionIdsByQuestionId?.[question.id])).length; return <button type="button" key={`${item.form.id}:${item.submittedAt}:${index}`} onClick={() => setActive(item)}><span><strong>{item.form.title}</strong><small>{new Date(item.submittedAt).toLocaleString()}</small></span><b>{correct}/{item.form.questions.length}</b><ArrowRight size={16}/></button>; })}</section>}
      <p className="exam-prep-limit"><BookOpenCheck size={16}/> This is an early content release: {questionCount} fixed questions across six section samplers. It does not yet contain enough inventory for full-length exams, official score estimates, or Lycium adaptive routing. Some language items still need editorial review. {historyCount ? `${historyCount} result${historyCount === 1 ? "" : "s"} saved on this device.` : "Results remain private."}</p>
    </> : writingMode ? <div className="exam-prep-session">
      <div className="exam-prep-session-toolbar"><button type="button" onClick={() => { setWritingMode(false); setWritingSaved(false); }}><ArrowLeft size={16}/> Assessment Library</button><span>ACT Writing · Optional · Untimed</span></div>
      <h3>Essay practice</h3><p className="exam-prep-session-description">Draft your response, then use the rubric to review it. Lycium does not assign an automated essay score.</p>
      <article className="exam-prep-question"><strong>Prompt</strong><p className="exam-prep-prompt">{writingPrompt}</p><label className="exam-prep-numeric"><span>Your essay</span><textarea rows={14} disabled={writingSaved} value={writing} onChange={event => setWriting(event.target.value)} placeholder="Develop your position with reasons and examples…"/></label>{!writingSaved ? <button className="exam-prep-submit" type="button" disabled={!writing.trim()} onClick={() => { localStorage.setItem(currentWritingKey, JSON.stringify({ response: writing, submitted: true, submittedAt: new Date().toISOString() })); setWritingSaved(true); }}>Save essay and review rubric</button> : <div className="exam-prep-explanation"><strong>Self-review rubric</strong><ul>{writingRubric.map(item => <li key={item}>{item}</li>)}</ul><p>This rubric is for practice reflection; it is not an ACT score or a validated prediction.</p></div>}</article>
    </div> : active ? <div className="exam-prep-session">
      <div className="exam-prep-session-toolbar"><button type="button" onClick={close}><ArrowLeft size={16}/> Assessment Library</button><span>{active.form.title} · Untimed sampler</span></div>
      <h3>{active.form.title}</h3><p className="exam-prep-session-description">Four original questions · Save and return on this device · No official score conversion</p>
      {active.form.questions.map((question, index) => {
        const stimulus = getStimulus(question);
        return <article className="exam-prep-question" key={question.id} data-question-id={question.id}>
          <div className="exam-prep-question-heading"><span>Question {index + 1} of {active.form.questions.length}</span><span>{question.domain} · {question.skill}</span></div>
          {stimulus && <aside className="exam-prep-stimulus"><strong>{stimulus.title}</strong><p>{stimulus.body}</p>{stimulus.rows && <table><tbody>{stimulus.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => rowIndex === 0 ? <th key={cellIndex}>{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table>}</aside>}
          <p className="exam-prep-prompt">{question.prompt}</p>
          {question.type === "single-choice" ? <fieldset disabled={Boolean(active.submittedAt)}><legend>Choose one answer</legend>{(active.form.displayedOptionIdsByQuestionId?.[question.id] ?? question.optionIds!).map((optionId, optionIndex) => { const sourceIndex = question.optionIds!.indexOf(optionId); const option = question.options![sourceIndex]!; return <label key={optionId} className={active.submittedAt && getCorrectExamOptionId(question) === optionId ? "is-correct-answer" : ""}><input type="radio" name={question.id} value={optionId} checked={active.responses[question.id] === optionId || (!active.form.displayedOptionIdsByQuestionId?.[question.id] && active.responses[question.id] === String(sourceIndex))} onChange={event => answer(question.id, event.target.value)}/><span>{String.fromCharCode(65 + optionIndex)}. {option}</span></label>; })}</fieldset> : <label className="exam-prep-numeric"><span>Your answer</span><input type="number" step="any" inputMode="decimal" disabled={Boolean(active.submittedAt)} value={active.responses[question.id] ?? ""} onChange={event => answer(question.id, event.target.value)}/></label>}
          {active.submittedAt && <div className={result[index]?.correct ? "exam-prep-explanation correct" : "exam-prep-explanation incorrect"}><strong>{result[index]?.correct ? "Correct" : "Review this answer"}</strong>{!result[index]?.correct && <p>Correct answer: {question.type === "single-choice" ? question.options![question.optionIds!.indexOf(getCorrectExamOptionId(question)!)] : question.answer}</p>}<p>{question.explanation}</p></div>}
        </article>;
      })}
      {!active.submittedAt ? <button className="exam-prep-submit" type="button" disabled={saving} onClick={() => void submit()}>{saving ? "Saving result…" : "Submit sampler"}</button> : <div className="exam-prep-summary"><h4>Practice result: {correctCount} of {result.length}</h4><p>Raw accuracy: {Math.round(correctCount / result.length * 100)}%. This is not an official or calibrated exam score.</p><p role="status">{active.form.notice}</p><div><button type="button" onClick={() => start(active.form.framework, active.form.section)}><RotateCcw size={16}/> Try this section again</button><button type="button" onClick={close}>Back to library <ArrowRight size={16}/></button></div></div>}
      {!active.submittedAt && <p className="exam-prep-fresh-notice">{active.form.notice}</p>}
      <p className="exam-prep-feedback" role="status">{message}</p>
    </div> : null}
  </section>;
}
