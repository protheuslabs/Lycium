import { generateProblem, parsePracticeConfig, type PracticeConfig } from "./practiceEngine";

export const SESSION_KEY = "lycium-practice-session-v1";
export type InteractionWork = { response: string; feedback: string; status: "idle" | "incorrect" | "correct" };
export const emptyWork = {
  step: 0, operation: "", answer: "", notes: "", feedback: "", interactionData: {} as Record<string, InteractionWork>,
  hint: false, hintLevel: 0, solution: false, assisted: false,
};
export type PracticeWork = typeof emptyWork;
export type Attempt = {
  skillId: string; version: number; seed: number; stage: "equation" | "calculation" | "answer";
  response: string; result: string; assisted: boolean;
  stepId?: string;
};
export type PracticeSession = {
  sessionId: string;
  skills: PracticeConfig[]; seed: number; index: number; completed: number;
  mode: "guided" | "independent"; length: number; work: PracticeWork;
  attempts: Attempt[];
  reviewQueue?: Array<{ skillId: string; seed: number }>;
  ended?: boolean;
  updatedAt?: string;
};

export function startSession(skills: PracticeConfig[], seed = 0, mode: PracticeSession["mode"] = "guided", length = 0): PracticeSession {
  const sessionId = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return { sessionId, skills, seed, mode, length, index: 0, completed: 0, work: emptyWork, attempts: [] };
}

export function missedPracticeQueue(session: PracticeSession) {
  const missed = session.attempts.filter(attempt => attempt.result !== "correct");
  const seen = new Set<string>();
  return missed.flatMap(attempt => {
    const key = `${attempt.skillId}:${attempt.seed}`;
    if (seen.has(key) || !session.skills.some(skill => skill.id === attempt.skillId)) return [];
    seen.add(key);
    return [{ skillId: attempt.skillId, seed: attempt.seed }];
  });
}

export function groupMissedPractice(session: PracticeSession) {
  const groups = new Map<string, { skillId: string; title: string; category: string; count: number }>();
  for (const item of missedPracticeQueue(session)) {
    const skill = session.skills.find(candidate => candidate.id === item.skillId)!;
    const category = skill.version === 3 ? skill.metadata?.topic ?? skill.category : skill.category;
    const key = `${skill.id}:${category}`;
    const group = groups.get(key) ?? { skillId: skill.id, title: skill.title, category, count: 0 };
    group.count += 1;
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function startMissedReview(session: PracticeSession, reviewQueue = missedPracticeQueue(session)): PracticeSession {
  const skills = session.skills.filter(skill => reviewQueue.some(item => item.skillId === skill.id));
  const next = startSession(skills, reviewQueue[0]?.seed ?? session.seed, "guided", reviewQueue.length);
  return { ...next, reviewQueue };
}

export function normalizePracticeSession(value: unknown): PracticeSession | null {
  try {
    const session = value as PracticeSession | null;
    if (!session || !Array.isArray(session.skills) || !session.skills.length ||
        !Array.isArray(session.attempts) || !Number.isSafeInteger(session.index) || session.index < 0 ||
        !Number.isSafeInteger(session.completed) || session.completed < 0 || session.completed > session.index + 1 ||
        !Number.isSafeInteger(session.length) || session.length < 0 ||
        !["guided", "independent"].includes(session.mode) || !session.work ||
        !Number.isInteger(session.work.step) || session.work.step < 0 || session.work.step > 30 ||
        [session.work.answer, session.work.notes, session.work.operation, session.work.feedback].some(value => typeof value !== "string") ||
        (session.work.interactionData !== undefined && typeof session.work.interactionData !== "string" &&
          (typeof session.work.interactionData !== "object" || session.work.interactionData === null || Array.isArray(session.work.interactionData)))) return null;
    const skills = session.skills.map(parsePracticeConfig);
    generateProblem(skills[0], session.seed);
    const migratedData = typeof session.work.interactionData === "string"
      ? { legacy: { response: session.work.interactionData, feedback: session.work.feedback, status: session.work.step > 0 ? "correct" as const : "idle" as const } }
      : session.work.interactionData ?? {};
    const migratedWork = { ...emptyWork, ...session.work, interactionData: migratedData,
      hintLevel: Number.isInteger(session.work.hintLevel) && session.work.hintLevel >= 0
        ? session.work.hintLevel : session.work.hint ? 1 : 0 };
    const reviewQueue = session.reviewQueue;
    if (reviewQueue !== undefined && (!Array.isArray(reviewQueue) || reviewQueue.length > 1000 || reviewQueue.some(item =>
      !item || typeof item.skillId !== "string" || !skills.some(skill => skill.id === item.skillId) ||
      !Number.isInteger(item.seed) || item.seed < 0 || item.seed > 0xffffffff))) return null;
    return { ...session, sessionId: typeof session.sessionId === "string" ? session.sessionId : `${Date.now()}-${Math.random().toString(16).slice(2)}`, skills, work: migratedWork };
  } catch {
    return null;
  }
}

export function readSession(storageKey = SESSION_KEY): PracticeSession | null {
  try {
    return normalizePracticeSession(JSON.parse(window.localStorage.getItem(storageKey) ?? "null"));
  } catch {
    return null;
  }
}
