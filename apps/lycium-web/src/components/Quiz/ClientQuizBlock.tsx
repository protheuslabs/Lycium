import { buildQuizSubmission } from "./quizSubmission";
import { QuizAttemptView } from "./QuizAttemptView";
import { useCallback,useEffect,useMemo,useState } from "react";
import { createBrowserStorageRepository } from "@lycium/data-access";
import { useQuizEditor } from "./quizEditor";
import {
attemptSignature,
buildAttemptQuestions,
createAttemptOrder,
formatDuration,
secondsSince
} from "./quizAttempts";
import {
extractMaxAttempts,
extractPassPercentage,
extractQuestionsPerAttempt,
extractTimeLimit,
normalizeBoolean,
normalizePayload,
shouldShowAnswersFromPayload,
} from "./quizNormalization";
import { restoreQuizSession } from "./quizSession";
import type { AttemptHistoryItem } from "./quizTypes";
import { hostedSupabaseLearnerRecordsRepository } from "../../runtime/supabaseLearnerRecordsRepository";
const browserStorage = createBrowserStorageRepository();

import type { QuizBlockProps } from "./QuizBlock";

export function ClientQuizBlock({
  data,
  name,
  storageKey = name,
  courseId,
  courseVersion,
  authSession,
  isEditMode = false,
  onDataChange,
  onSubmissionChange,
  onProgressChange,
  onAttemptComplete,
}: QuizBlockProps) {
  const localStorageKey = authSession ? `${storageKey}::account:${authSession.userId}` : storageKey;
  const questionBank = useMemo(() => normalizePayload(data), [data]);
  const questionsPerAttempt = useMemo(
    () => extractQuestionsPerAttempt(data, questionBank.length),
    [data, questionBank.length],
  );
  const [initialSession] = useState(() => {
    try {
      return restoreQuizSession({
        isEditMode,
        questionBank,
        questionsPerAttempt,
        persistedProgress: browserStorage.readQuizProgress(localStorageKey, name),
        persistedMarkers: browserStorage.readQuizMarkers(localStorageKey, name),
      });
    } catch {
      return restoreQuizSession({ isEditMode, questionBank, questionsPerAttempt });
    }
  });
  const [attemptOrder, setAttemptOrder] = useState(initialSession.attemptOrder);
  const questionsWithTiming = useMemo(
    () =>
      buildAttemptQuestions(questionBank, attemptOrder).map((question) => ({
        ...question,
        timed: question.timed || normalizeBoolean(data.timed),
      })),
    [attemptOrder, data.timed, questionBank],
  );
  const isTimed = questionsWithTiming.some((question) => question.timed);
  const timerDuration = extractTimeLimit(data);
  const maxAttempts = extractMaxAttempts(data);
  const passPercentage = extractPassPercentage(data);
  const showAnswers = shouldShowAnswersFromPayload(data);
  const [selectedByQuestion, setSelectedByQuestion] = useState(initialSession.selectedByQuestion);
  const [submitted, setSubmitted] = useState(initialSession.submitted);
  const [questionCorrectness, setQuestionCorrectness] = useState(
    initialSession.questionCorrectness,
  );
  const [questionMarked, setQuestionMarked] = useState(initialSession.questionMarked);
  const [attemptCount, setAttemptCount] = useState(initialSession.attemptCount);
  const [attemptHistory, setAttemptHistory] = useState(initialSession.attemptHistory);
  const [reviewAttemptNumber, setReviewAttemptNumber] = useState(
    initialSession.reviewAttemptNumber,
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(initialSession.elapsedSeconds);
  const [startedAtMs, setStartedAtMs] = useState(initialSession.startedAtMs);
  const [attemptStarted, setAttemptStarted] = useState(initialSession.attemptStarted);
  const [unsureByQuestion, setUnsureByQuestion] = useState(initialSession.unsureByQuestion);
  const [questionView, setQuestionView] = useState(initialSession.questionView);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(initialSession.currentQuestionIndex);
  const [syncMessage, setSyncMessage] = useState("");

  useEffect(() => {
    if (isEditMode || !authSession || !courseId || !courseVersion || !hostedSupabaseLearnerRecordsRepository) return;
    let active = true;
    void hostedSupabaseLearnerRecordsRepository
      .listAssessmentAttempts(courseId, courseVersion, name, authSession.accessToken)
      .then((rows) => {
        if (!active || rows.length === 0) return;
        const remoteHistory = rows.map((row) => ({ ...row.response, attemptId: row.id })) as AttemptHistoryItem[];
        setAttemptHistory((current) => {
          const byId = new Map(current.map((attempt) => [attempt.attemptId ?? `${attempt.attemptNumber}:${attempt.submittedAt}`, attempt]));
          for (const attempt of remoteHistory) byId.set(attempt.attemptId ?? `${attempt.attemptNumber}:${attempt.submittedAt}`, attempt);
          return Array.from(byId.values()).sort((a, b) => a.attemptNumber - b.attemptNumber);
        });
        setAttemptCount((current) => Math.max(current, ...rows.map((row) => row.attempt_number)));
        if (initialSession.attemptHistory.length === 0) {
          const latest = rows[rows.length - 1]!;
          const item = { ...latest.response, attemptId: latest.id } as AttemptHistoryItem;
          setSubmitted(true);
          setAttemptStarted(true);
          setAttemptOrder(item.attemptOrder ?? []);
          setSelectedByQuestion(item.selectedByQuestion ?? []);
          setUnsureByQuestion(item.unsureByQuestion ?? []);
          setQuestionCorrectness(item.questionCorrectness ?? []);
          setElapsedSeconds(item.elapsedSeconds);
          setSyncMessage("Assessment history restored from your Lycium account.");
        }
      })
      .catch((error) => console.warn("Assessment history could not be restored:", error));
    return () => { active = false; };
  }, [authSession, courseId, courseVersion, initialSession.attemptHistory.length, isEditMode, name]);

  useEffect(() => {
    onSubmissionChange?.(name, initialSession.submitted);
  }, [initialSession, name, onSubmissionChange]);

  const handleSubmit = useCallback(() => {
    if (!attemptStarted) {
      return;
    }
    const {
      results, normalizedElapsedSeconds, scorePercentage, passed, correctCount,
      totalQuestions, nextAttemptCount, submittedAt, nextAttemptHistory,
    } = buildQuizSubmission({
      questionsWithTiming, selectedByQuestion, startedAtMs, timerDuration, passPercentage,
      attemptCount, attemptHistory, attemptOrder, unsureByQuestion,
    });

    setQuestionCorrectness(results);
    setSubmitted(true);
    setElapsedSeconds(normalizedElapsedSeconds);
    setAttemptCount(nextAttemptCount);
    setAttemptHistory(nextAttemptHistory);
    setQuestionView("all");
    setCurrentQuestionIndex(0);
    browserStorage.writeQuizProgress(localStorageKey, name, {
      startedAt: new Date(startedAtMs).toISOString(),
      submittedAt: new Date().toISOString(),
      submitted: true,
      attemptStarted: true,
      attemptCount: nextAttemptCount,
      attemptHistory: nextAttemptHistory,
      elapsedSeconds: normalizedElapsedSeconds,
      selectedByQuestion,
      unsureByQuestion,
      questionView: "all",
      currentQuestionIndex: 0,
      questionCorrectness: results,
      attemptOrder,
      attemptSignature: attemptSignature(attemptOrder),
    });
    onSubmissionChange?.(name, true);
    onProgressChange?.(name, {
      submitted: true,
      inProgress: false,
      timed: timerDuration !== null || isTimed,
      passed,
    });
    onAttemptComplete?.({ score: correctCount, maxScore: totalQuestions, scorePercentage, correctCount, totalQuestions, submittedAt });
    const latestAttempt = nextAttemptHistory[nextAttemptHistory.length - 1]!;
    if (authSession && courseId && courseVersion && hostedSupabaseLearnerRecordsRepository) {
      void hostedSupabaseLearnerRecordsRepository.saveAssessmentAttempt({
        id: latestAttempt.attemptId!,
        course_id: courseId,
        course_version: courseVersion,
        activity_id: name,
        attempt_number: nextAttemptCount,
        score: correctCount,
        max_score: totalQuestions,
        score_percent: scorePercentage,
        response: latestAttempt,
        submitted_at: latestAttempt.submittedAt,
      }, authSession.accessToken).then(() => setSyncMessage("Self-study attempt saved to your Lycium account."))
        .catch((error) => { console.warn("Assessment attempt could not be synced:", error); setSyncMessage("This result is saved on this device; account sync is unavailable."); });
    } else {
      setSyncMessage("Self-study result saved on this device. It is not an independently verified academic result.");
    }
  }, [
    attemptCount,
    attemptHistory,
    attemptOrder,
    attemptStarted,
    isTimed,
    name,
    onProgressChange,
    onAttemptComplete,
    onSubmissionChange,
    passPercentage,
    questionsWithTiming,
    selectedByQuestion,
    unsureByQuestion,
    startedAtMs,
    localStorageKey,
    authSession,
    courseId,
    courseVersion,
    timerDuration,
  ]);

  useEffect(() => {
    if (isEditMode || submitted || !attemptStarted) {
      return;
    }

    const interval = setInterval(() => {
      const elapsed = secondsSince(startedAtMs);
      const next = timerDuration !== null ? Math.min(elapsed, timerDuration) : elapsed;
      setElapsedSeconds(next);
      if (timerDuration !== null && next >= timerDuration) {
        clearInterval(interval);
        handleSubmit();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [attemptStarted, handleSubmit, isEditMode, startedAtMs, submitted, timerDuration]);

  const allQuestionsAnswered = questionsWithTiming.every(
    (_, idx) => (selectedByQuestion[idx] ?? []).length > 0 || unsureByQuestion[idx] === true,
  );
  const attemptLimitReached = maxAttempts !== null && attemptCount >= maxAttempts;
  const canTryAgain = submitted && !attemptLimitReached;
  const canSubmit =
    !isEditMode && attemptStarted && !submitted && !attemptLimitReached && allQuestionsAnswered;
  const currentAttempt = submitted || attemptLimitReached ? attemptCount : attemptCount + 1;
  const attemptsLabel = maxAttempts === null ? `${currentAttempt} · Unlimited attempts` : `${currentAttempt}/${maxAttempts}`;
  const timeLabel = timerDuration === null ? `Elapsed ${formatDuration(elapsedSeconds)}` : `${formatDuration(elapsedSeconds)}/${formatDuration(timerDuration)}`;
  const hasQuizProgress =
    attemptStarted ||
    selectedByQuestion.some((selection) => selection.length > 0) ||
    unsureByQuestion.some(Boolean) ||
    attemptHistory.length > 0;
  const isQuizInProgress = !submitted && hasQuizProgress;
  const reviewAttempt = attemptHistory.find(
    (attempt) => attempt.attemptNumber === reviewAttemptNumber,
  );
  const displayedQuestions = reviewAttempt?.attemptOrder
    ? buildAttemptQuestions(questionBank, reviewAttempt.attemptOrder)
    : questionsWithTiming;
  const displayedSelectedByQuestion = reviewAttempt?.selectedByQuestion ?? selectedByQuestion;
  const displayedQuestionCorrectness = reviewAttempt?.questionCorrectness ?? questionCorrectness;
  const displayedUnsureByQuestion = reviewAttempt?.unsureByQuestion ?? unsureByQuestion;
  const isReviewingPastAttempt = Boolean(reviewAttempt);
  const displayedAttemptNumber = reviewAttempt?.attemptNumber ?? attemptCount;
  const shouldRevealAnswers =
    (submitted || isReviewingPastAttempt) &&
    (showAnswers || (maxAttempts !== null && displayedAttemptNumber >= maxAttempts));
  const historicalAttempts = submitted ? attemptHistory.slice(0, -1) : attemptHistory;
  const currentAttemptResult = submitted ? attemptHistory[attemptHistory.length - 1] : null;
  const currentAttemptPassed = Boolean(
    currentAttemptResult &&
      (passPercentage === null || currentAttemptResult.scorePercentage >= passPercentage),
  );

  const {
    addAnswer,
    deleteAnswer,
    deleteQuestion,
    editAnswer,
    editQuestion,
    editorDisplayedQuestions,
    promptAddQuestion,
    setCorrectAnswer,
    toggleQuestionMultiple,
    updateQuizData,
  } = useQuizEditor({ data, questionBank, onDataChange });
  const activeDisplayedQuestions = isEditMode ? editorDisplayedQuestions : displayedQuestions;
  const plannedQuestionCount =
    activeDisplayedQuestions.length || questionsPerAttempt || questionBank.length;
  const answeredCount = displayedSelectedByQuestion.filter((selection) => selection.length > 0).length;
  const unsureCount = unsureByQuestion.filter(Boolean).length;
  const displayedResult = reviewAttempt ?? currentAttemptResult;
  const shouldShowAttemptStart =
    !isEditMode && !submitted && !attemptStarted && !isReviewingPastAttempt;
  const shouldShowTopNextAttempt = submitted && canTryAgain && !isReviewingPastAttempt;

  useEffect(() => {
    onProgressChange?.(name, {
      submitted,
      inProgress: isQuizInProgress,
      timed: timerDuration !== null || isTimed,
      passed: currentAttemptPassed,
    });
  }, [
    currentAttemptPassed,
    isQuizInProgress,
    isTimed,
    name,
    onProgressChange,
    submitted,
    timerDuration,
  ]);

  const toggleQuestionMarker = (questionIndex: number) => {
    setQuestionMarked((prev) => {
      const nextState = [...prev];
      nextState[questionIndex] = !nextState[questionIndex];
      browserStorage.writeQuizMarkers(localStorageKey, name, nextState);
      return nextState;
    });
  };

  const handleOptionSelect = (questionIndex: number, optionIndex: number, multiple: boolean) => {
    if (!attemptStarted || submitted || isReviewingPastAttempt) {
      return;
    }

    const nextState = selectedByQuestion.map((selection) => [...selection]);
    const nextUnsure = [...unsureByQuestion];
    nextUnsure[questionIndex] = false;
    const selected = nextState[questionIndex] ?? [];
    if (multiple) {
      nextState[questionIndex] = selected.includes(optionIndex)
        ? selected.filter((item) => item !== optionIndex)
        : [...selected, optionIndex];
    } else {
      nextState[questionIndex] = [optionIndex];
    }
    setSelectedByQuestion(nextState);
    setUnsureByQuestion(nextUnsure);
    browserStorage.writeQuizProgress(localStorageKey, name, {
      startedAt: new Date(startedAtMs).toISOString(),
      attemptCount,
      attemptHistory,
      submitted: false,
      attemptStarted: true,
      attemptOrder,
      attemptSignature: attemptSignature(attemptOrder),
      selectedByQuestion: nextState,
      unsureByQuestion: nextUnsure,
      questionView,
      currentQuestionIndex,
    });
  };

  const handleUnsure = (questionIndex: number) => {
    if (!attemptStarted || submitted || isReviewingPastAttempt) return;
    const nextUnsure = [...unsureByQuestion];
    nextUnsure[questionIndex] = !nextUnsure[questionIndex];
    const nextSelections = selectedByQuestion.map((selection) => [...selection]);
    if (nextUnsure[questionIndex]) nextSelections[questionIndex] = [];
    setUnsureByQuestion(nextUnsure);
    setSelectedByQuestion(nextSelections);
    browserStorage.writeQuizProgress(localStorageKey, name, {
      startedAt: new Date(startedAtMs).toISOString(), attemptCount, attemptHistory,
      submitted: false, attemptStarted: true, attemptOrder,
      attemptSignature: attemptSignature(attemptOrder), selectedByQuestion: nextSelections,
      unsureByQuestion: nextUnsure, questionView, currentQuestionIndex,
    });
  };

  const persistAttemptView = (nextView: "single" | "all", nextIndex: number) => {
    browserStorage.writeQuizProgress(localStorageKey, name, {
      startedAt: new Date(startedAtMs).toISOString(), attemptCount, attemptHistory,
      submitted: false, attemptStarted: true, attemptOrder,
      attemptSignature: attemptSignature(attemptOrder), selectedByQuestion,
      unsureByQuestion, questionView: nextView, currentQuestionIndex: nextIndex,
    });
  };

  const handleBeginAttempt = () => {
    if (attemptLimitReached || questionBank.length === 0) {
      return;
    }
    const previousAttempt =
      attemptHistory.length > 0 ? attemptHistory[attemptHistory.length - 1] : null;
    const previousAttemptSignature =
      attemptOrder.length > 0
        ? attemptSignature(attemptOrder)
        : previousAttempt?.attemptOrder
          ? attemptSignature(previousAttempt.attemptOrder)
          : null;
    const nextAttemptOrder = createAttemptOrder(
      questionBank,
      questionsPerAttempt,
      previousAttemptSignature,
    );
    setAttemptStarted(true);
    setSubmitted(false);
    setQuestionCorrectness([]);
    setReviewAttemptNumber(null);
    setAttemptOrder(nextAttemptOrder);
    setSelectedByQuestion(nextAttemptOrder.map(() => []));
    setUnsureByQuestion(nextAttemptOrder.map(() => false));
    setCurrentQuestionIndex(0);
    setQuestionMarked(Array(nextAttemptOrder.length).fill(false));
    const nextStartedAtMs = Date.now();
    setStartedAtMs(nextStartedAtMs);
    setElapsedSeconds(0);
    browserStorage.removeQuizMarkers(localStorageKey, name);
    browserStorage.writeQuizProgress(localStorageKey, name, {
      startedAt: new Date(nextStartedAtMs).toISOString(),
      attemptCount,
      attemptHistory,
      submitted: false,
      attemptStarted: true,
      attemptOrder: nextAttemptOrder,
      attemptSignature: attemptSignature(nextAttemptOrder),
      previousAttemptSignature: previousAttemptSignature ?? undefined,
      unsureByQuestion: nextAttemptOrder.map(() => false),
      questionView,
      currentQuestionIndex: 0,
    });
    onSubmissionChange?.(name, false);
  };

  const handlePrimaryButton = () => {
    if (isReviewingPastAttempt) {
      setReviewAttemptNumber(null);
      return;
    }

    if (submitted) {
      if (canTryAgain) {
        handleBeginAttempt();
      }
      return;
    }

    if (canSubmit) {
      handleSubmit();
    }
  };

  if (questionBank.length === 0) {
    return (
      <div className="quiz-block">
        <p className="quiz-result quiz-incorrect">No quiz questions were found in this block.</p>
      </div>
    );
  }

  return <QuizAttemptView
    name={name}
    historicalAttempts={historicalAttempts}
    currentAttemptResult={currentAttemptResult}
    reviewAttemptNumber={reviewAttemptNumber}
    maxAttempts={maxAttempts}
    passPercentage={passPercentage}
    timerDuration={timerDuration}
    attemptsLabel={attemptsLabel}
    timeLabel={timeLabel}
    isReviewingPastAttempt={isReviewingPastAttempt}
    plannedQuestionCount={plannedQuestionCount}
    isEditMode={isEditMode}
    updateQuizData={updateQuizData}
    data={data}
    setReviewAttemptNumber={setReviewAttemptNumber}
    displayedResult={displayedResult}
    syncMessage={syncMessage}
    attemptStarted={attemptStarted}
    submitted={submitted}
    answeredCount={answeredCount}
    unsureCount={unsureCount}
    activeDisplayedQuestions={activeDisplayedQuestions}
    questionView={questionView}
    setQuestionView={setQuestionView}
    persistAttemptView={persistAttemptView}
    currentQuestionIndex={currentQuestionIndex}
    shouldShowTopNextAttempt={shouldShowTopNextAttempt}
    handleBeginAttempt={handleBeginAttempt}
    attemptCount={attemptCount}
    shouldShowAttemptStart={shouldShowAttemptStart}
    attemptLimitReached={attemptLimitReached}
    displayedSelectedByQuestion={displayedSelectedByQuestion}
    displayedQuestionCorrectness={displayedQuestionCorrectness}
    questionMarked={questionMarked}
    shouldRevealAnswers={shouldRevealAnswers}
    displayedUnsureByQuestion={displayedUnsureByQuestion}
    handleUnsure={handleUnsure}
    toggleQuestionMarker={toggleQuestionMarker}
    handleOptionSelect={handleOptionSelect}
    editQuestion={editQuestion}
    deleteQuestion={deleteQuestion}
    promptAddQuestion={promptAddQuestion}
    editAnswer={editAnswer}
    deleteAnswer={deleteAnswer}
    addAnswer={addAnswer}
    toggleQuestionMultiple={toggleQuestionMultiple}
    setCorrectAnswer={setCorrectAnswer}
    setCurrentQuestionIndex={setCurrentQuestionIndex}
    handlePrimaryButton={handlePrimaryButton}
    canSubmit={canSubmit}
    canTryAgain={canTryAgain}
  />;
}
