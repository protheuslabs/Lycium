"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpenCheck, RotateCcw } from "lucide-react";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { hostedSupabaseLearnerRecordsRepository } from "../../runtime/supabaseLearnerRecordsRepository";
import { createSectionForm, getStimulus, gradeExamResponse, getCorrectExamOptionId } from "./examPrepEngine";
import { examSectionCatalog, type ExamFramework, type ExamPrepManifest, type ExamSectionId } from "./examPrepCatalog";
import { loadExamPrepManifest, loadExamSection } from "./assessmentBankRepository";
import FullLengthExamPlayer from "./FullLengthExamPlayer";
import { createFullLengthExamForm, examModulePlans, startFullLengthExam, type FullLengthExamRun } from "./fullLengthExam";
import type { ExamQuestion, ExamStimulus } from "./examPrepBank";
import { createProceduralPractice, proceduralFamilies } from "./proceduralPractice";

type FormState = ReturnType<typeof createSectionForm>;
type SavedPractice = { form: FormState; responses: Record<string, string>; startedAt: string; submittedAt?: string };
type PracticeHistoryAnswer = { questionId: string; questionRevision: number; response: string; displayedOptionIds?: string[]; domain?: string; skill?: string; correct?: boolean };
type PracticeHistoryRecord = Pick<SavedPractice, "form" | "responses" | "startedAt" | "submittedAt"> & { submittedAt: string; score?: number; maxScore?: number; historyAnswers?: PracticeHistoryAnswer[] };
const userScopedKey = (userId: string | undefined, key: string) => `${key}:${userId ?? "anonymous"}`;
const seenKey = (userId: string | undefined, framework: ExamFramework, section: ExamSectionId) => userScopedKey(userId, `lycium-exam-prep-seen:${framework}:${section}`);
const writingPrompt = "Some communities are considering using vacant public spaces for shared gardens. Write an essay in which you explain your position on whether a community garden is a worthwhile use of public space. Support your position with reasons and examples, and address a different perspective.";
const writingRubric = ["Ideas and analysis: states a clear position and develops relevant reasons", "Development and support: uses specific examples and explains how they support the position", "Organization: presents a purposeful progression of ideas and clear relationships", "Language use: uses precise wording and follows standard written English conventions"];

export default function ExamPrepLibrary() {
  const auth = useSupabaseCourseAuth();
  const [active, setActive] = useState<SavedPractice | null>(null);
  const [activeExam, setActiveExam] = useState<FullLengthExamRun | null>(null);
  const [showFullExam, setShowFullExam] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);
  const [history, setHistory] = useState<PracticeHistoryRecord[]>([]);
  const [bankManifest, setBankManifest] = useState<ExamPrepManifest | null>(null);
  const [loadingSection, setLoadingSection] = useState(false);
  const [writingMode, setWritingMode] = useState(false);
  const [writing, setWriting] = useState("");
  const [writingSaved, setWritingSaved] = useState(false);
  const userId = auth.session?.userId;
  const currentActiveKey = userScopedKey(userId, "lycium-exam-prep-active-v1");
  const currentHistoryKey = userScopedKey(userId, "lycium-exam-prep-history-v1");
  const currentWritingKey = userScopedKey(userId, "lycium-exam-prep-act-writing-v1");
  const currentFullExamKey = userScopedKey(userId, "lycium-full-length-exam-active-v1");
  const currentFullExamHistoryKey = userScopedKey(userId, "lycium-full-length-exam-history-v1");
  const questionCount = bankManifest?.publishedFixedQuestions ?? null;
  const fullLengthForms = bankManifest?.availableFullLengthForms ?? { sat: 0, actCore: 0 };
  const reviewedFullLengthForms = bankManifest?.reviewedFullLengthForms ?? { sat: 0, actCore: 0 };
  const reviewedQuestionCount = bankManifest?.editorialApprovedQuestions ?? 0;
  const independentlyCheckedQuestionCount = bankManifest?.independentlyCheckedQuestions ?? 0;
  const aiEditorialReviewedQuestionCount = bankManifest?.aiEditorialReviewedQuestions ?? 0;
  const unverifiedQuestionCount = bankManifest?.legacyUnverifiedQuestions ?? 0;
  const reviewPendingCount = bankManifest?.awaitingEditorialReview ?? 0;
  const sat = examSectionCatalog.filter(item => item.framework === "sat");
  const act = examSectionCatalog.filter(item => item.framework === "act");
  const inventoryCountFor = (framework: ExamFramework, section: ExamSectionId) => bankManifest?.sections.find(item => item.framework.toLowerCase() === framework && item.section === section)?.published ?? "loading";
  const result = useMemo(() => active?.submittedAt ? active.form.questions.map(question => ({ question, response: active.responses[question.id] ?? "", correct: gradeExamResponse(question, active.responses[question.id] ?? "", active.form.displayedOptionIdsByQuestionId?.[question.id]) })) : [], [active]);
  const correctCount = result.filter(item => item.correct).length;
  const skillProgress = useMemo(() => {
    const progress = new Map<string, { framework: ExamFramework; section: ExamSectionId; skill: string; correct: number; attempted: number }>();
    for (const attempt of history) {
      const answers = attempt.form.questions.length
        ? attempt.form.questions.map(question => ({ skill: question.skill, correct: gradeExamResponse(question, attempt.responses[question.id] ?? "", attempt.form.displayedOptionIdsByQuestionId?.[question.id]) }))
        : (attempt.historyAnswers ?? []).filter(answer => answer.skill).map(answer => ({ skill: answer.skill!, correct: answer.correct === true }));
      for (const answer of answers) {
        if (!answer.skill) continue;
        const key = `${attempt.form.framework}:${attempt.form.section}:${answer.skill}`;
        const item = progress.get(key) ?? { framework: attempt.form.framework, section: attempt.form.section, skill: answer.skill, correct: 0, attempted: 0 };
        item.attempted += 1;
        if (answer.correct) item.correct += 1;
        progress.set(key, item);
      }
    }
    return [...progress.values()].sort((left, right) => left.correct / left.attempted - right.correct / right.attempted || right.attempted - left.attempted || left.skill.localeCompare(right.skill));
  }, [history]);

  useEffect(() => {
    let mounted = true;
    void loadExamPrepManifest().then(manifest => { if (mounted) setBankManifest(manifest); })
      .catch(() => { if (mounted) setMessage("The question inventory is temporarily unavailable. You can still review saved practice history."); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      try {
        const pending = JSON.parse(localStorage.getItem(currentActiveKey) ?? "null") as SavedPractice | null;
        setActive((pending?.form?.questions?.length ?? 0) > 0 ? pending : null);
        const savedHistory = JSON.parse(localStorage.getItem(currentHistoryKey) ?? "[]") as PracticeHistoryRecord[];
        setHistory(savedHistory);
        setHistoryCount(savedHistory.length);
        const savedWriting = JSON.parse(localStorage.getItem(currentWritingKey) ?? "null") as { response?: string; submitted?: boolean } | null;
        setWriting(savedWriting?.response ?? ""); setWritingSaved(savedWriting?.submitted === true);
        const savedExam = JSON.parse(localStorage.getItem(currentFullExamKey) ?? "null") as FullLengthExamRun | null;
        if (savedExam?.form?.modules?.length) { setActiveExam(savedExam); setShowFullExam(true); }
      } catch { /* An invalid local practice snapshot can be safely discarded. */ }
    });
    return () => { mounted = false; };
  }, [currentActiveKey, currentHistoryKey, currentWritingKey, currentFullExamKey]);

  useEffect(() => {
    const accessToken = auth.session?.accessToken;
    if (!accessToken || !hostedSupabaseLearnerRecordsRepository) return;
    let current = true;
    void Promise.all(examSectionCatalog.map(async section => {
      const assessmentId = `lycium-${section.framework}-${section.section}-sampler`;
      const attempts = await hostedSupabaseLearnerRecordsRepository!.listStandaloneAssessmentAttempts(assessmentId, 1, "practice", accessToken);
      const needsLegacyMetadata = attempts.some(attempt => {
        const answers = (attempt.response as { answers?: Array<{ questionId?: string; skill?: string; correct?: boolean }> }).answers ?? [];
        return answers.some(answer => answer.questionId && (!answer.skill || typeof answer.correct !== "boolean"));
      });
      const sectionBank = needsLegacyMetadata ? await loadExamSection(section.framework, section.section) : null;
      return attempts.flatMap(attempt => {
        const response = attempt.response as { answers?: Array<{ questionId?: string; questionRevision?: number; response?: string | number; displayedOptionIds?: string[]; domain?: string; skill?: string; correct?: boolean }>; blueprintId?: string; formRevision?: number; formId?: string; formTitle?: string; startedAt?: string; submittedAt?: string };
        const sectionInfo = examSectionCatalog.find(item => item.framework === section.framework && item.section === section.section);
        const historyAnswers = (response.answers ?? []).filter(answer => answer.questionId).map(answer => {
          const questionRevision = answer.questionRevision ?? 1;
          const question = sectionBank?.questions.find(item => item.id === answer.questionId && item.revision === questionRevision);
          const learnerResponse = String(answer.response ?? "");
          const displayedOptionIds = answer.displayedOptionIds;
          return {
            questionId: answer.questionId!, questionRevision, response: learnerResponse, displayedOptionIds,
            domain: answer.domain ?? question?.domain, skill: answer.skill ?? question?.skill,
            correct: typeof answer.correct === "boolean" ? answer.correct : question ? gradeExamResponse(question, learnerResponse, displayedOptionIds) : undefined,
          };
        });
        if (historyAnswers.length < 1 || historyAnswers.length > 4) return [];
        return [{
          form: { id: response.formId ?? assessmentId, revision: response.formRevision ?? 1, blueprintId: response.blueprintId ?? (section.framework === "sat" ? "sat-digital-current" : "act-enhanced-current"), framework: section.framework, section: section.section, title: response.formTitle ?? `${section.framework.toUpperCase()} ${sectionInfo?.title ?? section.section} practice`, questions: [], stimuli: [], displayedOptionIdsByQuestionId: Object.fromEntries(historyAnswers.filter(answer => answer.displayedOptionIds).map(answer => [answer.questionId, answer.displayedOptionIds!])), repeatedQuestionCount: 0, notice: "Private account attempt restored." } as FormState,
          responses: Object.fromEntries(historyAnswers.map(answer => [answer.questionId, answer.response])), historyAnswers, score: attempt.score, maxScore: attempt.max_score,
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

  const startGenerated = (familyId: string) => {
    try {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
      const form = createProceduralPractice(familyId, seed);
      const next: SavedPractice = { form, responses: {}, startedAt: new Date().toISOString() };
      localStorage.setItem(currentActiveKey, JSON.stringify(next));
      setActive(next); setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Generated practice could not be started."); }
  };

  const generatedFamilyFor = (framework: ExamFramework, section: ExamSectionId, skill: string) =>
    proceduralFamilies.find(({ definition }) => definition.assessment?.framework.toLowerCase() === framework &&
      definition.assessment.section === section && definition.assessment.skillId === skill)?.definition.id;

  const start = async (framework: ExamFramework, section: ExamSectionId, targetedSkillId?: string) => {
    const family = targetedSkillId && generatedFamilyFor(framework, section, targetedSkillId);
    if (family) { startGenerated(family); return; }
    setLoadingSection(true);
    try {
      const exposureKey = seenKey(userId, framework, section);
      const seen = JSON.parse(localStorage.getItem(exposureKey) ?? "[]") as string[];
      const bank = await loadExamSection(framework, section);
      const form = createSectionForm(framework, section, crypto.getRandomValues(new Uint32Array(1))[0]!, seen, bank.questions, bank.stimuli, 4, undefined, targetedSkillId);
      const next: SavedPractice = { form, responses: {}, startedAt: new Date().toISOString() };
      localStorage.setItem(exposureKey, JSON.stringify([...new Set([...seen, ...form.questions.map(question => question.id)])]));
      localStorage.setItem(currentActiveKey, JSON.stringify(next));
      setActive(next); setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "This section sampler is not available yet."); }
    finally { setLoadingSection(false); }
  };

  const startFullExam = async (framework: ExamFramework) => {
    setLoadingSection(true);
    try {
      const modules = examModulePlans(framework);
      const sections = [...new Set(modules.map(module => module.section))];
      const loaded = await Promise.all(sections.map(section => loadExamSection(framework, section)));
      const banks: Partial<Record<ExamSectionId, { questions: ExamQuestion[]; stimuli: ExamStimulus[] }>> = {};
      sections.forEach((section, index) => { banks[section] = loaded[index]!; });
      const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
      const form = createFullLengthExamForm(framework, seed, banks);
      const attempt = startFullLengthExam(form);
      localStorage.setItem(currentFullExamKey, JSON.stringify(attempt));
      localStorage.setItem(currentFullExamHistoryKey, JSON.stringify([attempt, ...JSON.parse(localStorage.getItem(currentFullExamHistoryKey) ?? "[]")].slice(0, 10)));
      setActiveExam(attempt); setShowFullExam(true); setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "This full-length practice test is not available yet."); }
    finally { setLoadingSection(false); }
  };

  const persistFullExamRun = (next: FullLengthExamRun) => {
    const wasComplete = activeExam?.stage === "complete";
    setActiveExam(next);
    try {
      localStorage.setItem(currentFullExamKey, JSON.stringify(next));
      const previous = JSON.parse(localStorage.getItem(currentFullExamHistoryKey) ?? "[]") as FullLengthExamRun[];
      localStorage.setItem(currentFullExamHistoryKey, JSON.stringify([next, ...previous.filter(item => item.form.id !== next.form.id)].slice(0, 10)));
    } catch { setMessage("Your exam continues in this tab, but this device cannot persist the latest response state."); }
    if (next.stage === "complete" && !wasComplete && auth.session && hostedSupabaseLearnerRecordsRepository) {
      const answers = next.form.modules.flatMap(module => module.questions.map(question => ({
        questionId: question.id,
        questionRevision: question.revision,
        response: next.responses[question.id] ?? "",
        displayedOptionIds: module.displayedOptionIdsByQuestionId[question.id],
        domain: question.domain,
        skill: question.skill,
        correct: gradeExamResponse(question, next.responses[question.id] ?? "", module.displayedOptionIdsByQuestionId[question.id]),
      })));
      const score = answers.filter(answer => answer.correct).length;
      const record = { blueprintId: next.form.blueprintId, formId: next.form.id, formTitle: next.form.title, responses: next.responses, reviewFlags: next.reviewFlags, score, maxScore: answers.length, scorePercent: answers.length ? score / answers.length * 100 : 0, answers, startedAt: next.startedAt, submittedAt: next.submittedAt };
      const assessmentId = `lycium-${next.form.framework}-full-length-v1`;
      void hostedSupabaseLearnerRecordsRepository.listStandaloneAssessmentAttempts(assessmentId, 1, "practice", auth.session.accessToken)
        .then(previous => hostedSupabaseLearnerRecordsRepository!.saveStandaloneAssessmentAttempt({
          id: crypto.randomUUID(), assessment_id: assessmentId, assessment_revision: 1, activity_id: "practice",
          attempt_number: Math.max(0, ...previous.map(item => item.attempt_number)) + 1,
          score, max_score: answers.length, score_percent: answers.length ? score / answers.length * 100 : 0,
          response: record, submitted_at: next.submittedAt ?? new Date().toISOString(),
        }, auth.session!.accessToken))
        .catch(() => setMessage("The result is saved on this device. Account sync is unavailable."));
    }
  };

  const openHistory = async (item: PracticeHistoryRecord) => {
    if (item.form.questions.length) { setActive(item); return; }
    if (!item.historyAnswers) return;
    setLoadingSection(true);
    try {
      const bank = await loadExamSection(item.form.framework, item.form.section, fetch, true);
      const questions = item.historyAnswers.map(answer => bank.questions.find(question => question.id === answer.questionId && question.revision === answer.questionRevision)).filter((question): question is (typeof bank.questions)[number] => Boolean(question));
      if (questions.length !== item.historyAnswers.length) throw new Error("Some historical question revisions are unavailable; the saved raw result is still available in your account history.");
      setActive({ ...item, form: { ...item.form, questions, stimuli: bank.stimuli } });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Saved practice history could not be restored."); }
    finally { setLoadingSection(false); }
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
    const answers = completed.form.questions.map(question => ({ questionId: question.id, questionRevision: question.revision, response: completed.responses[question.id] ?? "", displayedOptionIds: completed.form.displayedOptionIdsByQuestionId?.[question.id], domain: question.domain, skill: question.skill, correct: gradeExamResponse(question, completed.responses[question.id] ?? "", completed.form.displayedOptionIdsByQuestionId?.[question.id]) }));
    const score = answers.filter(item => item.correct).length;
    const record = { framework: completed.form.framework, section: completed.form.section, blueprintId: completed.form.blueprintId, formRevision: completed.form.revision, formId: completed.form.id, formTitle: completed.form.title, score, maxScore: answers.length, scorePercent: score / answers.length * 100, startedAt: completed.startedAt, submittedAt, answers };
    try {
      const previous = JSON.parse(localStorage.getItem(currentHistoryKey) ?? "[]") as PracticeHistoryRecord[];
      const savedHistory = [{ form: completed.form, responses: completed.responses, startedAt: completed.startedAt, submittedAt, score, maxScore: answers.length }, ...previous].slice(0, 100);
      localStorage.setItem(currentHistoryKey, JSON.stringify(savedHistory));
      localStorage.setItem(currentActiveKey, JSON.stringify(completed));
      setHistory(savedHistory);
      setHistoryCount(savedHistory.length);
    } catch { setMessage("Your result is visible here, but this device could not save local history."); }
    setActive(completed);
    if (!("proceduralFamilyId" in completed.form) && auth.session && hostedSupabaseLearnerRecordsRepository) {
      try {
        const assessmentId = `lycium-${completed.form.framework}-${completed.form.section}-sampler`;
        const previous = await hostedSupabaseLearnerRecordsRepository.listStandaloneAssessmentAttempts(assessmentId, 1, "practice", auth.session.accessToken);
        const attemptNumber = Math.max(0, ...previous.map(item => item.attempt_number)) + 1;
        await hostedSupabaseLearnerRecordsRepository.saveStandaloneAssessmentAttempt({ id: crypto.randomUUID(), assessment_id: assessmentId, assessment_revision: 1, activity_id: "practice", attempt_number: attemptNumber, score, max_score: answers.length, score_percent: score / answers.length * 100, response: record, submitted_at: submittedAt }, auth.session.accessToken);
        setMessage("Practice result saved to your account and this device. This is raw practice accuracy, not an official exam score.");
      } catch { setMessage("Practice result saved on this device. Account sync is unavailable; this is raw practice accuracy, not an official exam score."); }
    } else if ("proceduralFamilyId" in completed.form) {
      setMessage("Generated practice and its exact question instances are saved on this device. Account sync is not available for generated practice yet.");
    } else setMessage("Practice result saved on this device. Sign in to keep account history across devices. This is raw practice accuracy, not an official exam score.");
    setSaving(false);
  };

  const close = () => { localStorage.removeItem(currentActiveKey); setActive(null); setMessage(""); };

  if (activeExam && showFullExam) return <FullLengthExamPlayer run={activeExam} onRunChange={persistFullExamRun} onBack={() => setShowFullExam(false)} onPracticeSkill={(section, skill) => { setShowFullExam(false); void start(activeExam.form.framework, section, skill); }}/>;

  return <section className="exam-prep-library" aria-labelledby="exam-prep-title">
    <header className="exam-prep-heading"><div><p className="exam-prep-eyebrow">Public assessment library</p><h2 id="exam-prep-title">SAT and ACT preparation</h2><p>Original Lycium practice questions with skill tags, worked explanations, and device or account history.</p></div><span className="exam-prep-count">{questionCount === null ? "Loading inventory…" : `${questionCount} original questions`}</span></header>
      {bankManifest && (unverifiedQuestionCount > 0 || independentlyCheckedQuestionCount > 0 || reviewPendingCount > 0) && <aside className="exam-prep-review-notice" role="note"><strong>Early-release question bank</strong><span>{unverifiedQuestionCount} published questions have not had independent review; {independentlyCheckedQuestionCount} have independent agent checks, including {aiEditorialReviewedQuestionCount} AI editorial reviews, and do not have human editorial approval; {reviewPendingCount} more await review. Use results as practice feedback, not as validated score evidence.</span></aside>}
      {!active && !writingMode && activeExam && <div className="full-exam-resume"><span><strong>{activeExam.stage === "complete" ? "Completed full-length practice" : "Full-length practice in progress"}</strong><small>{activeExam.form.title} · {activeExam.form.questionCount} questions</small></span><button type="button" onClick={() => setShowFullExam(true)}>{activeExam.stage === "complete" ? "Review results" : "Resume exam"} <ArrowRight size={16}/></button></div>}
      {!active && !writingMode && <section className="full-exam-launchers" aria-label="Full-length practice tests">
        <article><div><span className="exam-prep-mark">SAT</span><h3>Digital SAT · Full Length</h3><p>98 questions · 134 minutes · two Reading and Writing modules, then two Math modules.</p><small>{fullLengthForms.sat} complete form{fullLengthForms.sat === 1 ? "" : "s"} available · {reviewedFullLengthForms.sat} reviewed · {reviewedQuestionCount} editorial-approved questions in the public bank.</small></div><button type="button" disabled={loadingSection || fullLengthForms.sat < 1} onClick={() => void startFullExam("sat")}>{loadingSection ? "Preparing exam…" : "Start full SAT preview"} <ArrowRight size={16}/></button></article>
        <article><div><span className="exam-prep-mark act-mark">ACT</span><h3>Enhanced ACT · Core</h3><p>131 questions · 125 minutes · English, Mathematics, and Reading. Optional Science and Writing are not included.</p><small>{fullLengthForms.actCore} complete form{fullLengthForms.actCore === 1 ? "" : "s"} available · {reviewedFullLengthForms.actCore} reviewed · {reviewedQuestionCount} editorial-approved questions in the public bank.</small></div><button type="button" disabled={loadingSection || fullLengthForms.actCore < 1} onClick={() => void startFullExam("act")}>{loadingSection ? "Preparing exam…" : "Start full ACT preview"} <ArrowRight size={16}/></button></article>
      </section>}
      {!active && !writingMode ? <>
      <div className="exam-prep-products">
        <article className="exam-prep-product"><div><span className="exam-prep-mark">SAT</span><h3>Digital SAT</h3><p>Reading and Writing plus Math, aligned to current section domains. Untimed four-question samplers are available now.</p></div><div className="exam-prep-sections">{sat.map(item => <button key={item.section} type="button" disabled={loadingSection || !bankManifest} onClick={() => void start(item.framework, item.section)}><span><strong>{item.title}</strong><small>{item.subtitle} · {inventoryCountFor(item.framework, item.section)} in bank</small></span><ArrowRight size={17}/></button>)}</div></article>
        <article className="exam-prep-product"><div><span className="exam-prep-mark act-mark">ACT</span><h3>Enhanced ACT</h3><p>English, Mathematics, Reading, optional Science, and optional Writing practice from original questions and shared stimuli.</p></div><div className="exam-prep-sections">{act.map(item => <button key={item.section} type="button" disabled={loadingSection || !bankManifest} onClick={() => void start(item.framework, item.section)}><span><strong>{item.title}</strong><small>{item.subtitle} · {inventoryCountFor(item.framework, item.section)} in bank</small></span><ArrowRight size={17}/></button>)}<button type="button" onClick={() => setWritingMode(true)}><span><strong>Writing (optional)</strong><small>Original essay prompt · rubric self-review · unscored</small></span><ArrowRight size={17}/></button></div></article>
      </div>
      <section className="exam-prep-history" aria-labelledby="generated-practice-title">
        <h3 id="generated-practice-title">Generated mathematics practice</h3>
        <p className="exam-prep-feedback">Choose a skill to generate four fresh numeric questions. Results and drafts are saved on this device.</p>
        {proceduralFamilies.map(({ definition }) => <button type="button" key={definition.id} onClick={() => startGenerated(definition.id)}>
          <span><strong>{definition.title}</strong><small>{definition.assessment?.framework} · {definition.topic}</small></span><ArrowRight size={16}/>
        </button>)}
      </section>
      {message && <p className="exam-prep-feedback" role="status">{message}</p>}
      {history.length > 0 && <section className="exam-prep-history" aria-labelledby="exam-prep-history-title"><h3 id="exam-prep-history-title">Recent practice</h3>{history.slice(0, 5).map((item, index) => { const correct = item.score ?? item.form.questions.filter(question => gradeExamResponse(question, item.responses[question.id] ?? "", item.form.displayedOptionIdsByQuestionId?.[question.id])).length; const maximum = item.maxScore ?? item.form.questions.length; return <button type="button" key={`${item.form.id}:${item.submittedAt}:${index}`} disabled={loadingSection} onClick={() => void openHistory(item)}><span><strong>{item.form.title}</strong><small>{new Date(item.submittedAt).toLocaleString()}</small></span><b>{correct}/{maximum}</b><ArrowRight size={16}/></button>; })}</section>}
      {skillProgress.length > 0 && <section className="exam-prep-history" aria-labelledby="exam-prep-skill-review-title"><h3 id="exam-prep-skill-review-title">Skill review</h3><p className="exam-prep-feedback">Accuracy from your saved sampler answers. Small samples are descriptive, not an ability estimate.</p>{skillProgress.slice(0, 8).map(item => { const sectionTitle = examSectionCatalog.find(section => section.framework === item.framework && section.section === item.section)?.title ?? item.section; return <div className="exam-prep-skill-row" key={`${item.framework}:${item.section}:${item.skill}`}><span><strong>{item.skill}</strong><small>{item.framework.toUpperCase()} {sectionTitle} · {item.correct}/{item.attempted} correct</small></span><button type="button" disabled={loadingSection} onClick={() => { const family = generatedFamilyFor(item.framework, item.section, item.skill); if (family) startGenerated(family); else void start(item.framework, item.section, item.skill); }}>Practice skill</button></div>; })}</section>}
      <p className="exam-prep-limit"><BookOpenCheck size={16}/> Full-length nonadaptive SAT and ACT core previews are available. The 500/750 fixed-question inventory goals are later expansion targets. Lycium reports raw practice results, not official score estimates. {historyCount ? `${historyCount} sampler result${historyCount === 1 ? "" : "s"} saved on this device.` : "Results remain private."}</p>
    </> : writingMode ? <div className="exam-prep-session">
      <div className="exam-prep-session-toolbar"><button type="button" onClick={() => { setWritingMode(false); setWritingSaved(false); }}><ArrowLeft size={16}/> Assessment Library</button><span>ACT Writing · Optional · Untimed</span></div>
      <h3>Essay practice</h3><p className="exam-prep-session-description">Draft your response, then use the rubric to review it. Lycium does not assign an automated essay score.</p>
      <article className="exam-prep-question"><strong>Prompt</strong><p className="exam-prep-prompt">{writingPrompt}</p><label className="exam-prep-numeric"><span>Your essay</span><textarea rows={14} disabled={writingSaved} value={writing} onChange={event => setWriting(event.target.value)} placeholder="Develop your position with reasons and examples…"/></label>{!writingSaved ? <button className="exam-prep-submit" type="button" disabled={!writing.trim()} onClick={() => { localStorage.setItem(currentWritingKey, JSON.stringify({ response: writing, submitted: true, submittedAt: new Date().toISOString() })); setWritingSaved(true); }}>Save essay and review rubric</button> : <div className="exam-prep-explanation"><strong>Self-review rubric</strong><ul>{writingRubric.map(item => <li key={item}>{item}</li>)}</ul><p>This rubric is for practice reflection; it is not an ACT score or a validated prediction.</p></div>}</article>
    </div> : active ? <div className="exam-prep-session">
      <div className="exam-prep-session-toolbar"><button type="button" onClick={close}><ArrowLeft size={16}/> Assessment Library</button><span>{active.form.title} · Untimed sampler</span></div>
      <h3>{active.form.title}</h3><p className="exam-prep-session-description">{active.form.questions.length} original question{active.form.questions.length === 1 ? "" : "s"} · Save and return on this device · No official score conversion</p>
      {active.form.questions.map((question, index) => {
        const stimulus = getStimulus(question, active.form.stimuli);
        return <article className="exam-prep-question" key={question.id} data-question-id={question.id}>
          <div className="exam-prep-question-heading"><span>Question {index + 1} of {active.form.questions.length}</span><span>{question.domain} · {question.skill}</span></div>
          {stimulus && <aside className="exam-prep-stimulus"><strong>{stimulus.title}</strong><p>{stimulus.body}</p>{stimulus.rows && <table><tbody>{stimulus.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => rowIndex === 0 ? <th key={cellIndex}>{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table>}</aside>}
          <p className="exam-prep-prompt">{question.prompt}</p>
          {question.type === "single-choice" ? <fieldset disabled={Boolean(active.submittedAt)}><legend>Choose one answer</legend>{(active.form.displayedOptionIdsByQuestionId?.[question.id] ?? question.optionIds!).map((optionId, optionIndex) => { const sourceIndex = question.optionIds!.indexOf(optionId); const option = question.options![sourceIndex]!; return <label key={optionId} className={active.submittedAt && getCorrectExamOptionId(question) === optionId ? "is-correct-answer" : ""}><input type="radio" name={question.id} value={optionId} checked={active.responses[question.id] === optionId || (!active.form.displayedOptionIdsByQuestionId?.[question.id] && active.responses[question.id] === String(sourceIndex))} onChange={event => answer(question.id, event.target.value)}/><span>{String.fromCharCode(65 + optionIndex)}. {option}</span></label>; })}</fieldset> : <label className="exam-prep-numeric"><span>Your answer</span><input type={question.procedural ? "text" : "number"} step="any" inputMode={question.procedural ? "text" : "decimal"} disabled={Boolean(active.submittedAt)} value={active.responses[question.id] ?? ""} onChange={event => answer(question.id, event.target.value)}/></label>}
          {active.submittedAt && <div className={result[index]?.correct ? "exam-prep-explanation correct" : "exam-prep-explanation incorrect"}><strong>{result[index]?.correct ? "Correct" : "Review this answer"}</strong>{!result[index]?.correct && <><p>Correct answer: {question.type === "single-choice" ? question.options![question.optionIds!.indexOf(getCorrectExamOptionId(question)!)] : question.answer}</p><button type="button" onClick={() => void start(active.form.framework, active.form.section, question.skill)}>Practice {question.skill}</button></>}<p>{question.explanation}</p></div>}
        </article>;
      })}
      {!active.submittedAt ? <button className="exam-prep-submit" type="button" disabled={saving} onClick={() => void submit()}>{saving ? "Saving result…" : "Submit sampler"}</button> : <div className="exam-prep-summary"><h4>Practice result: {correctCount} of {result.length}</h4><p>Raw accuracy: {Math.round(correctCount / result.length * 100)}%. This is not an official or calibrated exam score.</p><p role="status">{active.form.notice}</p><div><button type="button" onClick={() => { if ("proceduralFamilyId" in active.form && typeof active.form.proceduralFamilyId === "string") startGenerated(active.form.proceduralFamilyId); else void start(active.form.framework, active.form.section); }}><RotateCcw size={16}/> Practice again</button><button type="button" onClick={close}>Back to library <ArrowRight size={16}/></button></div></div>}
      {!active.submittedAt && <p className="exam-prep-fresh-notice">{active.form.notice}</p>}
      <p className="exam-prep-feedback" role="status">{message}</p>
    </div> : null}
  </section>;
}
