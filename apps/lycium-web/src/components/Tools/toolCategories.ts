export type ToolCategoryId =
  | "productivity-planning"
  | "study-learning"
  | "writing-documents"
  | "pdf-file-tools"
  | "design-images"
  | "audio-video"
  | "developer-tools"
  | "data-analytics"
  | "business-finance"
  | "lifestyle-home"
  | "mathematics"
  | "chemistry"
  | "science-engineering"
  | "everyday-utilities";

export interface ToolCategoryDef {
  id: ToolCategoryId;
  label: string;
}

export const TOOL_CATEGORIES: readonly ToolCategoryDef[] = [
  { id: "productivity-planning", label: "Productivity & Planning" },
  { id: "study-learning", label: "Study & Learning" },
  { id: "writing-documents", label: "Writing & Documents" },
  { id: "pdf-file-tools", label: "PDF & File Tools" },
  { id: "design-images", label: "Design & Images" },
  { id: "audio-video", label: "Audio & Video" },
  { id: "developer-tools", label: "Developer Tools" },
  { id: "data-analytics", label: "Data & Analytics" },
  { id: "business-finance", label: "Business & Finance" },
  { id: "lifestyle-home", label: "Lifestyle & Home" },
  { id: "mathematics", label: "Mathematics" },
  { id: "chemistry", label: "Chemistry" },
  { id: "science-engineering", label: "Science & Engineering" },
  { id: "everyday-utilities", label: "Everyday Utilities" },
] as const;

const ID_CATEGORY_OVERRIDES: Record<string, ToolCategoryId> = {
  // Productivity & Planning
  "planner": "productivity-planning",
  "pomodoro": "productivity-planning",
  "pomodoro-timer": "productivity-planning",
  "task-manager": "productivity-planning",
  "time-tracker": "productivity-planning",
  "priority-matrix": "productivity-planning",
  "workload-planner": "productivity-planning",
  "checklist-builder": "productivity-planning",
  "routine-builder": "productivity-planning",
  "habit-tracker": "productivity-planning",
  "goal-tracker": "productivity-planning",
  "goal-roadmap": "productivity-planning",
  "timeboxing-planner": "productivity-planning",
  "meeting-planner": "productivity-planning",
  "schedule-poll": "productivity-planning",
  "exam-countdown": "productivity-planning",
  "academic-planner": "productivity-planning",
  "distraction-log": "productivity-planning",
  "decision-matrix": "productivity-planning",
  "timezone-overlap": "productivity-planning",

  // Study & Learning
  "flashcards": "study-learning",
  "practice": "study-learning",
  "gpa-calculator": "study-learning",
  "grade-tracker": "study-learning",
  "final-exam-grade": "study-learning",
  "weighted-grade": "study-learning",
  "reference-manager": "study-learning",
  "citation-formatter": "study-learning",
  "reading-tracker": "study-learning",
  "reading-time": "study-learning",
  "concept-map": "study-learning",
  "argument-mapper": "study-learning",
  "syllabus-extractor": "study-learning",

  // Writing & Documents
  "notebook": "writing-documents",
  "markdown-editor": "writing-documents",
  "text-expander": "writing-documents",
  "writing-clarity": "writing-documents",
  "word-counter": "writing-documents",
  "clipboard-workspace": "writing-documents",
  "daily-journal": "writing-documents",
  "text-diff": "writing-documents",
  "text-case-sort": "writing-documents",
  "document-comparison": "writing-documents",
  "latex-equation": "writing-documents",
  "math-symbol-picker": "writing-documents",

  // PDF & File Tools
  "pdf-merger": "pdf-file-tools",
  "pdf-splitter": "pdf-file-tools",
  "pdf-organizer": "pdf-file-tools",
  "pdf-extractor": "pdf-file-tools",
  "pdf-rotator": "pdf-file-tools",
  "pdf-compressor": "pdf-file-tools",
  "pdf-to-image": "pdf-file-tools",
  "image-to-pdf": "pdf-file-tools",
  "file-converter": "pdf-file-tools",
  "batch-renamer": "pdf-file-tools",
  "file-checksum": "pdf-file-tools",
  "duplicate-file-finder": "pdf-file-tools",
  "svg-optimizer": "developer-tools",
  "favicon-generator": "design-images",
  "ocr-scanner": "pdf-file-tools",

  // Design & Images
  "screenshot-studio": "design-images",
  "image-cropper": "design-images",
  "image-converter": "design-images",
  "image-metadata": "design-images",
  "color-contrast": "design-images",
  "color-palette": "design-images",
  "aspect-ratio-shadow": "design-images",
  "blackboard": "design-images",
  "slideshow": "design-images",
  "signature-maker": "design-images",

  // Audio & Video
  "speech-studio": "audio-video",
  "speech-reader": "audio-video",
  "transcription": "audio-video",
  "screen-recorder": "audio-video",
  "study-radio": "audio-video",
  "ambient-sound": "audio-video",
  "teleprompter": "audio-video",

  // Developer Tools
  "json-studio": "developer-tools",
  "regex-tester": "developer-tools",
  "cron-builder": "developer-tools",
  "json-schema": "developer-tools",
  "responsive-preview": "developer-tools",
  "uuid-base64": "developer-tools",
  "boolean-algebra": "developer-tools",
  "number-base": "developer-tools",
  "api-studio": "developer-tools",
  "algorithm-visualizer": "developer-tools",
  "personal-wiki": "writing-documents",
  "idea-incubator": "productivity-planning",
  "pricing-simulator": "business-finance",
  "kpi-dashboard": "business-finance",
  "scenario-planner": "business-finance",
  "sop-builder": "business-finance",
  "database-designer": "developer-tools",
  "code-playground": "developer-tools",
  "terminal-trainer": "developer-tools",
  "form-builder": "developer-tools",
  "subtitle-editor": "audio-video",
  "audio-editor": "audio-video",
  "diagram-studio": "design-images",
  "financial-modeling": "business-finance",
  "spreadsheet-studio": "data-analytics",
  "vector-studio": "design-images",
  "database-studio": "developer-tools",
  "notebook-studio": "developer-tools",
  "ui-designer": "design-images",
  "3d-studio": "design-images",
  "website-builder": "developer-tools",
  "floor-plan-designer": "design-images",
  "architecture-designer": "developer-tools",
  "proposal-builder": "business-finance",
  "memory-palace": "study-learning",

  // Data & Analytics
  "chart-builder": "data-analytics",
  "sql-scratchpad": "data-analytics",
  "random-dataset": "data-analytics",
  "csv-json": "data-analytics",
  "correlation": "data-analytics",
  "hypothesis-testing": "data-analytics",
  "descriptive-statistics": "data-analytics",
  "probability-distribution": "data-analytics",
  "dice-probability": "data-analytics",

  // Business & Finance
  "invoice-studio": "business-finance",
  "business-model-canvas": "business-finance",
  "weekly-budget": "business-finance",
  "subscription-budget": "business-finance",
  "expense-splitter": "business-finance",
  "job-tracker": "business-finance",

  // Lifestyle & Home
  "travel-planner": "lifestyle-home",
  "meal-grocery": "lifestyle-home",
  "sleep-planner": "lifestyle-home",
  "gift-planner": "lifestyle-home",
  "home-maintenance": "lifestyle-home",
  "chore-planner": "lifestyle-home",
  "packing-list": "lifestyle-home",
  "personal-inventory": "lifestyle-home",
  "screen-time-journal": "lifestyle-home",
  "event-planner": "lifestyle-home",
  "recipe-studio": "lifestyle-home",
  "wardrobe-planner": "lifestyle-home",
  "family-organizer": "lifestyle-home",
  "relationship-manager": "lifestyle-home",
  "digital-declutter": "productivity-planning",
  "life-dashboard": "productivity-planning",

  // Mathematics
  "orvane": "mathematics",

  // Chemistry
  "molecule": "chemistry",
  "reaction-studio": "chemistry",
  "periodic-table": "chemistry",
  "element-lookup": "chemistry",

  // Science & Engineering
  "particle-studio": "science-engineering",

  // Everyday Utilities
  "password-generator": "everyday-utilities",
  "qr-generator": "everyday-utilities",
  "barcode-generator": "everyday-utilities",
  "unit-converter": "everyday-utilities",
  "random-picker": "everyday-utilities",
};

export function resolveToolCategory(
  id: string,
  legacySubject: string,
  name: string,
  description: string
): ToolCategoryId {
  if (ID_CATEGORY_OVERRIDES[id]) {
    return ID_CATEGORY_OVERRIDES[id];
  }

  const s = legacySubject.toLowerCase();
  if (s === "audio") return "audio-video";
  if (s === "mathematics") return "mathematics";
  if (s === "chemistry") return "chemistry";
  if (s === "engineering" || s === "science") return "science-engineering";
  if (s === "business & finance") return "business-finance";
  if (s === "data & analysis") return "data-analytics";

  const text = `${name} ${description}`.toLowerCase();
  if (text.includes("pdf")) return "pdf-file-tools";
  if (text.includes("json") || text.includes("regex") || text.includes("sql")) return "developer-tools";
  if (text.includes("image") || text.includes("color")) return "design-images";
  if (text.includes("flashcard") || text.includes("gpa") || text.includes("grade") || text.includes("study")) return "study-learning";

  return "everyday-utilities";
}

export function resolveToolTags(
  id: string,
  legacySubject: string,
  categoryId: ToolCategoryId
): string[] {
  const tags = new Set<string>();
  tags.add(categoryId.replace(/-/g, " "));
  if (legacySubject) tags.add(legacySubject.toLowerCase());
  if (id.includes("pdf")) tags.add("pdf");
  if (id.includes("speech") || id.includes("transcription")) {
    tags.add("education");
    tags.add("accessibility");
    tags.add("narration");
  }
  if (id.includes("planner") || id.includes("pomodoro") || id.includes("task")) {
    tags.add("productivity");
  }
  return Array.from(tags);
}
