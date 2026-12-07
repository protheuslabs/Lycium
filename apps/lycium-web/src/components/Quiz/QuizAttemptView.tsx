import QuizMetaRows from "./QuizMetaRows";
import QuizQuestionList from "./QuizQuestionList";
import QuizAttemptFeedback from "./QuizAttemptFeedback";
import {
formatDuration
} from "./quizAttempts";
import type { AttemptHistoryItem,QuizPayload } from "./quizTypes";

export function QuizAttemptView({
  name,
  historicalAttempts,
  currentAttemptResult,
  reviewAttemptNumber,
  maxAttempts,
  passPercentage,
  timerDuration,
  attemptsLabel,
  timeLabel,
  isReviewingPastAttempt,
  plannedQuestionCount,
  isEditMode,
  updateQuizData,
  data,
  setReviewAttemptNumber,
  displayedResult,
  syncMessage,
  attemptStarted,
  submitted,
  answeredCount,
  unsureCount,
  activeDisplayedQuestions,
  questionView,
  setQuestionView,
  persistAttemptView,
  currentQuestionIndex,
  shouldShowTopNextAttempt,
  handleBeginAttempt,
  attemptCount,
  shouldShowAttemptStart,
  attemptLimitReached,
  displayedSelectedByQuestion,
  displayedQuestionCorrectness,
  questionMarked,
  shouldRevealAnswers,
  displayedUnsureByQuestion,
  handleUnsure,
  toggleQuestionMarker,
  handleOptionSelect,
  editQuestion,
  deleteQuestion,
  promptAddQuestion,
  editAnswer,
  deleteAnswer,
  addAnswer,
  toggleQuestionMultiple,
  setCorrectAnswer,
  setCurrentQuestionIndex,
  handlePrimaryButton,
  canSubmit,
  canTryAgain,
}: {
  name: string;
  historicalAttempts: AttemptHistoryItem[];
  currentAttemptResult: AttemptHistoryItem | null;
  reviewAttemptNumber: number | null;
  maxAttempts: number | null;
  passPercentage: number | null;
  timerDuration: number | null;
  attemptsLabel: string;
  timeLabel: string;
  isReviewingPastAttempt: boolean;
  plannedQuestionCount: number;
  isEditMode: boolean;
  updateQuizData: (nextData: QuizPayload) => void | undefined;
  data: QuizPayload;
  setReviewAttemptNumber: import("react").Dispatch<import("react").SetStateAction<number | null>>;
  displayedResult: AttemptHistoryItem | null;
  syncMessage: string;
  attemptStarted: boolean;
  submitted: boolean;
  answeredCount: number;
  unsureCount: number;
  activeDisplayedQuestions: import("./quizTypes").NormalizedQuestion[];
  questionView: "single" | "all";
  setQuestionView: import("react").Dispatch<import("react").SetStateAction<"single" | "all">>;
  persistAttemptView: (nextView: "single" | "all", nextIndex: number) => void;
  currentQuestionIndex: number;
  shouldShowTopNextAttempt: boolean;
  handleBeginAttempt: () => void;
  attemptCount: number;
  shouldShowAttemptStart: boolean;
  attemptLimitReached: boolean;
  displayedSelectedByQuestion: number[][];
  displayedQuestionCorrectness: boolean[];
  questionMarked: boolean[];
  shouldRevealAnswers: boolean;
  displayedUnsureByQuestion: boolean[];
  handleUnsure: (questionIndex: number) => void;
  toggleQuestionMarker: (questionIndex: number) => void;
  handleOptionSelect: (questionIndex: number, optionIndex: number, multiple: boolean) => void;
  editQuestion: (questionIndex: number, question: string) => void;
  deleteQuestion: (questionIndex: number) => void;
  promptAddQuestion: () => void;
  editAnswer: (questionIndex: number, answerIndex: number, value: string) => void;
  deleteAnswer: (questionIndex: number, answerIndex: number) => void;
  addAnswer: (questionIndex: number) => void;
  toggleQuestionMultiple: (questionIndex: number, isMultiple: boolean) => void;
  setCorrectAnswer: (questionIndex: number, optionIndex: number, isMultiple: boolean) => void;
  setCurrentQuestionIndex: import("react").Dispatch<import("react").SetStateAction<number>>;
  handlePrimaryButton: () => void;
  canSubmit: boolean;
  canTryAgain: boolean;
}) {
  return (
    <div className="quiz-block">
      <QuizMetaRows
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
        displayedQuestionCount={plannedQuestionCount}
        isEditMode={isEditMode}
        onMaxAttemptsChange={(value) => updateQuizData({ ...data, maxAttempts: value })}
        onTimeLimitChange={(value) => updateQuizData({ ...data, timeLimit: value })}
        onPassPercentageChange={(value) => updateQuizData({ ...data, passPercentage: value })}
        onReviewAttemptChange={setReviewAttemptNumber}
      />

      {!isEditMode && displayedResult && <QuizAttemptFeedback attempt={displayedResult} passPercentage={passPercentage} />}
      {!isEditMode && syncMessage && <p className="quiz-sync-status" role="status">{syncMessage}</p>}
      {!isEditMode && attemptStarted && !submitted && !isReviewingPastAttempt && (
        <div className="quiz-answer-progress" role="status">
          <span>{answeredCount} of {plannedQuestionCount} answered{unsureCount ? ` · ${unsureCount} unsure` : ""}</span>
          <progress value={answeredCount} max={Math.max(1, plannedQuestionCount)} aria-label="Questions answered" />
        </div>
      )}

      {!isEditMode && attemptStarted && !submitted && !isReviewingPastAttempt && activeDisplayedQuestions.length > 1 && (
        <div className="quiz-view-controls">
          <div role="group" aria-label="Question layout">
            <button type="button" aria-pressed={questionView === "single"} onClick={() => { setQuestionView("single"); persistAttemptView("single", currentQuestionIndex); }}>One at a time</button>
            <button type="button" aria-pressed={questionView === "all"} onClick={() => { setQuestionView("all"); persistAttemptView("all", currentQuestionIndex); }}>All questions</button>
          </div>
          {questionView === "single" && <span>Question {currentQuestionIndex + 1} of {activeDisplayedQuestions.length}</span>}
        </div>
      )}

      {shouldShowTopNextAttempt && (
        <div className="quiz-actions quiz-actions--next-attempt">
          <button type="button" className="quiz-button" onClick={handleBeginAttempt}>
            {`Begin attempt #${attemptCount + 1}`}
          </button>
        </div>
      )}

      {shouldShowAttemptStart ? (
        <div className="quiz-start-panel">
          <p>{plannedQuestionCount} {plannedQuestionCount === 1 ? "question" : "questions"} · {timerDuration === null ? "No time limit" : `${formatDuration(timerDuration)} time limit`}</p>
          <button
            type="button"
            className="quiz-button"
            disabled={attemptLimitReached}
            onClick={handleBeginAttempt}
          >
            {attemptLimitReached ? "Attempts used" : `Begin attempt #${attemptCount + 1}`}
          </button>
        </div>
      ) : (
        <QuizQuestionList
          name={name}
          questions={activeDisplayedQuestions}
          selectedByQuestion={displayedSelectedByQuestion}
          questionCorrectness={displayedQuestionCorrectness}
          questionMarked={questionMarked}
          hasMultipleQuestions={activeDisplayedQuestions.length > 1}
          submitted={submitted}
          isEditMode={isEditMode}
          isReviewingPastAttempt={isReviewingPastAttempt}
          shouldRevealAnswers={shouldRevealAnswers}
          questionView={questionView}
          currentQuestionIndex={currentQuestionIndex}
          unsureByQuestion={displayedUnsureByQuestion}
          onUnsure={handleUnsure}
          onToggleQuestionMarker={toggleQuestionMarker}
          onOptionSelect={handleOptionSelect}
          onQuestionEdit={(questionIndex, prompt) => editQuestion(questionIndex, prompt)}
          onQuestionDelete={deleteQuestion}
          onQuestionAdd={promptAddQuestion}
          onAnswerEdit={editAnswer}
          onAnswerDelete={deleteAnswer}
          onAnswerAdd={addAnswer}
          onQuestionMultipleChange={toggleQuestionMultiple}
          onCorrectAnswerChange={setCorrectAnswer}
        />
      )}

      {!isEditMode && attemptStarted && !submitted && !isReviewingPastAttempt && questionView === "single" && activeDisplayedQuestions.length > 1 && (
        <div className="quiz-question-navigation" aria-label="Question navigation">
          <button type="button" disabled={currentQuestionIndex === 0} onClick={() => { const index = currentQuestionIndex - 1; setCurrentQuestionIndex(index); persistAttemptView("single", index); }}>Previous question</button>
          <button type="button" disabled={currentQuestionIndex === activeDisplayedQuestions.length - 1} onClick={() => { const index = currentQuestionIndex + 1; setCurrentQuestionIndex(index); persistAttemptView("single", index); }}>Next question</button>
        </div>
      )}

      {!shouldShowAttemptStart && !shouldShowTopNextAttempt && (
        <div className="quiz-actions">
          <button
            type="button"
            className="quiz-button"
            onClick={handlePrimaryButton}
            disabled={isEditMode || (!isReviewingPastAttempt && !canSubmit && !canTryAgain)}
          >
            {isReviewingPastAttempt
              ? "Back to current attempt"
              : submitted
                ? canTryAgain
                  ? `Begin attempt #${attemptCount + 1}`
                  : "Attempts used"
                : "Submit"}
          </button>
        </div>
      )}
    </div>
  );
}
