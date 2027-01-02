export type Habit = { id: string; title: string; createdAt: number; completedDates: string[] };
export type HabitData = { habits: Habit[] };
export const DEFAULT_HABIT_DATA: HabitData = { habits: [] };

export function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function addHabit(data: HabitData, title: string, id: string, createdAt: number): HabitData {
  if (!title.trim()) return data;
  return { habits: [...data.habits, { id, title: title.trim(), createdAt, completedDates: [] }] };
}

export function toggleHabitDate(data: HabitData, id: string, date: string): HabitData {
  return { habits: data.habits.map(habit => {
    if (habit.id !== id) return habit;
    const completed = new Set(habit.completedDates);
    if (completed.has(date)) completed.delete(date); else completed.add(date);
    return { ...habit, completedDates: [...completed].sort() };
  }) };
}

export function removeHabit(data: HabitData, id: string): HabitData {
  return { habits: data.habits.filter(habit => habit.id !== id) };
}

export function renameHabit(data: HabitData, id: string, title: string): HabitData {
  const name = title.trim();
  if (!name || name.length > 80) return data;
  return { habits: data.habits.map(habit => habit.id === id ? { ...habit, title: name } : habit) };
}

export function getHabitStreak(habit: Habit, today: string) {
  const completed = new Set(habit.completedDates.filter(date => date <= today));
  const cursor = new Date(`${completed.has(today) ? today : addLocalDays(today, -1)}T12:00:00`);
  let streak = 0;
  while (completed.has(localDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function addLocalDays(date: string, amount: number) {
  const result = new Date(`${date}T12:00:00`);
  result.setDate(result.getDate() + amount);
  return localDateKey(result);
}

export function getHabitWeekCount(habit: Habit, today: string) {
  const end = new Date(`${today}T12:00:00`);
  const start = new Date(end);
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  const from = localDateKey(start);
  return habit.completedDates.filter(date => date >= from && date <= today).length;
}

export function getHabitMonthSummary(habit: Habit, year: number, month: number, windowSize = 35) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthDays = Array.from({ length: daysInMonth }, (_, index) => {
    const date = new Date(year, month, index + 1);
    return localDateKey(date);
  });
  const completed = new Set(habit.completedDates);
  const priorMonth = new Date(year, month, 0);
  const priorYear = priorMonth.getFullYear();
  const priorMonthIndex = priorMonth.getMonth();
  const priorDays = new Date(priorYear, priorMonthIndex + 1, 0).getDate();
  const priorMonthKeys = Array.from({ length: priorDays }, (_, index) => {
    return localDateKey(new Date(priorYear, priorMonthIndex, index + 1));
  });
  const keys = [...priorMonthKeys, ...monthDays].slice(-windowSize);
  return keys.map(key => ({ date: key, weekday: new Date(`${key}T12:00:00`).getDay(), complete: completed.has(key) }));
}

/** Trailing calendar days, excluding future dates from completion history. */
export function getHabitRecentSummary(habit: Habit, today: string, windowSize = 35) {
  const completed = new Set(habit.completedDates);
  return Array.from({ length: windowSize }, (_, index) => {
    const date = addLocalDays(today, index - windowSize + 1);
    return { date, weekday: new Date(`${date}T12:00:00`).getDay(), complete: completed.has(date) };
  });
}

/** Best historical calendar-day run, independent of whether the current streak ended. */
export function getHabitBestStreak(habit: Habit, today: string): number {
  const completed = [...new Set(habit.completedDates)].filter(date => date <= today).sort();
  let best = 0, run = 0, previous: string | undefined;
  for (const date of completed) {
    run = previous && addLocalDays(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}
