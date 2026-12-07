import type {
  LyciumCourseBlock,
  LyciumCourseData,
  LyciumCourseEntry,
  LyciumCourseModule,
  LyciumCourseSection,
  LyciumCourseValidationOptions,
  LyciumCourseValidationResult,
  LyciumSourceRecordLike,
} from "./courseTypes";
import { isCourseCategoryId, isCourseDepartmentInCategory } from "./courseTaxonomy";

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function sourceIdsFrom(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(isNonEmptyString) : [];
}

function addSourceIds(ids: Set<string>, value: unknown) {
  for (const sourceId of sourceIdsFrom(value)) {
    ids.add(sourceId);
  }
}

function getDeclaredSourceIds(
  course: LyciumCourseData,
  centralSourceRecords: ReadonlyArray<LyciumSourceRecordLike>,
): Set<string> {
  const declared = new Set<string>();

  for (const source of centralSourceRecords) {
    if (isNonEmptyString(source.id)) {
      declared.add(source.id);
    }
  }

  const courseSourceRecords = course.sourceRecords;
  if (Array.isArray(courseSourceRecords)) {
    for (const source of courseSourceRecords) {
      if (source && typeof source === "object" && isNonEmptyString(source.id)) {
        declared.add(source.id);
      }
    }
  } else if (courseSourceRecords && typeof courseSourceRecords === "object") {
    for (const sourceId of Object.keys(courseSourceRecords)) {
      if (sourceId.trim()) {
        declared.add(sourceId);
      }
    }
  }

  return declared;
}

function getQuizQuestions(block: LyciumCourseBlock): unknown[] {
  if (Array.isArray(block.questions)) {
    return block.questions;
  }

  if (Array.isArray(block.questionBank)) {
    return block.questionBank;
  }

  if (Array.isArray(block.question_bank)) {
    return block.question_bank;
  }

  return [];
}

function hasHeading(section: LyciumCourseSection, title: string): boolean {
  return section.content.some(
    (block) => block.type === "heading" && typeof block.title === "string" && block.title.trim() === title,
  );
}

function isConceptBlock(block: LyciumCourseBlock): boolean {
  return block.type === "conceptCard" || block.type === "concept_card" || block.type === "conceptCards";
}

function conceptTitle(concept: Record<string, unknown>): string {
  return String(concept.name ?? concept.title ?? "").trim();
}

function conceptDescription(concept: Record<string, unknown>): string {
  return String(concept.description ?? concept.body ?? concept.value ?? "").trim();
}

function validateConceptSourceSupport(
  sourceSupport: Set<string>,
  location: string,
  requireConceptSources: boolean,
  errors: string[],
) {
  if (requireConceptSources && sourceSupport.size === 0) {
    errors.push(`${location} concept card must include sourceIds or inherit section sourceIds.`);
  }
}

function validateConceptObject(
  concept: Record<string, unknown>,
  location: string,
  sourceSupport: Set<string>,
  requireConceptSources: boolean,
  errors: string[],
) {
  if (!conceptTitle(concept)) {
    errors.push(`${location} is missing name or title.`);
  }

  if (!conceptDescription(concept)) {
    errors.push(`${location} is missing description.`);
  }

  validateConceptSourceSupport(sourceSupport, location, requireConceptSources, errors);
}

function validateConceptBlock(
  block: LyciumCourseBlock,
  location: string,
  sectionSourceIds: string[],
  referencedSourceIds: Set<string>,
  requireConceptSources: boolean,
  errors: string[],
) {
  const blockSourceIds = sourceIdsFrom(block.sourceIds);
  addSourceIds(referencedSourceIds, block.sourceIds);

  if (block.type === "conceptCard" || block.type === "concept_card") {
    validateConceptObject(
      block as Record<string, unknown>,
      location,
      new Set([...sectionSourceIds, ...blockSourceIds]),
      requireConceptSources,
      errors,
    );
    return;
  }

  if (!Array.isArray(block.concepts) || block.concepts.length === 0) {
    errors.push(`${location} conceptCards block must include concepts.`);
    return;
  }

  block.concepts.forEach((concept, conceptIndex) => {
    if (!concept || typeof concept !== "object") {
      errors.push(`${location} concept ${conceptIndex + 1} must be an object.`);
      return;
    }

    const conceptSourceIds = sourceIdsFrom((concept as { sourceIds?: unknown }).sourceIds);
    addSourceIds(referencedSourceIds, (concept as { sourceIds?: unknown }).sourceIds);
    validateConceptObject(
      concept as Record<string, unknown>,
      `${location} concept ${conceptIndex + 1}`,
      new Set([...sectionSourceIds, ...blockSourceIds, ...conceptSourceIds]),
      requireConceptSources,
      errors,
    );
  });
}

function validateQuizBlock(block: LyciumCourseBlock, location: string, errors: string[]) {
  const questions = getQuizQuestions(block);
  if (questions.length === 0) {
    errors.push(`${location} quiz must include questions or questionBank.`);
    return;
  }

  questions.forEach((question, questionIndex) => {
    if (!question || typeof question !== "object") {
      errors.push(`${location} question ${questionIndex + 1} must be an object.`);
      return;
    }

    const candidate = question as { answers?: unknown; options?: unknown };
    if (!Array.isArray(candidate.options) || candidate.options.length < 2) {
      errors.push(`${location} question ${questionIndex + 1} must include at least two options.`);
    }

    if (!Array.isArray(candidate.answers)) {
      errors.push(`${location} question ${questionIndex + 1} must use an answers array.`);
    }
  });
}

function validateSection(
  section: LyciumCourseSection,
  sectionLocation: string,
  pacingLabel: string,
  referencedSourceIds: Set<string>,
  errors: string[],
  artifactOnly = false,
) {
  if (!isNonEmptyString(section.id)) {
    errors.push(`${sectionLocation} is missing id.`);
  }

  if (!isNonEmptyString(section.title)) {
    errors.push(`${sectionLocation} is missing title.`);
  }

  if (section.pageType !== "learn" && section.pageType !== "apply") {
    errors.push(`${sectionLocation} must set pageType to learn or apply.`);
  }

  if (!Array.isArray(section.content) || section.content.length === 0) {
    errors.push(`${sectionLocation} must include content blocks.`);
    return;
  }

  addSourceIds(referencedSourceIds, section.sourceIds);

  if (section.sectionType === "source-gap") {
    return;
  }

  if (artifactOnly) {
    if (section.sectionType !== "summary" && !(["lecture", "assignment", "assessment"] as string[]).includes(section.sectionType ?? "")) {
      errors.push(`${sectionLocation} must use the Lecture, Assignment, or Assessment experience type.`);
    }
    if (section.content.length !== 1) {
      errors.push(`${sectionLocation} must reference exactly one independent learning artifact.`);
    }
    for (const [blockIndex, block] of section.content.entries()) {
      addSourceIds(referencedSourceIds, block.sourceIds);
      const location = `${sectionLocation} content[${blockIndex + 1}]`;
      const kind = section.sectionType;
      if (
        (kind === "lecture" && block.type !== "slideshow") ||
        ((kind === "assignment" || kind === "assessment") && block.type !== "assessmentActivity")
      ) {
        errors.push(`${location} artifact does not match section type ${kind}.`);
      }
      if ((kind === "lecture" && section.pageType !== "learn") || ((kind === "assignment" || kind === "assessment") && section.pageType !== "apply")) {
        errors.push(`${location} page type does not match section type ${kind}.`);
      }
      if (block.type === "slideshow") {
        const hasSnapshot = Boolean(block.presentationDocument && typeof block.presentationDocument === "object");
        const hasReference = isNonEmptyString(block.presentationRef)
          && Number.isInteger(block.presentationVersion) && (block.presentationVersion ?? 0) >= 1;
        if (!hasSnapshot && !hasReference) errors.push(`${location} slideshow must include a document or a versioned presentation reference.`);
        if (section.pageType !== "learn") errors.push(`${location} slideshow content must use pageType learn.`);
      } else if (block.type === "assessmentActivity") {
        const hasSnapshot = Boolean(block.assessmentDocument && typeof block.assessmentDocument === "object");
        const hasReference = isNonEmptyString(block.assessmentRef)
          && Number.isInteger(block.assessmentVersion) && (block.assessmentVersion ?? 0) >= 1;
        if (!hasSnapshot && !hasReference) errors.push(`${location} assessment must include a document or a versioned assessment reference.`);
        if (section.pageType !== "apply") errors.push(`${location} assessment content must use pageType apply.`);
      } else {
        errors.push(`${location} must reference an independent Slideshow or Assessment artifact; loose course content is not allowed.`);
      }
    }
    if (section.sectionType === "summary" && section.pageType !== "learn") {
      errors.push(`${sectionLocation} summary artifact must use pageType learn.`);
    }
    return;
  }

  const quizBlocks = section.content.filter((block) => block.type === "quiz");
  const conceptBlocks = section.content.filter(isConceptBlock);
  const sectionSourceIds = sourceIdsFrom(section.sourceIds);
  const requireConceptSources = referencedSourceIds.size > 0 || sectionSourceIds.length > 0;

  for (const block of section.content) {
    addSourceIds(referencedSourceIds, block.sourceIds);
    if (block.type === "video" && isNonEmptyString(block.url) && sourceIdsFrom(block.sourceIds).length === 0) {
      errors.push(`${sectionLocation} video block must reference a sourceId.`);
    }
  }

  if (quizBlocks.length > 0) {
    if (section.pageType !== "apply" || section.sectionType !== "assessment") {
      errors.push(`${sectionLocation} quiz section must be an assessment apply page.`);
    }

    if (quizBlocks.length !== section.content.length) {
      errors.push(`${sectionLocation} mixes quiz blocks with non-quiz content.`);
    }

    quizBlocks.forEach((block, quizIndex) =>
      validateQuizBlock(block, `${sectionLocation} quiz ${quizIndex + 1}`, errors)
    );
    return;
  }

  if (section.sectionType === "summary") {
    const expectedTitle = `${pacingLabel} concepts`;
    if (section.pageType !== "learn") {
      errors.push(`${sectionLocation} summary must be a learn page.`);
    }

    if (conceptBlocks.some((block) => block.type === "conceptCard" || block.type === "concept_card")) {
      if (!hasHeading(section, expectedTitle)) {
        errors.push(`${sectionLocation} summary must include a ${expectedTitle} heading before concept cards.`);
      }
    } else if (conceptBlocks.length !== 1 || conceptBlocks[0]?.title !== expectedTitle) {
      errors.push(`${sectionLocation} summary must include one ${expectedTitle} block or editable conceptCard blocks with a heading.`);
    }

    conceptBlocks.forEach((block, blockIndex) =>
      validateConceptBlock(block, `${sectionLocation} concept block ${blockIndex + 1}`, sectionSourceIds, referencedSourceIds, requireConceptSources, errors)
    );
    return;
  }

  if (section.pageType === "learn") {
    if (conceptBlocks.length === 0) {
      errors.push(`${sectionLocation} learn page must include conceptCards.`);
      return;
    }

    const finalBlock = section.content[section.content.length - 1];
    const usesEditableConceptCards = conceptBlocks.some((block) => block.type === "conceptCard" || block.type === "concept_card");
    if (usesEditableConceptCards) {
      if (!hasHeading(section, "Concepts introduced")) {
        errors.push(`${sectionLocation} learn page must include a Concepts introduced heading before concept cards.`);
      }
    } else if (finalBlock?.type !== "conceptCards" || finalBlock.title !== "Concepts introduced") {
      errors.push(`${sectionLocation} learn page must end with Concepts introduced conceptCards or editable conceptCard blocks.`);
    }

    conceptBlocks.forEach((block, blockIndex) =>
      validateConceptBlock(block, `${sectionLocation} concept block ${blockIndex + 1}`, sectionSourceIds, referencedSourceIds, requireConceptSources, errors)
    );
  }
}

function validateModule(
  module: LyciumCourseModule,
  moduleLocation: string,
  pacingLabel: string,
  referencedSourceIds: Set<string>,
  errors: string[],
  artifactOnly = false,
) {
  if (!isNonEmptyString(module.id)) {
    errors.push(`${moduleLocation} is missing id.`);
  }

  if (!isNonEmptyString(module.title)) {
    errors.push(`${moduleLocation} is missing title.`);
  }

  addSourceIds(referencedSourceIds, module.sourceIds);

  if (!Array.isArray(module.sections) || module.sections.length === 0) {
    errors.push(`${moduleLocation} must include sections.`);
    return;
  }

  const isSourceGapModule = module.sections.every((section) => section.sectionType === "source-gap");
  if (isSourceGapModule) {
    module.sections.forEach((section, sectionIndex) =>
      validateSection(section, `${moduleLocation} section ${sectionIndex + 1}`, pacingLabel, referencedSourceIds, errors, artifactOnly)
    );
    return;
  }

  const lastSection = module.sections[module.sections.length - 1];
  if (lastSection?.sectionType !== "summary") {
    errors.push(`${moduleLocation} must end with a summary section.`);
  }

  module.sections.forEach((section, sectionIndex) =>
    validateSection(section, `${moduleLocation} section ${sectionIndex + 1}`, pacingLabel, referencedSourceIds, errors, artifactOnly)
  );
}

export function validateCourseTaxonomy(course: Pick<LyciumCourseData, "category" | "department">): string[] {
  const errors: string[] = [];

  if (!isNonEmptyString(course.category)) {
    errors.push("Course category is missing.");
    return errors;
  }

  if (!isCourseCategoryId(course.category)) {
    errors.push(`Course category "${course.category}" is not in the taxonomy.`);
    return errors;
  }

  if (!isNonEmptyString(course.department)) {
    errors.push("Course department is missing.");
    return errors;
  }

  if (!isCourseDepartmentInCategory(course.category, course.department)) {
    errors.push(`Course department "${course.department}" is not in category "${course.category}".`);
  }

  return errors;
}

export function validateLyciumCourseEntry(
  courseEntry: LyciumCourseEntry,
  options: LyciumCourseValidationOptions = {},
): LyciumCourseValidationResult {
  const errors: string[] = [];
  const course = courseEntry.data;
  const pacingLabel = course.metadata?.pacingLabel === "Week" ? "Week" : "Module";
  const referencedSourceIds = new Set<string>();
  const declaredSourceIds = getDeclaredSourceIds(course, options.centralSourceRecords ?? []);
  const hasSourceGaps = Array.isArray(course.metadata?.sourceGaps) && course.metadata.sourceGaps.length > 0;
  const isNeedsSources = courseEntry.status === "needs_sources" || course.metadata?.status === "needs_sources" || hasSourceGaps;
  const artifactOnly = course.metadata?.contentComposition === "independent-artifacts-v1";

  if (!isNonEmptyString(course.title)) {
    errors.push("Course is missing title.");
  }

  if (!isNonEmptyString(course.shortDescription)) {
    errors.push("Course is missing shortDescription.");
  }

  errors.push(...validateCourseTaxonomy(course));

  if (!Array.isArray(course.modules) || course.modules.length === 0) {
    errors.push("Course must include at least one module.");
    return { valid: false, errors };
  }

  if (course.metadata?.pacingLabel && course.metadata.pacingLabel !== "Module" && course.metadata.pacingLabel !== "Week") {
    errors.push("Course metadata.pacingLabel must be Module or Week.");
  }

  addSourceIds(referencedSourceIds, course.sourceIds);

  course.modules.forEach((module, moduleIndex) =>
    validateModule(module, `module ${moduleIndex + 1}`, pacingLabel, referencedSourceIds, errors, artifactOnly)
  );

  if (options.requireSources && referencedSourceIds.size === 0 && !isNeedsSources) {
    errors.push("Generated courses must reference at least one sourceId.");
  }

  const missingSourceIds = [...referencedSourceIds].filter((sourceId) => !declaredSourceIds.has(sourceId));
  if (missingSourceIds.length > 0) {
    errors.push(`Referenced sourceIds are missing source records: ${missingSourceIds.slice(0, 8).join(", ")}.`);
  }

  return { valid: errors.length === 0, errors };
}

export const validateCourseEntry = validateLyciumCourseEntry;

export function formatCourseValidationErrors(errors: string[]): string {
  return errors.slice(0, 6).join("; ");
}
