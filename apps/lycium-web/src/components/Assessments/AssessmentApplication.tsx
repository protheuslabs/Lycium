"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MultipartEditor, MultipartPlayer } from "./MultipartTask";
import { exampleMultipart } from "./multipartGrading";
import { generateProceduralQuestion, proceduralFamilies } from "./proceduralPractice";
import { gradeExamResponse } from "./examPrepEngine";
import type { ExamQuestion } from "./examPrepBank";
import { ArrowLeft, Download, FilePlus2, Plus, Upload } from "lucide-react";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import TopBar from "../TopBar/TopBar";
import { createAssessmentDocument, gradeAtomTask, parseAssessmentDocument, serializeAssessment, type AssessmentDocument, type AssessmentTask } from "./assessmentModel";
import { deleteAssessment, getAssessment, importAssessment, listAssessments, saveAssessment, type SavedAssessment } from "./assessmentStore";
import QuizBlock from "../Quiz/QuizBlock";
import NativeApplicationEmbed from "../Embedding/NativeApplicationEmbed";
import { EMPTY_ATOM, type AtomicDocument } from "../Atom/atomicModel";
import { hostedSupabaseLearnerRecordsRepository } from "../../runtime/supabaseLearnerRecordsRepository";
import { getPublishedEducationalArtifact, hostedSupabaseEducationalArtifactRepository } from "../../runtime/supabaseEducationalArtifactRepository";
import { generateEducationalArtifact } from "../../runtime/educationalArtifactAuthoring";
import ArtifactAuthoringPanel from "../Sandbox/ArtifactAuthoringPanel";
import { AssessmentCardSkeleton } from "../Loading/Skeletons";
import type { EmbedPermissions } from "../Embedding/embedProtocol";
import ExamPrepLibrary from "./ExamPrepLibrary";
import "./assessments.css";

type Props = { embedded?: boolean; documentValue?: unknown; permissions?: EmbedPermissions; onComplete?: (result: unknown) => void };
type TaskResult = { completed: boolean; score?: number; maxScore?: number; response?: unknown; feedback?: unknown };
const taskId = () => crypto.randomUUID();
function GeneratedQuestionPicker({ question, onChange }: { question: ExamQuestion; onChange: (question: ExamQuestion) => void }) {
  const snapshot = question.procedural!;
  return <div className="assessment-generated-picker">
    <label>Question family<select value={snapshot.familyId} onChange={event => onChange(generateProceduralQuestion(event.target.value, snapshot.seed))}>
      {proceduralFamilies.map(entry => <option key={entry.definition.id} value={entry.definition.id}>{entry.definition.title} · {entry.definition.assessment?.framework}</option>)}
    </select></label>
    <label>Generation seed<input type="number" min={0} max={4294967295} value={snapshot.seed} onChange={event => {
      const seed = Number(event.target.value);
      if (event.target.value !== "" && Number.isInteger(seed) && seed >= 0 && seed <= 4294967295)
        onChange(generateProceduralQuestion(snapshot.familyId, seed, snapshot.familyRevision));
    }}/></label>
    <button type="button" onClick={() => onChange(generateProceduralQuestion(snapshot.familyId, crypto.getRandomValues(new Uint32Array(1))[0]!, snapshot.familyRevision))}>Preview another instance</button>
    <p><strong>Preview:</strong> {question.prompt}</p>
    <p><strong>Worked solution:</strong> {question.explanation}</p>
    <small>Family revision {snapshot.familyRevision}. This exact instance is saved with the assessment.</small>
  </div>;
}

const starterQuiz = () => ({ questions: [{ question: "Which subatomic particle determines an element's identity?", options: ["Proton", "Neutron", "Electron"], answer: 0 }] });
const starterAtom = (): AssessmentTask => ({ id: taskId(), type: "atom", title: "Build an atom", instructions: "Construct the requested atom in Atom Studio, then check your configuration.", initialDocument: EMPTY_ATOM, requirements: { protons: 6, neutrons: 6, electrons: 6, requireGroundState: true } });
const starterReader = (): AssessmentTask => ({ id: taskId(), type: "reader", title: "Assigned reading", instructions: "Read the assigned material and focus on the identified concepts.", reference: { publicationId: "", mode: "full" }, required: true });
const starterVideo = (): AssessmentTask => ({ id: taskId(), type: "video", title: "Assigned video", instructions: "Watch the assigned material and note the key ideas.", reference: { url: "", mode: "full" }, required: true });

export default function AssessmentApplication({ embedded = false, documentValue, permissions = { allowInteraction: true, allowAssistance: true }, onComplete }: Props) {
  const auth = useSupabaseCourseAuth();
  const [documents, setDocuments] = useState<SavedAssessment[]>([]);
  const [document, setDocument] = useState<AssessmentDocument | null>(null);
  const [mode, setMode] = useState<"home" | "edit" | "play">(embedded ? "play" : "home");
  const [message, setMessage] = useState("");
  const [documentsLoading, setDocumentsLoading] = useState(!embedded);
  const [documentsError, setDocumentsError] = useState("");
  const [authoringBusy, setAuthoringBusy] = useState(false);
  const sourceReferences = useRef(new Map<string, unknown[]>());
  const authoringMetadata = useRef(new Map<string, Record<string, unknown>>());
  const fileRef = useRef<HTMLInputElement>(null);
  const refreshVersion = useRef(0);
  const refresh = useCallback(async () => {
    const version = ++refreshVersion.current;
    const isCurrent = () => version === refreshVersion.current;
    setDocumentsError("");
    let local: SavedAssessment[];
    try { local = await listAssessments(); }
    catch (error) {
      if (isCurrent()) {
        setDocumentsError(error instanceof Error ? error.message : "Could not load assessments.");
        setDocumentsLoading(false);
      }
      return;
    }
    if (!isCurrent()) return;
    if (!auth.session || !hostedSupabaseEducationalArtifactRepository) {
      setDocuments(local);
      setDocumentsLoading(false);
      return;
    }
    try {
      const repository = hostedSupabaseEducationalArtifactRepository, session = auth.session;
      const owned = await repository.listOwned(session.userId, session.accessToken);
      const hosted = await Promise.all(owned.filter(item => item.artifact_type === "assessment").map(async item => {
        const saved = await repository.get(item.id, undefined, session.accessToken);
        if (!saved || !isCurrent()) return null;
        sourceReferences.current.set(item.id, saved.source_references);
        authoringMetadata.current.set(item.id, saved.metadata);
        try { const parsed = parseAssessmentDocument(saved.document); return { id: item.id, title: item.title, updatedAt: item.updated_at, document: parsed } satisfies SavedAssessment; }
        catch { return null; }
      }));
      const merged = new Map(local.map(item => [item.id, item]));
      hosted.filter((item): item is SavedAssessment => Boolean(item)).forEach(item => merged.set(item.id, item));
      if (isCurrent()) setDocuments([...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    } catch {
      if (isCurrent()) setDocuments(local);
    } finally {
      if (isCurrent()) setDocumentsLoading(false);
    }
  }, [auth.session]);

  useEffect(() => {
    if (embedded) {
      try { setDocument(parseAssessmentDocument(documentValue)); }
      catch { setMessage("This assessment document is invalid or unavailable."); }
      return;
    }
    void refresh().catch(error => setMessage(error instanceof Error ? error.message : "Could not load assessments."));
    return () => { refreshVersion.current += 1; };
  }, [documentValue, embedded, refresh]);
  useEffect(() => {
    if (embedded) return;
    const params = new URLSearchParams(window.location.search), id = params.get("id"), revision = Number(params.get("revision"));
    if (!id) return;
    const requestedRevision = Number.isInteger(revision) && revision > 0 ? revision : undefined;
    void (async () => {
      const value = await getAssessment(id, requestedRevision);
      if (!value) {
        const remote = await getPublishedEducationalArtifact(id, requestedRevision);
        if (remote && !remote.isDraft) { setDocument(parseAssessmentDocument({ ...(remote.document as object), revision: remote.revision })); setMode("play"); return; }
      }
      if (value) { setDocument(value); setMode("play"); } else setMessage("That saved assessment was not found.");
    })().catch(error => setMessage(error instanceof Error ? error.message : "Could not open assessment."));
  }, [auth.session?.accessToken, embedded]);

  const openDocument = (value: AssessmentDocument, nextMode: "edit" | "play") => {
    setDocument(value); setMode(nextMode); setMessage("");
    if (!embedded) window.history.replaceState({}, "", "?id=" + encodeURIComponent(value.id) + (nextMode === "play" && value.revision ? "&revision=" + value.revision : ""));
  };
  const create = async () => {
    const next = createAssessmentDocument();
    next.tasks = [{ id: taskId(), type: "quiz", title: "Knowledge check", instructions: "Choose the best answer.", data: starterQuiz() }];
    const saved = await saveAssessment(next);
    if (auth.session && hostedSupabaseEducationalArtifactRepository) await hostedSupabaseEducationalArtifactRepository.saveDraft({ id: saved.id, type: "assessment", title: saved.title, description: saved.description, document: saved, sourceReferences: sourceReferences.current.get(saved.id), metadata: authoringMetadata.current.get(saved.id), discoverable: false }, auth.session.accessToken).catch(() => setMessage("Saved locally. Sign-in sync is unavailable right now."));
    await refresh(); openDocument(saved, "edit");
  };
  const update = (patch: Partial<AssessmentDocument>) => setDocument(current => current ? { ...current, ...patch } : current);
  const updateTask = (id: string, patch: Partial<AssessmentTask>) => setDocument(current => current ? { ...current, tasks: current.tasks.map(task => task.id === id ? { ...task, ...patch } as AssessmentTask : task) } : current);
  const save = async () => {
    if (!document) return;
    try {
      const saved = await saveAssessment(parseAssessmentDocument(document)); setDocument(saved);
      if (auth.session && hostedSupabaseEducationalArtifactRepository) await hostedSupabaseEducationalArtifactRepository.saveDraft({ id: saved.id, type: "assessment", title: saved.title, description: saved.description, document: saved, sourceReferences: sourceReferences.current.get(saved.id), metadata: authoringMetadata.current.get(saved.id), discoverable: false }, auth.session.accessToken);
      await refresh(); setMessage(auth.session ? `Saved revision ${saved.revision} to this device and your account.` : "Saved revision " + saved.revision + " on this device.");
    }
    catch (error) { setMessage(error instanceof Error ? error.message : "Assessment could not be saved."); }
  };
  const publish = async () => {
    if (!document || !auth.session || !hostedSupabaseEducationalArtifactRepository) return;
    try {
      const saved = await saveAssessment(parseAssessmentDocument(document));
      await hostedSupabaseEducationalArtifactRepository.saveDraft({ id: saved.id, type: "assessment", title: saved.title, description: saved.description, document: saved, sourceReferences: sourceReferences.current.get(saved.id), metadata: authoringMetadata.current.get(saved.id), discoverable: false }, auth.session.accessToken);
      const revision = await hostedSupabaseEducationalArtifactRepository.publish(saved.id, "public", auth.session.accessToken);
      const published = parseAssessmentDocument({ ...saved, revision });
      await saveAssessment(published); setDocument(published); await refresh();
      setMessage(`Published public assessment revision ${revision}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Assessment could not be published."); }
  };
  const generateAssessment = async (request: string) => {
    setAuthoringBusy(true); setMessage("");
    try {
      if (!auth.session) throw new Error("Sign in to generate an assessment with AI.");
      const generated = await generateEducationalArtifact<unknown>("assessment", request, auth.session.accessToken);
      const authored = parseAssessmentDocument(generated.document);
      sourceReferences.current.set(authored.id, generated.sourceReferences);
      authoringMetadata.current.set(authored.id, { authorship: "agent-assisted", reviewStatus: "needs-human-review", provider: generated.provider, model: generated.model });
      const saved = await saveAssessment(authored);
      if (auth.session && hostedSupabaseEducationalArtifactRepository) {
        await hostedSupabaseEducationalArtifactRepository.saveDraft({ id: saved.id, type: "assessment", title: saved.title, description: saved.description, document: saved, sourceReferences: generated.sourceReferences, metadata: authoringMetadata.current.get(saved.id), discoverable: false }, auth.session.accessToken);
      }
      await refresh(); openDocument(saved, "edit");
      setMessage(auth.session ? `Generated a reviewable draft using ${generated.evidenceCount} Library passages.` : `Generated a local draft using ${generated.evidenceCount} Library passages. Sign in to sync it to your account.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Assessment generation failed."); }
    finally { setAuthoringBusy(false); }
  };
  const exportDocument = (value = document) => {
    if (!value) return;
    const url = URL.createObjectURL(new Blob([serializeAssessment(value)], { type: "application/json" }));
    const anchor = window.document.createElement("a"); anchor.href = url; anchor.download = value.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".lycium-assessment.json"; anchor.click(); URL.revokeObjectURL(url);
  };
  const importFile = async (file: File) => {
    try { const value = await importAssessment(JSON.parse(await file.text())); await refresh(); openDocument(value, "edit"); setMessage("Assessment imported as a new local document."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "That is not a supported Lycium assessment document."); }
  };
  const addMultipart = () => document && update({ tasks: [...document.tasks, {
    id: taskId(), type: "multipart", title: "Multipart problem", instructions: "Complete each part.", definition: exampleMultipart()
  }] });
  const addGenerated = () => document && update({ tasks: [...document.tasks, {
    id: taskId(), type: "generated", title: "Generated mathematics question",
    instructions: "Enter your numeric answer.", question: generateProceduralQuestion(proceduralFamilies[0]!.definition.id, crypto.getRandomValues(new Uint32Array(1))[0]!)
  }] });
  const addQuiz = () => document && update({ tasks: [...document.tasks, { id: taskId(), type: "quiz", title: "Knowledge check", instructions: "Choose the best answer.", data: starterQuiz() }] });
  const addAtom = () => document && update({ tasks: [...document.tasks, starterAtom()] });
  const addResponse = () => document && update({ grading: "ungraded", tasks: [...document.tasks, { id: taskId(), type: "response", title: "Written response", instructions: "Respond to the prompt in your own words.", prompt: "Explain your reasoning.", required: true }] });
  const addReader = () => document && update({ grading: "ungraded", tasks: [...document.tasks, starterReader()] });
  const addVideo = () => document && update({ grading: "ungraded", tasks: [...document.tasks, starterVideo()] });

  if (embedded) return document ? <main className="assessment-embedded-shell"><AssessmentPlayer document={document} permissions={permissions} onComplete={onComplete} authSession={auth.session}/></main> : <main className="assessment-embed-error" role="alert">{message || "Loading assessment…"}</main>;
  return <div className="app-root assessment-workspace">
    <TopBar currentPage="assessments" auth={auth}/>
    <main id="main-content" className="assessment-app" tabIndex={-1}>
    {mode === "home" ? <section className="assessment-library">
      <ExamPrepLibrary />
      <div className="assessment-page-heading"><div><h1>Assessments</h1><p>Create independent assessments and assignments with reusable Lycium instruments.</p></div><button type="button" onClick={() => void create()}><FilePlus2 size={17}/> New assessment</button></div>
      <h2 className="assessment-my-work-heading">My authored assessments</h2>
      <ArtifactAuthoringPanel artifact="assessment" busy={authoringBusy} authenticated={Boolean(auth.session)} onGenerate={request => void generateAssessment(request)}/>
      <div className="assessment-library-actions"><button type="button" onClick={() => fileRef.current?.click()}><Upload size={16}/> Import assessment</button><input ref={fileRef} hidden type="file" accept=".json,application/json" onChange={event => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = ""; }}/></div>
      {documentsLoading ? <div className="assessment-document-grid" aria-busy="true" aria-label="Loading assessments">{Array.from({length:3},(_,index)=><AssessmentCardSkeleton key={index}/>)}</div> : documentsError ? <div className="assessment-empty" role="alert"><h2>Assessments couldn’t be loaded</h2><p>{documentsError}</p><button type="button" onClick={() => void refresh()}>Try again</button></div> : documents.length ? <div className="assessment-document-grid">{documents.map(item => <article key={item.id} className="assessment-document-card"><button type="button" className="assessment-document-open" onClick={() => openDocument(item.document, "play")}><span className="assessment-card-icon"><FilePlus2/></span><strong>{item.title}</strong><span>{item.document.tasks.length} tasks · Revision {item.document.revision}</span><small>Updated {new Date(item.updatedAt).toLocaleDateString()}</small></button><div><button type="button" onClick={() => openDocument(item.document, "edit")}>Edit</button><button type="button" onClick={() => exportDocument(item.document)}>Export</button><button type="button" onClick={() => { if (confirm("Delete this assessment and its local revision history?")) void deleteAssessment(item.id).then(refresh); }}>Delete</button></div></article>)}</div> : <div className="assessment-empty"><h2>Create your first assessment</h2><p>Combine validated quiz questions, written responses, and interactive scientific tasks.</p><button type="button" onClick={() => void create()}><Plus size={17}/> Create assessment</button></div>}
      <p className="assessment-feedback" role="status">{message}</p>
    </section> : !document ? null : mode === "edit" ? <section className="assessment-editor">
      <div className="assessment-editor-toolbar"><button type="button" onClick={() => { setMode("home"); void refresh(); window.history.replaceState({}, "", window.location.pathname); }}><ArrowLeft size={16}/> Assessments</button><div><button type="button" onClick={() => { try { if (document) { setDocument(parseAssessmentDocument(document)); setMode("play"); } } catch (error) { setMessage(error instanceof Error ? error.message : "Invalid assessment."); } }}>Preview</button><button type="button" onClick={() => exportDocument()}><Download size={16}/> Export</button><button className="assessment-primary" type="button" onClick={() => void save()}>Save draft</button>{auth.session && <button type="button" onClick={() => void publish()}>Publish revision</button>}</div></div>
      <label className="assessment-field"><span>Assessment title</span><input value={document.title} maxLength={180} onChange={event => update({ title: event.target.value })}/></label>
      <label className="assessment-field"><span>Description</span><textarea rows={2} value={document.description} onChange={event => update({ description: event.target.value })}/></label>
      <div className="assessment-settings"><label>Result policy<select value={document.grading} onChange={event => update({ grading: event.target.value as AssessmentDocument["grading"] })}><option value="graded">Graded self-study</option><option value="ungraded">Ungraded assignment</option></select></label>{document.grading === "graded" && <label>Passing score<input type="number" min={0} max={100} value={document.passingScore ?? 70} onChange={event => update({ passingScore: Number(event.target.value) })}/></label>}<span>Complete all required tasks</span></div>
      <div className="assessment-task-list"><h2>Tasks</h2>{document.tasks.map((task, index) => <article className="assessment-task-editor" key={task.id}><div className="assessment-task-editor-heading"><span>Task {index + 1} · {task.type === "multipart" ? "Multipart problem" : task.type === "generated" ? "Generated question" : task.type === "atom" ? "Atom Studio" : task.type === "quiz" ? "Quiz" : task.type === "response" ? "Written response" : task.type === "reader" ? "Library reading" : "Video"}</span><button type="button" onClick={() => update({ tasks: document.tasks.filter(item => item.id !== task.id) })}>Remove</button></div><label>Task title<input value={task.title} onChange={event => updateTask(task.id, { title: event.target.value })}/></label><label>Instructions<textarea value={task.instructions} rows={2} onChange={event => updateTask(task.id, { instructions: event.target.value })}/></label>{task.type === "multipart" ? <MultipartEditor value={task.definition} onChange={definition => updateTask(task.id, { definition })}/> : task.type === "generated" ? <GeneratedQuestionPicker question={task.question} onChange={question => updateTask(task.id, { question })}/> : task.type === "quiz" ? <QuizBlock name={"author-" + document.id + "-" + task.id} data={task.data} isEditMode onDataChange={data => updateTask(task.id, { data })}/> : task.type === "atom" ? <AtomTaskEditor task={task} onChange={patch => updateTask(task.id, patch)}/> : task.type === "response" ? <><label>Prompt<textarea value={task.prompt} rows={3} onChange={event => updateTask(task.id, { prompt: event.target.value })}/></label><label><input type="checkbox" checked={task.required} onChange={event => updateTask(task.id, { required: event.target.checked })}/> Required for completion</label></> : task.type === "reader" ? <><label>Publication ID<input value={task.reference.publicationId} onChange={event => updateTask(task.id, { reference: { ...task.reference, publicationId: event.target.value } })}/></label><label>Edition ID<input value={task.reference.editionId ?? ""} onChange={event => updateTask(task.id, { reference: { ...task.reference, editionId: event.target.value || undefined } })}/></label><label>Start section<input value={task.reference.startSection ?? ""} onChange={event => updateTask(task.id, { reference: { ...task.reference, startSection: event.target.value || undefined } })}/></label><label>End section<input value={task.reference.endSection ?? ""} onChange={event => updateTask(task.id, { reference: { ...task.reference, endSection: event.target.value || undefined, mode: "excerpt" } })}/></label><label>Start PDF page<input type="number" min={1} value={task.reference.startPdfPage ?? ""} onChange={event => updateTask(task.id, { reference: { ...task.reference, startPdfPage: Number(event.target.value) || undefined } })}/></label><label>End PDF page<input type="number" min={1} value={task.reference.endPdfPage ?? ""} onChange={event => updateTask(task.id, { reference: { ...task.reference, endPdfPage: Number(event.target.value) || undefined, mode: "excerpt" } })}/></label><label>Mode<select value={task.reference.mode ?? "full"} onChange={event => updateTask(task.id, { reference: { ...task.reference, mode: event.target.value as "full" | "position" | "excerpt" } })}><option value="full">Full publication</option><option value="position">Start here, navigate freely</option><option value="excerpt">Bounded excerpt</option></select></label><label><input type="checkbox" checked={task.required} onChange={event => updateTask(task.id, { required: event.target.checked })}/> Required for completion</label></> : <><label>Video URL<input type="url" value={task.reference.url} onChange={event => updateTask(task.id, { reference: { ...task.reference, url: event.target.value } })}/></label><label>Start seconds<input type="number" min={0} value={task.reference.startSeconds ?? ""} onChange={event => updateTask(task.id, { reference: { ...task.reference, startSeconds: Number(event.target.value) || undefined } })}/></label><label>End seconds<input type="number" min={0} value={task.reference.endSeconds ?? ""} onChange={event => updateTask(task.id, { reference: { ...task.reference, endSeconds: Number(event.target.value) || undefined, mode: "excerpt" } })}/></label><label>Mode<select value={task.reference.mode ?? "full"} onChange={event => updateTask(task.id, { reference: { ...task.reference, mode: event.target.value as "full" | "position" | "excerpt" } })}><option value="full">Full video</option><option value="position">Start here, watch freely</option><option value="excerpt">Bounded clip</option></select></label><label><input type="checkbox" checked={task.required} onChange={event => updateTask(task.id, { required: event.target.checked })}/> Required for completion</label></>}</article>)}</div>
      <div className="assessment-add-task"><button type="button" onClick={addMultipart}><Plus size={16}/> Multipart problem</button><button type="button" onClick={addGenerated}><Plus size={16}/> Generated question</button><button type="button" onClick={addQuiz}><Plus size={16}/> Quiz task</button><button type="button" onClick={addAtom}><Plus size={16}/> Atom Studio task</button><button type="button" onClick={addResponse}><Plus size={16}/> Written response</button><button type="button" onClick={addReader}><Plus size={16}/> Library reading</button><button type="button" onClick={addVideo}><Plus size={16}/> Video viewing</button></div><p className="assessment-feedback" role="status">{message}</p>
    </section> : <section className="assessment-play-shell"><div className="assessment-editor-toolbar"><button type="button" onClick={() => setMode("home")}><ArrowLeft size={16}/> Assessments</button><div><button type="button" onClick={() => setMode("edit")}>Edit</button><button type="button" onClick={() => exportDocument()}><Download size={16}/> Export</button></div></div><AssessmentPlayer key={document.id + ":" + document.revision} document={document} permissions={{ allowInteraction: true, allowAssistance: true }} authSession={auth.session}/></section>}
    </main>
  </div>;
}

function AtomTaskEditor({ task, onChange }: { task: Extract<AssessmentTask, { type: "atom" }>; onChange: (patch: Partial<AssessmentTask>) => void }) {
  const setRequirement = (key: "protons" | "neutrons" | "electrons", value: string) => onChange({ requirements: { ...task.requirements, [key]: Number(value) } });
  return <div className="assessment-atom-requirements"><p>Required configuration</p>{(["protons", "neutrons", "electrons"] as const).map(key => <label key={key}>{key}<input type="number" min={0} max={118} value={task.requirements[key] ?? ""} onChange={event => setRequirement(key, event.target.value)}/></label>)}<label><input type="checkbox" checked={task.requirements.requireGroundState === true} onChange={event => onChange({ requirements: { ...task.requirements, requireGroundState: event.target.checked } })}/> Require supported ground-state configuration</label></div>;
}

function AssessmentPlayer({ document, permissions, authSession, onComplete }: { document: AssessmentDocument; permissions: EmbedPermissions; authSession: ReturnType<typeof useSupabaseCourseAuth>["session"]; onComplete?: (result: unknown) => void }) {
  const [results, setResults] = useState<Record<string, TaskResult>>({});
  const [atomStates, setAtomStates] = useState<Record<string, unknown>>({});
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [savedMessage, setSavedMessage] = useState("");
  const [attemptNumber, setAttemptNumber] = useState(1);
  const [attemptNumberReady, setAttemptNumberReady] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);
  const finalized = useRef(false);
  const requiredTasks = document.tasks.filter(task => task.type === "response" || task.type === "reader" || task.type === "video" ? task.required : true);
  const allComplete = requiredTasks.length
    ? requiredTasks.every(task => results[task.id]?.completed)
    : Object.values(results).some(result => result.completed);
  const score = document.tasks.reduce((sum, task) => sum + (results[task.id]?.score ?? 0), 0);
  const maxScore = document.tasks.reduce((sum, task) => sum + (results[task.id]?.maxScore ?? 0), 0);
  const scorePercent = maxScore ? score / maxScore * 100 : null;
  const passed = document.grading === "graded" && scorePercent !== null && scorePercent >= (document.passingScore ?? 70);
  const stateStorageKey = "lycium-assessment-attempt:" + (authSession?.userId ?? "anonymous") + ":" + document.id + ":" + document.revision;
  const resultsSummary = useMemo(() => document.tasks.map(task => ({ taskId: task.id, type: task.type, ...results[task.id], ...(task.type === "response" || task.type === "generated" || task.type === "multipart" ? { response: responses[task.id] ?? "" } : {}) })), [document.tasks, results, responses]);

  useEffect(() => {
    let active = true;
    setAttemptNumberReady(false);
    let localNextAttempt = 1;
    try { const existing = JSON.parse(localStorage.getItem(stateStorageKey) ?? "null") as { attempts?: number } | null; localNextAttempt = (existing?.attempts ?? 0) + 1; } catch { /* Start at attempt one if local history is unreadable. */ }
    setAttemptNumber(localNextAttempt);
    setResults({}); setAtomStates({}); setResponses({}); setSavedMessage(""); finalized.current = false;
    if (authSession && hostedSupabaseLearnerRecordsRepository) {
      void hostedSupabaseLearnerRecordsRepository.listStandaloneAssessmentAttempts(document.id, document.revision, "assessment", authSession.accessToken)
        .then(rows => { if (active) setAttemptNumber(current => Math.max(current, rows.reduce((max, row) => Math.max(max, row.attempt_number), 0) + 1)); })
        .catch(() => {})
        .finally(() => { if (active) setAttemptNumberReady(true); });
    } else setAttemptNumberReady(true);
    return () => { active = false; };
  }, [authSession, document.id, document.revision, stateStorageKey, attemptKey]);
  const setResult = (id: string, result: TaskResult) => setResults(current => ({ ...current, [id]: result }));
  useEffect(() => {
    if (!attemptNumberReady || !allComplete || finalized.current) return;
    finalized.current = true;
    const completedAt = new Date().toISOString();
    const response = { tasks: resultsSummary, score: document.grading === "graded" ? score : null, maxScore: document.grading === "graded" ? maxScore : null, scorePercentage: document.grading === "graded" ? scorePercent : null, resultKind: "self_study" as const, completedAt };
    try { const existing = JSON.parse(localStorage.getItem(stateStorageKey) ?? "null") as { attempts?: number; history?: unknown[] } | null; localStorage.setItem(stateStorageKey, JSON.stringify({ attempts: attemptNumber, history: [...(existing?.history ?? []), response] })); } catch { /* Keep the on-screen result. */ }
    if (authSession && hostedSupabaseLearnerRecordsRepository) {
      void hostedSupabaseLearnerRecordsRepository.saveStandaloneAssessmentAttempt({ id: crypto.randomUUID(), assessment_id: document.id, assessment_revision: document.revision, activity_id: "assessment", attempt_number: attemptNumber, score: document.grading === "graded" ? score : 0, max_score: Math.max(1, document.grading === "graded" ? maxScore : 1), score_percent: document.grading === "graded" ? scorePercent ?? 0 : 0, response, submitted_at: completedAt }, authSession.accessToken).then(() => setSavedMessage("Self-study attempt saved to your account. It is not an independently verified academic result.")).catch(() => setSavedMessage("This self-study attempt is stored on this device; account sync is unavailable."));
    } else setSavedMessage("Self-study result saved on this device. It is not an independently verified academic result.");
    onComplete?.({ assessmentId: document.id, revision: document.revision, ...response });
  }, [allComplete, attemptNumber, attemptNumberReady, authSession, document.grading, document.id, document.revision, maxScore, onComplete, resultsSummary, score, scorePercent, stateStorageKey]);

  return <article className="assessment-player" data-assessment-id={document.id} data-revision={document.revision} inert={!permissions.allowInteraction} aria-disabled={!permissions.allowInteraction}>
    <header><p>{document.grading === "graded" ? "Graded self-study" : "Ungraded assignment"}{document.revision ? " · Revision " + document.revision : ""}</p><h1>{document.title}</h1>{document.description && <p>{document.description}</p>}</header>
    {document.tasks.map(task => <section className="assessment-player-task" key={task.id + ":" + attemptKey}><div className="assessment-player-task-heading"><h2>{task.title}</h2>{results[task.id]?.completed && <span className="assessment-task-complete">Complete</span>}</div><p className="assessment-task-instructions">{task.instructions}</p>
      {task.type === "multipart" ? <MultipartPlayer definition={task.definition} value={responses[task.id] ?? ""} graded={Boolean(results[task.id]?.completed)}
        onChange={value => { setResponses(current => ({ ...current, [task.id]: value })); setResults(current => { const next = { ...current }; delete next[task.id]; return next; }); }}
        onGrade={grade => setResult(task.id, { completed: true, score: grade.score, maxScore: grade.maxScore, feedback: grade.parts })}/> :
       task.type === "generated" ? <>
        <p>{task.question.prompt}</p>
        <label className="assessment-response-field"><span>Numeric answer</span><input value={responses[task.id] ?? ""} onChange={event => {
          setResponses(current => ({ ...current, [task.id]: event.target.value }));
          setResults(current => { const next = { ...current }; delete next[task.id]; return next; });
        }}/></label>
        <button type="button" disabled={!responses[task.id]?.trim()} onClick={() => {
          const correct = gradeExamResponse(task.question, responses[task.id] ?? "");
          setResult(task.id, { completed: true, score: correct ? 1 : 0, maxScore: 1 });
        }}>Check answer</button>
        {results[task.id]?.completed && <p role="status">{results[task.id]?.score ? "Correct." : "Review your answer."} {task.question.explanation}</p>}
      </> : task.type === "quiz" ? <QuizBlock key={task.id + ":" + attemptKey} name={"assessment-" + document.id + "-r" + document.revision + "-" + task.id + "-" + attemptKey} storageKey={"assessment:" + document.id + ":r" + document.revision} data={task.data} authSession={authSession} onAttemptComplete={result => setResult(task.id, { completed: true, score: result.score, maxScore: result.maxScore })}/> :
       task.type === "atom" ? <><NativeApplicationEmbed key={task.id + ":" + attemptKey} applicationId="atom-studio" title="Atom Studio practical assessment" responsiveContent maxWidth={900} config={{ applicationLayout: "responsive", atomDocument: task.initialDocument, atomMode: "assessment" }} permissions={{ allowInteraction: permissions.allowInteraction, allowAssistance: false }} onStateChange={value => setAtomStates(current => ({ ...current, [task.id]: value }))}/><button type="button" disabled={!permissions.allowInteraction || !atomStates[task.id]} onClick={() => { const atom = atomStates[task.id]; if (!atom || typeof atom !== "object") return; const graded = gradeAtomTask(atom as AtomicDocument, task.requirements); setResult(task.id, { completed: true, score: graded.score, maxScore: 1, feedback: graded.feedback }); }}>Check configuration</button>{Array.isArray(results[task.id]?.feedback) && <ul className="assessment-criteria-feedback">{(results[task.id]!.feedback as { criterion: string; correct: boolean; message: string }[]).map(item => <li key={item.criterion} data-correct={item.correct}>{item.message}</li>)}</ul>}</> :
       task.type === "response" ? <><p>{task.prompt}</p><label className="assessment-response-field"><span>Your response</span><textarea rows={5} value={responses[task.id] ?? ""} onChange={event => setResponses(current => ({ ...current, [task.id]: event.target.value }))}/></label><button type="button" onClick={() => { const value = responses[task.id]?.trim() ?? ""; if (task.required && !value) return; setResult(task.id, { completed: true, response: value }); }} disabled={task.required && !(responses[task.id]?.trim())}>Submit response</button></> : task.type === "reader" ? <NativeApplicationEmbed key={task.id + ":" + attemptKey} applicationId="library-reader" title="Assigned Library reading" responsiveContent height={720} maxWidth={1100} config={{ applicationLayout: "responsive", libraryReference: task.reference }} permissions={{ allowInteraction: permissions.allowInteraction, allowAssistance: false }} onStateChange={state => { const progress = state && typeof state === "object" && "progress" in state ? Number((state as { progress: unknown }).progress) : 0; if (progress >= 1) setResult(task.id, { completed: true, response: state }); }} onComplete={result => setResult(task.id, { completed: true, response: result })}/> : <NativeApplicationEmbed key={task.id + ":" + attemptKey} applicationId="video-player" title="Assigned video" height={560} maxWidth={1100} config={{ videoReference: task.reference }} permissions={{ allowInteraction: permissions.allowInteraction, allowAssistance: false }} onStateChange={state => { const progress = state && typeof state === "object" && "progress" in state ? Number((state as { progress: unknown }).progress) : 0; if (progress >= 1) setResult(task.id, { completed: true, response: state }); }} onComplete={result => setResult(task.id, { completed: true, response: result })}/>
      }
   </section>)}
    {allComplete && <section className="assessment-result" role="status"><h2>{document.grading === "graded" ? "Assessment complete" : "Assignment complete"}</h2>{document.grading === "graded" && scorePercent !== null && <p>Self-study score: {score}/{maxScore} · {Math.round(scorePercent)}% · {passed ? "Passing threshold met" : "Passing threshold not met"}</p>}<p>{document.grading === "graded" ? "This self-study result is not an independently verified academic grade." : "This assignment has no score recorded."}</p><p>{savedMessage}</p><button type="button" onClick={() => { setAttemptNumber(value => value + 1); setAttemptKey(value => value + 1); }}>Start another attempt</button></section>}
  </article>;
}
