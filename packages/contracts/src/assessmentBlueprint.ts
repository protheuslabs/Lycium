export type AssessmentBlueprintModule = { id: string; questionCount: number; minutes: number; difficultyMix: string; navigation: string };
export type AssessmentBlueprintDomain = { id: string; [key: string]: unknown };
export type AssessmentBlueprintSection = {
  id: string; title: string; questionCount: number; minutes: number; scoredQuestions?: number; optional?: boolean;
  modules?: AssessmentBlueprintModule[]; domains?: AssessmentBlueprintDomain[]; questionFormats?: string[]; formats?: string[];
  calculator?: string; modeling?: string; grading?: string;
};
export type AssessmentBlueprint = {
  id: string; version: number; framework: "SAT" | "ACT"; examVersion: string; effectiveFrom: string | Record<string, string>;
  verifiedAt: string; source: string; sections: AssessmentBlueprintSection[];
  breaks?: Array<{ afterSection: string; minutes: number }>; adaptiveRouting?: string; scoring: string; legacyDefault?: boolean;
};
export type AssessmentSectionPlan = {
  blueprintId: string; blueprintVersion: number; framework: "SAT" | "ACT"; sectionId: string; title: string;
  questionCount: number; durationSeconds: number; scoredQuestions: number; optional: boolean; modules: AssessmentBlueprintModule[];
};

export function resolveAssessmentSectionPlan(blueprint: AssessmentBlueprint, sectionId: string): AssessmentSectionPlan {
  const section = blueprint.sections.find(item => item.id === sectionId);
  if (!section) throw new Error(`Blueprint ${blueprint.id}@${blueprint.version} has no section ${sectionId}.`);
  const moduleQuestions = section.modules?.reduce((total, module) => total + module.questionCount, 0);
  if (moduleQuestions !== undefined && moduleQuestions !== section.questionCount) {
    throw new Error(`Blueprint ${blueprint.id}@${blueprint.version} section ${sectionId} declares ${section.questionCount} questions but its modules total ${moduleQuestions}.`);
  }
  if (new Set(blueprint.sections.map(item => item.id)).size !== blueprint.sections.length) throw new Error(`Blueprint ${blueprint.id}@${blueprint.version} contains duplicate section IDs.`);
  if (new Set((section.modules ?? []).map(item => item.id)).size !== (section.modules ?? []).length) throw new Error(`Blueprint ${blueprint.id}@${blueprint.version} section ${sectionId} contains duplicate module IDs.`);
  if (section.scoredQuestions !== undefined && section.scoredQuestions > section.questionCount) throw new Error(`Blueprint ${blueprint.id}@${blueprint.version} section ${sectionId} scores more questions than it contains.`);
  return {
    blueprintId: blueprint.id, blueprintVersion: blueprint.version, framework: blueprint.framework,
    sectionId: section.id, title: section.title, questionCount: section.questionCount, durationSeconds: section.minutes * 60,
    scoredQuestions: section.scoredQuestions ?? section.questionCount, optional: section.optional ?? false, modules: section.modules ?? [],
  };
}
