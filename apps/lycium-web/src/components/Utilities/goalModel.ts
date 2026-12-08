export type GoalMilestone = { id: string; title: string; complete: boolean };
export type StudyGoal = { id: string; title: string; current: number; target: number; unit: string; dueDate: string; createdAt: number; milestones?: GoalMilestone[] };
export type StudyGoalData = { goals: StudyGoal[] };
export const DEFAULT_STUDY_GOALS: StudyGoalData = { goals: [] };

export function addStudyGoal(data: StudyGoalData, goal: StudyGoal): StudyGoalData {
  if (!goal.title.trim() || !Number.isFinite(goal.target) || goal.target <= 0 || !Number.isFinite(goal.current) || goal.current < 0 || !goal.unit.trim()) return data;
  return { goals: [...data.goals, { ...goal, title: goal.title.trim(), unit: goal.unit.trim(), current: Math.min(goal.current, goal.target) }] };
}

export function setStudyGoalProgress(data: StudyGoalData, id: string, current: number): StudyGoalData {
  if (!Number.isFinite(current) || current < 0) return data;
  return { goals: data.goals.map(goal => goal.id === id ? { ...goal, current: Math.min(current, goal.target) } : goal) };
}

export function removeStudyGoal(data: StudyGoalData, id: string): StudyGoalData {
  return { goals: data.goals.filter(goal => goal.id !== id) };
}

export function studyGoalProgress(goal: StudyGoal) {
  return Math.min(100, Math.round(goal.current / goal.target * 100));
}

export function isStudyGoalComplete(goal: StudyGoal) {
  return goal.current >= goal.target;
}

export function addGoalMilestone(data: StudyGoalData, id: string, title: string): StudyGoalData {
  const cleaned = title.trim();
  if (!cleaned || cleaned.length > 80) return data;
  return { goals: data.goals.map(goal => goal.id === id ? { ...goal, milestones: [...goal.milestones ?? [], { id: `${goal.id}-${goal.milestones?.length ?? 0}`, title: cleaned, complete: false }] } : goal) };
}

export function removeGoalMilestone(data: StudyGoalData, goalId: string, milestoneId: string): StudyGoalData {
  return { goals: data.goals.map(goal => goal.id === goalId ? { ...goal, milestones: goal.milestones?.filter(item => item.id !== milestoneId) } : goal) };
}

export function toggleGoalMilestone(data: StudyGoalData, goalId: string, milestoneId: string): StudyGoalData {
  return { goals: data.goals.map(goal => goal.id === goalId ? { ...goal, milestones: goal.milestones?.map(item => item.id === milestoneId ? { ...item, complete: !item.complete } : item) } : goal) };
}
