import { EditPencilButton,promptForText } from "./CourseEditControls";
import type {
ContentBlock
} from "./contentViewTypes";



export function EditableConceptCard({ block, blockCitation, isEditMode, updateBlock }: { block: ContentBlock; blockCitation: React.ReactNode; isEditMode: boolean; updateBlock: (block: ContentBlock) => void }) {
      const title = block.title ?? block.heading ?? block.name ?? "Concept title";
      const body = block.description ?? block.body ?? block.value ?? block.text;

  return (
        <article className="concept-card concept-card--single">
          <div className="course-editable-line">
            <h4>
              {title}
              {!body && blockCitation}
            </h4>
            {isEditMode && (
              <EditPencilButton
                label="Edit concept title"
                onClick={() => promptForText("Edit concept title", title, (nextTitle) => updateBlock({ ...block, title: nextTitle }))}
              />
            )}
          </div>
          <div className="course-editable-line">
            {body && (
              <p>
                {body}
                {blockCitation}
              </p>
            )}
            {isEditMode && (
              <EditPencilButton
                label="Edit concept description"
                onClick={() => promptForText("Edit concept description", body, (description) => updateBlock({ ...block, description }))}
              />
            )}
          </div>
        </article>
  );
}
