import { areSelectionsCorrect,secondsSince } from "./quizAttempts";
import type { AttemptHistoryItem,NormalizedQuestion } from "./quizTypes";

export function buildQuizSubmission({
  questionsWithTiming, selectedByQuestion, startedAtMs, timerDuration, passPercentage,
  attemptCount, attemptHistory, attemptOrder, unsureByQuestion,
}: {
  questionsWithTiming: NormalizedQuestion[];
  selectedByQuestion: number[][];
  startedAtMs: number;
  timerDuration: number | null;
  passPercentage: number | null;
  attemptCount: number;
  attemptHistory: AttemptHistoryItem[];
  attemptOrder: NonNullable<AttemptHistoryItem["attemptOrder"]>;
  unsureByQuestion: boolean[];
}) {
    const results = questionsWithTiming.map((question, idx) => {
      const selected = selectedByQuestion[idx] ?? [];
      return areSelectionsCorrect(question.correctAnswers, selected);
    });
    const finalElapsedSeconds = secondsSince(startedAtMs);
    const normalizedElapsedSeconds =
      timerDuration === null ? finalElapsedSeconds : Math.min(finalElapsedSeconds, timerDuration);
    const scorePercentage =
      questionsWithTiming.length > 0
        ? (results.filter(Boolean).length / questionsWithTiming.length) * 100
        : 0;
    const passed = passPercentage === null || scorePercentage >= passPercentage;
    const correctCount = results.filter(Boolean).length;
    const totalQuestions = questionsWithTiming.length;
    const nextAttemptCount = attemptCount + 1;
    const submittedAt = new Date().toISOString();
    const nextAttemptHistory = [
      ...attemptHistory,
      {
        attemptId: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        attemptNumber: nextAttemptCount,
        elapsedSeconds: normalizedElapsedSeconds,
        scorePercentage,
        correctCount,
        totalQuestions,
        submittedAt,
        attemptOrder,
        selectedByQuestion,
        unsureByQuestion,
        questionCorrectness: results,
      },
    ];

  return { results, normalizedElapsedSeconds, scorePercentage, passed, correctCount, totalQuestions, nextAttemptCount, submittedAt, nextAttemptHistory };
}
