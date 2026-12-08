import { stripModulePrefix } from "../CourseEditing/courseEditPrimitives";
import { EditPencilButton, promptForText } from "./CourseEditControls";
import type { Section } from "./contentViewTypes";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getCoursePath } from "../../utils/courseRouting";
import { sectionLearningType } from "../../utils/coursePresentation";
import QuickToolsLauncher from "../Utilities/QuickToolsLauncher";
import LessonNotes from "../LearnerNotes/LessonNotes";

type ReaderHeaderProps = {
  courseKey: string;
  courseTitle: string;
  moduleTitle: string;
  moduleIndex: number;
  section: Section;
  sectionId: string;
  utilityInitialInput?: string;
  pageType: string;
  isEditMode: boolean;
  onCourseTitleChange?: (title: string) => void;
  onModuleTitleChange?: (moduleIndex: number, title: string) => void;
  onSectionTitleChange?: (sectionId: string, title: string) => void;
};

export default function ReaderHeader({
  courseKey,
  courseTitle,
  moduleTitle,
  moduleIndex,
  section,
  sectionId,
  utilityInitialInput,
  isEditMode,
  onCourseTitleChange,
  onModuleTitleChange,
  onSectionTitleChange,
}: ReaderHeaderProps) {
  const sectionLabel = sectionLearningType(section);

  return (
    <header className="reader-header">
      <div className="reader-header-top">
      <nav className="reader-breadcrumb" aria-label="Course breadcrumb">
        <ol>
          <li>
            <p className="course-name course-editable-line">
              {isEditMode ? <span className="course-editable-line-content">{courseTitle}</span> : <Link className="reader-course-link" href={getCoursePath({ key: courseKey, title: courseTitle })}>{courseTitle}</Link>}
              {isEditMode && <EditPencilButton label="Edit course title" onClick={() => promptForText("Edit course title", courseTitle, (title) => onCourseTitleChange?.(title))} />}
            </p>
          </li>
          <li aria-hidden="true"><ChevronRight size={13} /></li>
          <li>
            <p className="course-title course-editable-line">
              <span className="course-editable-line-content">{moduleTitle}</span>
              {isEditMode && <EditPencilButton label="Edit module title" onClick={() => promptForText("Edit module title", stripModulePrefix(moduleTitle), (title) => onModuleTitleChange?.(moduleIndex, title))} />}
            </p>
          </li>
        </ol>
      </nav>
      <div className="reader-header-course-tools" aria-label="Course tools">
        <QuickToolsLauncher initialInput={utilityInitialInput} recommendations={utilityInitialInput ? ["scientific-calculator"] : []} />
        <LessonNotes courseKey={courseKey} courseTitle={courseTitle} sectionId={sectionId} sectionTitle={section.title} />
      </div>
      </div>
      <p className="reader-section-label">
        {sectionLabel} {section.displayNumber}
      </p>
      <div className="section-title-row">
        <h1 className="section-title course-editable-line">
          <span className="course-editable-line-content">{section.title}</span>
          {isEditMode && (
            <EditPencilButton
              label="Edit section title"
              onClick={() =>
                promptForText("Edit section title", section.title, (title) =>
                  onSectionTitleChange?.(section.id, title),
                )
              }
            />
          )}
        </h1>
      </div>
    </header>
  );
}
