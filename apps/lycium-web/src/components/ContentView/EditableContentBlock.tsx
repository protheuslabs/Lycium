import { EditableConceptCard } from "./EditableConceptCard";
import type { ReactNode } from "react";
import QuizBlock from "../Quiz/QuizBlock";
import VideoBlock from "../Video/VideoBlock";
import ConceptCardStack from "./ConceptCardStack";
import { DeleteBlockButton,EditPencilButton,promptForDeleteConfirmation,promptForText } from "./CourseEditControls";
import ProjectBlock from "./ProjectBlock";
import CourseEmbeddedActivity from "./CourseEmbeddedActivity";
import CourseSlideshowEmbed from "./CourseSlideshowEmbed";
import CourseAssessmentEmbed from "./CourseAssessmentEmbed";
import type {
ContentBlock,
ProjectSubmissionStatusHandler,
QuizProgressStatusHandler,
QuizSubmissionStatusHandler,
SourceRecord,
} from "./contentViewTypes";
import type { CourseSourceIndex } from "./sourceCitationUtils";
import type { SupabaseCourseSession } from "../../courseTypes";
import { getSourcesByIds,getVideoClip,getImageUrl,getImageAlt,imageCreditLine,stringItems,workedExampleAnswer,workedExampleCheckItems,workedExampleSteps,equationBlockLines,blockCitationIndex,BlockCitationBadge,WorkedExampleList,renderCitationText } from "./EditableContentBlockHelpers";


type EditableContentBlockProps = {
  block: ContentBlock;
  blockIndex: number;
  courseKey: string;
  courseVersion?: number;
  authSession: SupabaseCourseSession | null;
  sources: SourceRecord[];
  courseSourceIndex: CourseSourceIndex;
  sectionId: string;
  isEditMode: boolean;
  onBlockChange?: (sectionId: string, blockIndex: number, block: ContentBlock) => void;
  onBlockDelete?: (sectionId: string, blockIndex: number) => void;
  onCitationClick?: (citationIndex: number) => void;
  onMissingCitationClick?: () => void;
  onQuizSubmissionChange: QuizSubmissionStatusHandler;
  onQuizProgressChange: QuizProgressStatusHandler;
  onProjectSubmissionChange: ProjectSubmissionStatusHandler;
};

export default function EditableContentBlock({
  block,
  blockIndex,
  courseKey,
  courseVersion,
  authSession,
  sources,
  courseSourceIndex,
  sectionId,
  isEditMode,
  onBlockChange,
  onBlockDelete,
  onCitationClick,
  onMissingCitationClick,
  onQuizSubmissionChange,
  onQuizProgressChange,
  onProjectSubmissionChange,
}: EditableContentBlockProps) {
  const blockSources = getSourcesByIds(block.sourceIds, sources);
  const citationIndex = blockCitationIndex(block.sourceIds, courseSourceIndex);
  const updateBlock = (nextBlock: ContentBlock) => onBlockChange?.(sectionId, blockIndex, nextBlock);
  const deleteAction = (
    <DeleteBlockButton
      label="Delete block"
      onClick={() => promptForDeleteConfirmation(() => onBlockDelete?.(sectionId, blockIndex))}
    />
  );
  const blockCitation = (
    <BlockCitationBadge
      citationIndex={citationIndex}
      onCitationClick={onCitationClick}
      onMissingCitationClick={onMissingCitationClick}
    />
  );
  const editShell = (children: ReactNode, actions?: ReactNode, showTrailingCitation = true) => (
    <div className={`editable-block-shell ${isEditMode ? "editable-block-shell--active" : ""}`}>
      {isEditMode && <div className="content-block-delete-row">{deleteAction}</div>}
      {isEditMode && (
        <div className="content-block-edit-actions">
          {actions}
        </div>
      )}
      {children}
      {showTrailingCitation && blockCitation}
    </div>
  );

  switch (block.type) {
    case "text": {
      const bodyField = block.value !== undefined ? "value" : "text";
      const bodyValue = block.value ?? block.text;
      return editShell(
        <div className="text-block">
          {block.heading && (
            <h3 className="course-editable-line">
              <span className="course-editable-line-content">
                {renderCitationText(block.heading, onCitationClick)}
                {!bodyValue && blockCitation}
              </span>
              {isEditMode && (
                <EditPencilButton
                  label="Edit text heading"
                  onClick={() => promptForText("Edit text heading", block.heading, (heading) => updateBlock({ ...block, heading }))}
                />
              )}
            </h3>
          )}
          {bodyValue && (
            <p className="course-editable-line">
              <span className="course-editable-line-content">
                {renderCitationText(bodyValue, onCitationClick)}
                {blockCitation}
              </span>
              {isEditMode && (
                <EditPencilButton
                  label="Edit text block"
                  onClick={() => promptForText("Edit text block", bodyValue, (value) => updateBlock({ ...block, [bodyField]: value }))}
                />
              )}
            </p>
          )}
        </div>,
        undefined,
        false,
      );
    }

    case "conceptCards":
    case "concept_cards":
      return (
        <ConceptCardStack
          block={block}
          citation={blockCitation}
          isEditMode={isEditMode}
          onBlockChange={updateBlock}
          onBlockDelete={() => promptForDeleteConfirmation(() => onBlockDelete?.(sectionId, blockIndex))}
        />
      );

    case "conceptCard":
    case "concept_card":
      return editShell(
        <EditableConceptCard block={block} blockCitation={blockCitation} isEditMode={isEditMode} updateBlock={updateBlock} />,
        undefined,
        false,
      );

    case "heading": {
      const heading = block.title ?? block.heading ?? block.value ?? block.text ?? "Heading title";
      return editShell(
        <h3 className="course-editable-line content-heading-block">
          <span className="course-editable-line-content">
            {renderCitationText(heading, onCitationClick)}
            {blockCitation}
          </span>
          {isEditMode && (
            <EditPencilButton
              label="Edit heading"
              onClick={() => promptForText("Edit heading", heading, (title) => updateBlock({ ...block, title }))}
            />
          )}
        </h3>,
        undefined,
        false,
      );
    }

    case "equation":
    case "equationBlock":
    case "equation_block": {
      const title = block.title ?? block.heading ?? "";
      const lines = equationBlockLines(block);
      const caption = block.caption ?? block.description ?? "";

      return editShell(
        <figure className="equation-block">
          {title && (
            <figcaption className="equation-block-title course-editable-line">
              <span className="course-editable-line-content">{renderCitationText(title, onCitationClick)}</span>
              {isEditMode && (
                <EditPencilButton
                  label="Edit equation title"
                  onClick={() => promptForText("Edit equation title", title, (nextTitle) => updateBlock({ ...block, title: nextTitle }))}
                />
              )}
            </figcaption>
          )}
          <div className="equation-block-lines" aria-label={title || "Equation"}>
            {(lines.length > 0 ? lines : ["equation = value"]).map((equation, equationIndex) => (
              <code key={`${equationIndex}-${equation}`}>{equation}</code>
            ))}
          </div>
          {caption && (
            <figcaption className="equation-block-caption course-editable-line">
              <span className="course-editable-line-content">{renderCitationText(caption, onCitationClick)}</span>
              {isEditMode && (
                <EditPencilButton
                  label="Edit equation caption"
                  onClick={() => promptForText("Edit equation caption", caption, (nextCaption) => updateBlock({ ...block, caption: nextCaption }))}
                />
              )}
            </figcaption>
          )}
        </figure>,
        <EditPencilButton
          label="Edit equation lines"
          onClick={() => promptForText("Edit equation lines", lines.join("\n"), (value) => updateBlock({
            ...block,
            equations: value
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean),
          }))}
        />,
      );
    }

    case "workedExample":
    case "worked_example": {
      const title = block.title ?? block.heading ?? "Worked example";
      const problem = block.problem ?? block.value ?? block.text ?? "";
      const given = stringItems(block.given);
      const find = stringItems(block.find);
      const steps = workedExampleSteps(block);
      const answer = workedExampleAnswer(block);
      const checks = workedExampleCheckItems(block);

      return editShell(
        <article className="worked-example-block">
          <div className="worked-example-header course-editable-line">
            <h3 className="course-editable-line-content">
              {renderCitationText(title, onCitationClick)}
              {!problem && blockCitation}
            </h3>
            {isEditMode && (
              <EditPencilButton
                label="Edit worked example title"
                onClick={() => promptForText("Edit worked example title", title, (nextTitle) => updateBlock({ ...block, title: nextTitle }))}
              />
            )}
          </div>

          {problem && (
            <div className="worked-example-section">
              <h4>Problem</h4>
              <p className="course-editable-line">
                <span className="course-editable-line-content">
                  {renderCitationText(problem, onCitationClick)}
                </span>
                {isEditMode && (
                  <EditPencilButton
                    label="Edit worked example problem"
                    onClick={() => promptForText("Edit worked example problem", problem, (nextProblem) => updateBlock({ ...block, problem: nextProblem }))}
                  />
                )}
              </p>
            </div>
          )}

          {(given.length > 0 || find.length > 0) && (
            <div className="worked-example-two-column">
              {given.length > 0 && <WorkedExampleList title="Given" items={given} onCitationClick={onCitationClick} />}
              {find.length > 0 && <WorkedExampleList title="Find" items={find} onCitationClick={onCitationClick} />}
            </div>
          )}

          {steps.length > 0 && (
            <div className="worked-example-section">
              <h4>Solution</h4>
              <ol className="worked-example-steps">
                {steps.map((step, stepIndex) => {
                  const equations = [
                    ...(typeof step.equation === "string" && step.equation.trim() ? [step.equation.trim()] : []),
                    ...stringItems(step.equations),
                  ];
                  return (
                    <li key={`${stepIndex}-${step.explanation ?? equations.join("|")}`}>
                      {step.explanation && <p>{renderCitationText(step.explanation, onCitationClick)}</p>}
                      {equations.length > 0 && (
                        <div className="worked-example-equations" aria-label={`Equation step ${stepIndex + 1}`}>
                          {equations.map((equation, equationIndex) => (
                            <code key={`${equationIndex}-${equation}`}>{equation}</code>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {answer && (
            <div className="worked-example-answer">
              <h4>Answer</h4>
              <p>{renderCitationText(answer, onCitationClick)}</p>
            </div>
          )}

          {checks.length > 0 && <WorkedExampleList title="Check" items={checks} onCitationClick={onCitationClick} />}
        </article>,
        <>
          <EditPencilButton
            label="Edit worked example title"
            onClick={() => promptForText("Edit worked example title", title, (nextTitle) => updateBlock({ ...block, title: nextTitle }))}
          />
          <EditPencilButton
            label="Edit worked example answer"
            onClick={() => promptForText("Edit worked example answer", answer, (workedAnswer) => updateBlock({ ...block, workedAnswer }))}
          />
        </>,
      );
    }

    case "image":
    case "visual": {
      const imageUrl = getImageUrl(block, blockSources);
      const imageAlt = getImageAlt(block, blockSources);
      const imageCaption = block.caption ?? block.description ?? "";
      const creditLine = imageCreditLine(block);

      return editShell(
        <figure className="image-block">
          {imageUrl ? (
            <img src={imageUrl} alt={imageAlt} loading="lazy" />
          ) : (
            <div className="image-block-placeholder">Image source unavailable.</div>
          )}
          {imageCaption || creditLine ? (
            <figcaption>
              {imageCaption && <span>{imageCaption}</span>}
              {creditLine && <small>{creditLine}</small>}
              {blockCitation}
            </figcaption>
          ) : (
            <div className="image-block-citation-row">{blockCitation}</div>
          )}
        </figure>,
        <>
          <EditPencilButton
            label="Edit image URL"
            onClick={() => promptForText("Edit image URL", imageUrl, (url) => updateBlock({ ...block, url }))}
          />
          <EditPencilButton
            label="Edit image alt text"
            onClick={() => promptForText("Edit image alt text", imageAlt, (alt) => updateBlock({ ...block, alt }))}
          />
          <EditPencilButton
            label="Edit image caption"
            onClick={() => promptForText("Edit image caption", imageCaption, (caption) => updateBlock({ ...block, caption }))}
          />
        </>,
        false,
      );
    }

    case "video": {
      const videoSource = blockSources.find((source) => source.embedUrl) ?? blockSources[0];
      const videoUrl = block.url ?? videoSource?.embedUrl ?? videoSource?.url;
      const clip = getVideoClip(block);
      const video = videoUrl ? (
        <VideoBlock
          url={videoUrl}
          title={videoSource?.title ?? block.title ?? "Video content"}
          clip={clip}
          courseKey={courseKey}
          sectionId={sectionId}
          videoKey={`video-${blockIndex}`}
          transcript={block.transcript}
          transcriptUrl={block.transcriptUrl}
          captionTracks={block.captionTracks}
        />
      ) : (
        <p className="source-missing">Video source unavailable.</p>
      );

      return editShell(
        video,
        <EditPencilButton
          label="Edit video URL"
          onClick={() => promptForText("Edit video URL", videoUrl, (url) => updateBlock({ ...block, url }))}
        />,
      );
    }

    case "iframe": {
      const frameSource = blockSources[0];
      const frameUrl = block.url ?? frameSource?.embedUrl ?? frameSource?.url;
      const frameTitle = block.title ?? frameSource?.title ?? "Embedded resource";

      return editShell(
        <div className="iframe-block">
          {frameUrl ? (
            <iframe title={frameTitle} src={frameUrl} loading="lazy" />
          ) : (
            <p className="source-missing">Iframe source unavailable.</p>
          )}
        </div>,
        <>
          <EditPencilButton
            label="Edit iframe title"
            onClick={() => promptForText("Edit iframe title", frameTitle, (title) => updateBlock({ ...block, title }))}
          />
          <EditPencilButton
            label="Edit iframe URL"
            onClick={() => promptForText("Edit iframe URL", frameUrl, (url) => updateBlock({ ...block, url }))}
          />
        </>,
      );
    }

    case "toolActivity":
    case "tool_activity": {
      return editShell(
        <CourseEmbeddedActivity block={block} isEditMode={isEditMode} onChange={updateBlock} />,
        <>
          <EditPencilButton label="Edit activity title" onClick={() => promptForText("Edit activity title", block.title, (title) => updateBlock({ ...block, title }))} />
          <EditPencilButton label="Edit activity instructions" onClick={() => promptForText("Edit activity instructions", block.instructions, (instructions) => updateBlock({ ...block, instructions }))} />
        </>,
      );
    }

    case "slideshow": {
      return editShell(
        <CourseSlideshowEmbed block={block} interactiveApplications={!isEditMode} />,
        <EditPencilButton label="Edit presentation reference" onClick={() => promptForText("Presentation reference", block.presentationRef, (presentationRef) => updateBlock({ ...block, presentationRef }))} />,
      );
    }

    case "assessmentActivity": {
      const activityKey = "assessment-" + sectionId + "-" + blockIndex;
      return editShell(
        <CourseAssessmentEmbed block={block} editing={isEditMode} onChange={next => updateBlock(next)} activityId={activityKey} onSubmissionChange={onQuizSubmissionChange} onProgressChange={onQuizProgressChange}/>,
        undefined,
      );
    }

    case "quiz": {
      const quizKey = `quiz-${sectionId}-${blockIndex}`;
      return editShell(
        <QuizBlock
          data={block}
          name={quizKey}
          storageKey={courseKey}
          courseId={courseKey.startsWith("hosted:") ? courseKey.slice("hosted:".length) : undefined}
          courseVersion={courseVersion}
          authSession={authSession}
          isEditMode={isEditMode}
          onDataChange={(nextData) => updateBlock({ ...block, ...nextData } as ContentBlock)}
          onSubmissionChange={onQuizSubmissionChange}
          onProgressChange={onQuizProgressChange}
        />,
        <EditPencilButton
          label="Edit quiz title"
          onClick={() => promptForText("Edit quiz title", block.title, (title) => updateBlock({ ...block, title }))}
        />,
      );
    }

    case "project":
      return editShell(
        <ProjectBlock
          block={block}
          courseKey={courseKey}
          isEditMode={isEditMode}
          onChange={updateBlock}
          sectionId={sectionId}
          sourceRecords={blockSources}
          onSubmissionChange={onProjectSubmissionChange}
        />,
        undefined,
      );

    case "game":
      return editShell(
        <div className="game-block">
          <p><strong>Game:</strong> {block.name || "Unnamed game"}</p>
          {block.description && <p>{block.description}</p>}
        </div>,
        <>
          <EditPencilButton
            label="Edit activity name"
            onClick={() => promptForText("Edit activity name", block.name, (name) => updateBlock({ ...block, name }))}
          />
          <EditPencilButton
            label="Edit activity description"
            onClick={() => promptForText("Edit activity description", block.description, (description) => updateBlock({ ...block, description }))}
          />
        </>,
      );

    default:
      return <p>Unknown content type</p>;
  }
}
