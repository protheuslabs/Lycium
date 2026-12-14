export type LibrarySubjectGroup = { label: string; subjects: string[] };

const TAXONOMY: Array<{ label: string; terms: string[] }> = [
  { label: "Mathematics & statistics", terms: ["algebra", "calculus", "mathematics", "statistics", "geometry", "discrete math", "linear algebra"] },
  { label: "Natural sciences", terms: ["biology", "biochemistry", "chemistry", "earth science", "physics", "zoology", "botany"] },
  { label: "Engineering", terms: ["engineering", "circuits", "mechanical", "civil engineering", "electrical engineering"] },
  { label: "Computer science", terms: ["computer science", "programming", "software", "database", "algorithm", "computing"] },
  { label: "Business & economics", terms: ["business", "economics", "accounting", "finance", "management"] },
  { label: "Health sciences", terms: ["health", "medicine", "nursing", "public health"] },
  { label: "Education", terms: ["education", "teaching", "pedagogy", "curriculum"] },
  { label: "Environmental studies", terms: ["environment", "ecology", "conservation", "sustainability"] },
  { label: "Law", terms: ["law", "legal", "jurisprudence"] },
  { label: "Library & information science", terms: ["library science", "information science", "librarianship", "archives"] },
  { label: "Arts & music", terms: ["arts", "music", "visual art", "performing art"] },
  { label: "Humanities", terms: ["humanities", "history", "philosophy", "religion", "ethics"] },
  { label: "Social sciences", terms: ["social science", "psychology", "sociology", "political science", "anthropology"] },
  { label: "Literature & language", terms: ["literature", "language", "writing", "english", "communication"] },
];

export function groupLibrarySubjects(subjectLists: readonly (readonly string[])[]): LibrarySubjectGroup[] {
  const subjects = [...new Set(subjectLists.flat().map(subject => subject.trim()).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
  const buckets = new Map<string, string[]>(TAXONOMY.map(group => [group.label, []]));
  const unclassified: string[] = [];

  for (const subject of subjects) {
    const normalized = subject.toLocaleLowerCase();
    const group = TAXONOMY.find(candidate => candidate.terms.some(term => normalized.includes(term)));
    if (group) buckets.get(group.label)!.push(subject);
    else unclassified.push(subject);
  }

  return [
    ...TAXONOMY.flatMap(group => {
      const values = buckets.get(group.label)!;
      return values.length ? [{ label: group.label, subjects: values }] : [];
    }),
    ...(unclassified.length ? [{ label: "Other subjects", subjects: unclassified }] : []),
  ];
}
