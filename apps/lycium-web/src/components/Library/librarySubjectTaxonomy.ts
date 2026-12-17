export const librarySubjectCategories = [
  { label: "Mathematics", match: /math|algebra|calculus|statistics|probability|geometry|arithmetic|discrete/i },
  { label: "Library & information science", match: /library|information science|archiv/i },
  { label: "Engineering", match: /engineer|electrical|mechanical|civil|materials|robotics/i },
  { label: "Computer science", match: /computer|programming|software|data science|database|algorithm|network|operating system|artificial intelligence/i },
  { label: "Health sciences", match: /health|medicine|nursing|pharmacy|clinical/i },
  { label: "Natural sciences", match: /chem|biology|physics|earth|geology|astronomy|natural science|life science|physical science|anatomy/i },
  { label: "Business & economics", match: /business|econom|account|finance|management|marketing/i },
  { label: "Literature", match: /literature|poetry|fiction|literary/i },
  { label: "Social sciences", match: /sociology|social science|psychology|anthropology|political science/i },
  { label: "Humanities", match: /humanit|history|philosophy|education|linguistics/i },
] as const;

/** Map a source subject without rewriting its original bibliographic label. */
export function librarySubjectCategory(subject: string): string {
  return librarySubjectCategories.find(category => category.match.test(subject))?.label ?? "Other subjects";
}
