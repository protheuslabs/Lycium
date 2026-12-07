import { useClientMounted } from "../../hooks/useClientMounted";
import { ClientQuizBlock } from "./ClientQuizBlock";
import type { QuizPayload } from "./quizTypes";
import type { SupabaseCourseSession } from "../../courseTypes";

export type QuizBlockProps = {
  data: QuizPayload;
  name: string;
  storageKey?: string;
  courseId?: string;
  courseVersion?: number;
  authSession?: SupabaseCourseSession | null;
  isEditMode?: boolean;
  onDataChange?: (data: QuizPayload) => void;
  onSubmissionChange?: (quizKey: string, submitted: boolean) => void;
  onProgressChange?: (
    quizKey: string,
    status: {
      submitted: boolean;
      inProgress: boolean;
      timed: boolean;
      passed: boolean;
    },
  ) => void;
  onAttemptComplete?: (result: { score: number; maxScore: number; scorePercentage: number; correctCount: number; totalQuestions: number; submittedAt: string }) => void;
};

export default function QuizBlock(props: QuizBlockProps) {
  const isClientMounted = useClientMounted();
  if (!isClientMounted) {
    return <div className="quiz-block" />;
  }

  const sessionKey = `${props.storageKey ?? props.name}:${props.authSession?.userId ?? "anonymous"}:${props.name}:${props.isEditMode === true}:${JSON.stringify(props.data)}`;
  return <ClientQuizBlock key={sessionKey} {...props} />;
}
