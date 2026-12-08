"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ToolWorkspaceHeader from "../Tools/ToolWorkspaceHeader";
import "../Tools/toolFrame.css";
import { checkPracticeAnswer, generateProblem, getProgressiveHints, parsePracticeConfig, practiceCatalog, type PracticeConfig } from "./practiceEngine";
import { Equation, EquationChoices, QuantityCard } from "./PracticeInteractions";
import PracticeInteraction from "./PracticeInteraction";
import type { ConversionFamily } from "./conversionRuntime";
import { emptyWork, groupMissedPractice, missedPracticeQueue, normalizePracticeSession, readSession, SESSION_KEY, startMissedReview, startSession, type Attempt, type PracticeWork } from "./practiceSession";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { hostedSupabaseLearnerRecordsRepository } from "../../runtime/supabaseLearnerRecordsRepository";
import "./practice.css";
import { Skeleton, SkeletonText } from "../Loading/Skeletons";

const initial = practiceCatalog[0];
const format = (value: unknown) => JSON.stringify(value, null, 2);
const exampleDescription = (skill: PracticeConfig, seed: number) => {
  if (skill.version === 3) return generateProblem(skill, seed).prompt;
  const example = generateProblem(skill, seed);
  return `Find ${skill.answer.label.toLowerCase()} using ${example.given} ${skill.given.unit} and ${example.factor} ${skill.factor.unit}.`;
};

export default function PracticeWorkspace({ standaloneHref }: { standaloneHref?: string } = {}) {
  const auth = useSupabaseCourseAuth();
  const [session, setSession] = useState(() => startSession([initial]));
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState(true);
  const [storageError, setStorageError] = useState(false);
  const [draft, setDraft] = useState(() => format(initial));
  const [seedDraft, setSeedDraft] = useState("0");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState([initial.id]);
  const [mode, setMode] = useState<"guided" | "independent">("guided");
  const [length, setLength] = useState(0);
  const [accountSyncError, setAccountSyncError] = useState(false);
  const sessionWriteQueue = useRef(Promise.resolve());

  useEffect(() => {
    if (auth.restoring) return;
    let active = true;
    setReady(false);
    const initialize = async () => {
      const params = new URLSearchParams(window.location.search);
      const requested = practiceCatalog.find(item => item.id === params.get("skill"));
      const accountKey = auth.session ? `${SESSION_KEY}:account:${auth.session.userId}` : SESSION_KEY;
      const localSession = readSession(accountKey);
      let hostedSession = null as ReturnType<typeof normalizePracticeSession>;
      let hostedUpdatedAt = "";
      if (auth.session && hostedSupabaseLearnerRecordsRepository) {
        const latest = await hostedSupabaseLearnerRecordsRepository.loadLatestPracticeSession(auth.session.accessToken);
        if (latest) {
          hostedSession = normalizePracticeSession(latest.session_data);
          hostedUpdatedAt = latest.updated_at;
          if (hostedSession) hostedSession.updatedAt = latest.updated_at;
        }
      }
      if (!active) return;
      const usePreview = params.has("skill") || params.has("setup") || (!localSession && !hostedSession);
      const stored = localSession && hostedSession
        ? (Date.parse(localSession.updatedAt ?? "") > Date.parse(hostedUpdatedAt) ? localSession : hostedSession)
        : localSession ?? hostedSession;
      const restored = usePreview
        ? startSession([requested ?? initial], window.crypto.getRandomValues(new Uint32Array(1))[0], "guided", 10)
        : stored!;
      setPreview(usePreview);
      setSession(restored);
      setSelected(restored.skills.map(item => item.id));
      setMode(restored.mode);
      setLength(restored.length);
      setReady(true);
    };
    void initialize().catch(error => {
      console.warn("Practice session could not be restored:", error);
      if (active) {
        setSession(startSession([initial]));
        setPreview(true);
        setReady(true);
      }
    });
    return () => { active = false; };
  }, [auth.restoring, auth.session]);

  useEffect(() => {
    if (!ready || preview) return;
    const accountKey = auth.session ? `${SESSION_KEY}:account:${auth.session.userId}` : SESSION_KEY;
    const saved = { ...session, updatedAt: new Date().toISOString() };
    try {
      window.localStorage.setItem(accountKey, JSON.stringify(saved));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
    const learnerRecordsRepository = hostedSupabaseLearnerRecordsRepository;
    if (auth.session && learnerRecordsRepository) {
      sessionWriteQueue.current = sessionWriteQueue.current.catch(() => undefined).then(() =>
        learnerRecordsRepository.savePracticeSession(
          session.sessionId,
          saved,
          session.completed,
          session.attempts.length,
          Boolean(session.ended || (session.length > 0 && session.index >= session.length)),
          auth.session!.accessToken,
        ),
      ).then(() => setAccountSyncError(false)).catch(error => {
        console.warn("Practice session could not be synced:", error);
        setAccountSyncError(true);
      });
    }
  }, [auth.session, ready, preview, session]);

  const scheduled = session.reviewQueue?.[session.index];
  const skill = scheduled
    ? session.skills.find(item => item.id === scheduled.skillId) ?? session.skills[0]
    : session.skills[session.index % session.skills.length];
  const seed = scheduled?.seed ?? ((session.seed + session.index) >>> 0);
  useEffect(() => {
    setDraft(format(skill));
    setSeedDraft(String(seed));
  }, [skill, seed]);

  function apply() {
    try {
      const skill = parsePracticeConfig(JSON.parse(draft));
      const seed = seedDraft.trim() ? Number(seedDraft) : NaN;
      generateProblem(skill, seed);
      setSession(startSession([skill], seed, mode, length));
      setSelected([skill.id]);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invalid generation settings.");
    }
  }

  const finished = session.ended || (session.length > 0 && session.index >= session.length);
  const options = [...practiceCatalog.map(item => session.skills.find(active => active.id === item.id) ?? item),
    ...session.skills.filter(item => !practiceCatalog.some(entry => entry.id === item.id))];
  const exampleSkill = options.find(item => selected.includes(item.id));
  return <>
    <ToolWorkspaceHeader title="Practice Studio" standaloneHref={standaloneHref} backHref="/practice" backLabel={preview || finished ? "Practice library" : "Exit practice"} />
    <main className="practice-workspace practice-focused">
      {!ready ? <section className="practice-problem practice-loading" aria-busy="true" aria-label="Loading practice"><Skeleton height="1rem" width="28%"/><Skeleton height="1.5rem" width="50%"/><SkeletonText lines={3}/><Skeleton height="10rem"/><span className="sr-only" role="status">Loading practice</span></section> : preview ? <section className="practice-prompt practice-preview">
      <p>Practice / {exampleSkill?.category ?? initial.category}</p>
      <h2>{exampleSkill?.title ?? initial.category}</h2>
      <p>Practice with generated problems. Choose the skills to include in your session.</p>
      <h3>Skills covered</h3>
      {options.map(item => <label className="practice-session-skill" key={item.id}>
        <input type="checkbox" checked={selected.includes(item.id)} onChange={event => {
          const checked = event.target.checked;
          setSelected(previous => checked ? [...previous, item.id] : previous.filter(id => id !== item.id));
        }} /> {item.title}
      </label>)}
      <label>Mode <select value={mode} onChange={event => setMode(event.target.value === "independent" ? "independent" : "guided")}>
        <option value="guided">Guided</option><option value="independent">Independent</option>
      </select></label>
      <label>Session length <select value={length} onChange={event => setLength(Number(event.target.value))}>
        <option value={0}>Open-ended</option><option value={5}>5 problems</option><option value={10}>10 problems</option><option value={20}>20 problems</option>
      </select></label>
      {exampleSkill && <div className="practice-quantity">
        <strong>Example problem</strong>
        <span>{exampleDescription(exampleSkill, session.seed)}</span>
      </div>}
      <details className="practice-generation-settings">
        <summary>Generator settings</summary>
        <p>Adjust the deterministic seed or edit the active skill definition before starting.</p>
        <label>Seed <input type="number" min="0" max="4294967295" step="1" value={seedDraft} onChange={event => setSeedDraft(event.target.value)} /></label>
        <label>Skill JSON <textarea rows={12} value={draft} onChange={event => setDraft(event.target.value)} spellCheck={false} /></label>
        <div className="practice-actions">
          <button type="button" onClick={apply}>Apply settings</button>
          <a href={`data:application/json;charset=utf-8,${encodeURIComponent(format(skill))}`} download="practice-skill.json">Download active skill JSON</a>
        </div>
        {error && <p role="alert">{error}</p>}
      </details>
      <button className="practice-primary" type="button" disabled={!selected.length} onClick={() => {
        const skills = options.filter(item => selected.includes(item.id)).map(item => session.skills.find(active => active.id === item.id) ?? item);
        setSession(startSession(skills, session.seed, mode, length));
        setPreview(false);
        const url = new URL(window.location.href);
        url.searchParams.delete("skill");
        url.searchParams.delete("setup");
        window.history.replaceState(null, "", url);
      }}>Start practice</button>
      </section> : finished ? <section className="practice-results">
        <div className="practice-results-heading"><p>Session complete</p><h2>Session results</h2></div>
        <p>{session.length && !session.ended ? `${session.completed} of ${session.length} problems solved` : `${session.completed} problems solved`}</p>
        <p>{session.attempts.filter(attempt => attempt.result === "incorrect").length} incorrect checks · {session.attempts.filter(attempt => attempt.assisted).length} assisted checks</p>
        {groupMissedPractice(session).length > 0 && <section className="practice-review" aria-label="Review missed concepts">
          <h3>Review missed concepts</h3>
          <ul>{groupMissedPractice(session).map(group => <li key={group.skillId}>
            <div><strong>{group.title}</strong><span>{group.category} · {group.count} missed {group.count === 1 ? "problem" : "problems"}</span></div>
          </li>)}</ul>
          <button className="practice-primary" type="button" onClick={() => setSession(startMissedReview(session, missedPracticeQueue(session)))}>Retry missed problems</button>
        </section>}
        <Link href="/practice">Choose another skill</Link>
      </section> : <Problem skill={skill} seed={seed} mode={session.mode} work={session.work}
        position={session.index + 1} length={session.length} completed={session.completed}
        update={(patch, attempt) => setSession(previous => ({
          ...previous,
          work: { ...previous.work, ...patch },
          completed: previous.completed + (attempt?.stage === "answer" && attempt.result === "correct" ? 1 : 0),
          attempts: attempt ? [...previous.attempts, attempt] : previous.attempts,
        }))}
        onNext={() => setSession(previous => ({ ...previous, index: previous.index + 1, work: emptyWork }))} />}
      {ready && !preview && !finished && !session.length && <button type="button" onClick={() => setSession(previous => ({ ...previous, ended: true }))}>Finish session</button>}
      {storageError && <p role="status">This browser could not save your session.</p>}
      {accountSyncError && <p role="status">Practice results are saved on this device; account sync is unavailable.</p>}
    </main>
  </>;
}

function Problem({ skill, seed, mode, work, position, length, completed, update, onNext }: {
  skill: typeof initial; seed: number; mode: "guided" | "independent"; work: PracticeWork;
  position: number; length: number; completed: number;
  update: (patch: Partial<PracticeWork>, attempt?: Attempt) => void; onNext: () => void;
}) {
  if (skill.version === 3) {
    return <ConversionPracticeProblem skill={skill} seed={seed} mode={mode} work={work} position={position} length={length}
      update={update} onNext={onNext} />;
  }
  const problem = generateProblem(skill, seed);
  const hints = getProgressiveHints(skill, problem);
  const { operation, answer, feedback, solution } = work;
  const independent = mode === "independent";
  const calculations = problem.steps;
  const total = independent ? 1 : calculations?.length ?? 2;
  const step = work.step;
  const done = step >= total;
  const chooseEquation = !independent && !calculations && step === 0;
  const calculation = independent ? calculations?.at(-1) : calculations?.[step];
  const unit = calculation?.unit ?? skill.answer.unit;
  function attempt(stage: Attempt["stage"], response: string, result: string): Attempt {
    return { skillId: skill.id, version: skill.version, seed, stage, response, result, assisted: work.assisted };
  }

  return <><section className="practice-problem" aria-label="Practice problem">
    <div className="practice-progress"><span>Problem {position}{length ? ` of ${length}` : ""} · {independent ? "Independent" : "Guided"}</span><span>{completed} solved</span></div>
    <progress aria-label="Problem steps completed" max={total} value={step} />
    <header className="practice-prompt">
      <h2>{skill.title}</h2>
      <p>Use the given quantities to find {skill.answer.label.toLowerCase()}.</p>
      {calculations && <p>{skill.hint}</p>}
      <div className="practice-givens">
        <QuantityCard {...skill.given} value={problem.given} symbol={skill.symbols.first} />
        <QuantityCard {...skill.factor} value={problem.factor} symbol={skill.symbols.second} />
      </div>
      <p className="practice-target"><span>Find</span> <span className="practice-math"><var>{skill.symbols.result}</var> = ? {skill.answer.unit}</span></p>
    </header>
    {step > 0 && (!independent || done) && <section aria-label="Checked work">
      {!independent && !calculations && <p><Equation operation={operation} {...skill.symbols} /></p>}
      {!independent && calculations?.slice(0, step).map(item => <p key={item.id}>{item.label}: {item.expected} {item.unit}</p>)}
      {done && (independent || !calculations) && <p className="practice-math">{answer.trim()} {unit}</p>}
    </section>}
    <form onSubmit={event => {
      event.preventDefault();
      if (done) return;
      if (chooseEquation) {
        if (!operation) return;
        const correct = operation === skill.operation;
        update({ step: correct ? 1 : 0, feedback: correct ? "Correct equation. Now calculate the result." : "Check which operation leaves you with the requested unit." },
          attempt("equation", operation, correct ? "correct" : "incorrect"));
      } else {
        const final = step + 1 === total;
        const result = checkPracticeAnswer(answer, calculation?.expected ?? problem.expected);
        update({
          step: result === "correct" ? step + 1 : step,
          answer: result === "correct" && !final ? "" : answer,
          feedback: result === "correct" ? (final ? "Problem complete. Your answer is correct." : "Step correct.") : result === "invalid" ? "Enter a decimal or a number in scientific notation." : "Check the calculation and rounding, then try again.",
        }, { ...attempt(final ? "answer" : "calculation", answer, result), stepId: calculation?.id });
      }
    }}>
      <div className="practice-answer-area" aria-label="Your work"><h3>Your work</h3>
      {chooseEquation && <EquationChoices value={operation} onChange={value => update({ operation: value })} symbols={skill.symbols} />}
      {!done && !chooseEquation && <label>{calculation?.label ?? "Calculate the result"}
        <small>Round to {calculation?.decimals ?? skill.answer.decimals} decimal places.</small>
        <span className="practice-answer"><input aria-label={`Answer in ${unit}`} value={answer} inputMode="decimal" onChange={event => update({ answer: event.target.value })} /> {unit}</span>
      </label>}
      {!done && <button className="practice-primary" type="submit" disabled={chooseEquation ? !operation : !answer.trim()}>{step + 1 < total ? "Check step" : "Check answer"}</button>}
      <p role="status">{feedback}</p>
      </div>
    </form>
    <div className="practice-actions">
      {!done && <button type="button" aria-expanded={work.hintLevel > 0} disabled={work.hintLevel >= hints.length}
        onClick={() => update({ hint: true, hintLevel: Math.min(work.hintLevel + 1, hints.length), assisted: true })}>
        {work.hintLevel >= hints.length ? "All hints shown" : `Show hint ${work.hintLevel + 1} of ${hints.length}`}
      </button>}
      <button type="button" aria-expanded={solution} onClick={() => update({ solution: !solution, assisted: true })}>Worked solution</button>
      <button type="button" onClick={onNext}>{position === length ? "Finish session" : done ? "Next problem" : "Skip problem"}</button>
    </div>
    {work.hintLevel > 0 && <ul className="practice-hints" aria-live="polite">
      {hints.slice(0, work.hintLevel).map((item, index) => <li className="practice-hint" key={`${index}-${item}`}>{item}</li>)}
    </ul>}
    {solution && (calculations ? <ol>{calculations.map(item => <li key={item.id}>{item.label}: {item.explanation} ≈ {item.expected} {item.unit}</li>)}</ol> :
      <p>{skill.hint} {problem.given} {problem.symbol} {problem.factor} ≈ {problem.expected} {skill.answer.unit}.</p>)}
  </section>
  <details className="practice-notes">
    <summary>Your work and reference</summary>
    <label>Scratchpad <textarea rows={5} placeholder="Write your calculations here" value={work.notes} onChange={event => update({ notes: event.target.value })} /></label>
    <details><summary>Rounding reference</summary><p>Keep the full value during calculation. Round only the final answer to the requested decimal places.</p></details>
  </details></>;
}

function ConversionPracticeProblem({ skill, seed, mode, work, position, length, update, onNext }: {
  skill: ConversionFamily; seed: number; mode: "guided" | "independent"; work: PracticeWork; position: number; length: number;
  update: (patch: Partial<PracticeWork>, attempt?: Attempt) => void; onNext: () => void;
}) {
  const problem = generateProblem(skill, seed);
  const hints = getProgressiveHints(skill, problem);
  const interaction = problem.interactions[Math.min(work.step, problem.interactions.length - 1)];
  const done = work.step >= problem.interactions.length;
  const interactionWork = work.interactionData[interaction.id] ?? work.interactionData.legacy ?? { response: "", feedback: "", status: "idle" as const };
  return <section className="practice-problem" aria-label="Practice problem">
    <header className="practice-prompt">
      <div className="practice-progress">
        <span>{skill.category.replace(" · ", " / ")}</span>
        <span>{length ? `${position} of ${length}` : `Problem ${position}`}</span>
      </div>
      {length > 0 && <progress aria-label="Session problems completed" max={length} value={position} />}
      <h2>{skill.title}</h2>
      <p>{problem.prompt}</p>
      {problem.equation && <p className="practice-math practice-equation">{problem.equation}</p>}
    </header>
    <section className="practice-answer-area" aria-label="Your work"><h3>Your work</h3>
    {problem.interactions.slice(0, work.step).map(previous => {
      const previousWork = work.interactionData[previous.id] ?? (previous.id === problem.interactions[0].id ? work.interactionData.legacy : undefined);
      return previousWork ? <PracticeInteraction key={previous.id} interaction={previous} partIndex={problem.interactions.indexOf(previous)} serialized={previousWork.response}
        feedback={previousWork.feedback} complete onChange={() => undefined} onValidate={() => undefined} /> : null;
    })}
    {!done && <PracticeInteraction key={interaction.id} interaction={interaction} partIndex={work.step} serialized={interactionWork.response} feedback={interactionWork.feedback} complete={false}
      onChange={response => update({ interactionData: {
        ...work.interactionData, [interaction.id]: { ...interactionWork, response, feedback: "", status: "idle" },
      } })}
      onValidate={(result, message, response) => {
        const correct = result === "correct";
        const nextStep = correct ? work.step + 1 : work.step;
        const completesProblem = nextStep === problem.interactions.length;
        update({
          step: nextStep,
          hint: correct ? false : work.hint,
          interactionData: {
            ...work.interactionData,
            [interaction.id]: { response, feedback: message, status: correct ? "correct" : "incorrect" },
          },
        }, {
          skillId: skill.id, version: skill.version, seed, stage: completesProblem ? "answer" : "calculation",
          stepId: interaction.id, response, result: correct ? "correct" : "incorrect", assisted: work.assisted,
        });
      }} />}
    {!done && mode === "guided" && <div className="practice-active-assistance"><button type="button" aria-expanded={work.hintLevel > 0}
      disabled={work.hintLevel >= hints.length}
      onClick={() => update({ hint: true, hintLevel: Math.min(work.hintLevel + 1, hints.length), assisted: true })}>
      {work.hintLevel >= hints.length ? "All hints shown" : `Show hint ${work.hintLevel + 1} of ${hints.length}`}
    </button></div>}
    {!done && problem.interactions.slice(work.step + 1).length > 0 && <ol className="practice-upcoming-parts" aria-label="Remaining problem parts">
      {problem.interactions.slice(work.step + 1).map(part => <li key={part.id}>{part.prompt}</li>)}
    </ol>}
    </section>
    <div className="practice-actions">
      {skill.metadata?.workedSolution && <button type="button" onClick={() => update({ solution: !work.solution, assisted: true })}>Worked solution</button>}
      <button type="button" onClick={onNext}>{position === length ? "Finish session" : done ? "Next problem" : "Skip problem"}</button>
    </div>
    {mode === "guided" && work.hintLevel > 0 && !done && <ul className="practice-hints" aria-live="polite">
      {hints.slice(0, work.hintLevel).map((item, index) => <li className="practice-hint" key={`${index}-${item}`}>{item}</li>)}
    </ul>}
    {work.solution && skill.metadata?.workedSolution && <p>{skill.metadata.workedSolution}</p>}
  </section>;
}
