import type { CourseModule } from "../../courseTypes";
import { cloneModules,createEmptyModule,flatSectionIndexForModule } from "../CourseEditing/courseEditPrimitives";

export function sectionRefreshAvailability(snapshotId: string | number | undefined, canUseAiRefresh: boolean, aiConnectionLockReason?: string) {
  const reason = !snapshotId
    ? "Section refresh is only available for generated or API-backed course snapshots. Fork or generate a local draft first."
    : !canUseAiRefresh
      ? aiConnectionLockReason ?? "Connect and verify an AI model in Settings before regenerating a section."
      : undefined;
  const action = snapshotId && !canUseAiRefresh ? "settings" as const : null;
  return { reason, action };
}

export function appendDraftModule(current: CourseModule[], courseKey: string) {
  const modules = cloneModules(current);
  const moduleIndex = modules.length;
  const nextModules = [...modules, createEmptyModule(courseKey, moduleIndex)];
  return { modules: nextModules, sectionIndex: flatSectionIndexForModule(nextModules, moduleIndex, 0) };
}

export const EMPTY_MODULES: CourseModule[] = [];
