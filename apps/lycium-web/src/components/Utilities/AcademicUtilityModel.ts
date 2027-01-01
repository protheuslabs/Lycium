export type GradeScale = "4.0" | "4.3" | "5.0";
const gradePoints: Record<GradeScale, Record<string, number>> = {
  "4.0": { "A+":4,"A":4,"A-":3.7,"B+":3.3,"B":3,"B-":2.7,"C+":2.3,"C":2,"C-":1.7,"D+":1.3,"D":1,"D-":.7,"F":0 },
  "4.3": { "A+":4.3,"A":4,"A-":3.7,"B+":3.3,"B":3,"B-":2.7,"C+":2.3,"C":2,"C-":1.7,"D+":1.3,"D":1,"D-":.7,"F":0 },
  "5.0": { "A+":5,"A":4.7,"A-":4.3,"B+":4,"B":3.7,"B-":3.3,"C+":3,"C":2.7,"C-":2.3,"D+":2,"D":1.7,"D-":1.3,"F":0 },
};
export function calculateGpaSummary(gradesInput: string, creditsInput: string, scale: GradeScale) {
  const grades = gradesInput.split(/[\s,;]+/).filter(Boolean).map(grade => grade.toUpperCase());
  const credits = creditsInput.split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!grades.length || grades.length !== credits.length) throw new Error("Enter one credit value for each course grade.");
  if (credits.some(value => !Number.isFinite(value) || value <= 0)) throw new Error("Credits must be finite values greater than zero.");
  const points = gradePoints[scale];
  const excluded = new Set(["P", "W"]);
  if (grades.some(grade => !excluded.has(grade) && !Object.hasOwn(points, grade))) throw new Error(`Use letter grades supported by the ${scale} scale (A+ through F).`);
  const gradedCredits = credits.reduce((sum, credit, index) => sum + (excluded.has(grades[index]!) ? 0 : credit), 0);
  if (gradedCredits === 0) throw new Error("No graded credits to calculate GPA; P and W are excluded.");
  const totalPoints = grades.reduce((total, grade, index) => total + (excluded.has(grade) ? 0 : points[grade]! * credits[index]!), 0);
  const gpa = totalPoints / gradedCredits;
  if (!Number.isFinite(gradedCredits) || !Number.isFinite(gpa)) throw new Error("Credit totals are outside the supported numeric range.");
  return { gpa, gradedCredits };
}

export function calculateGpa(gradesInput: string, creditsInput: string, scale: GradeScale) {
  return calculateGpaSummary(gradesInput, creditsInput, scale).gpa;
}

export function combineGpaPeriods(periods: { gpa: number; credits: number }[]) {
  if (!periods.length || periods.some(period => !Number.isFinite(period.gpa) || period.gpa < 0 || period.gpa > 5 || !Number.isFinite(period.credits) || period.credits <= 0)) throw new Error("Enter valid GPA values and positive graded credits for each period.");
  const credits = periods.reduce((total, period) => total + period.credits, 0);
  return periods.reduce((total, period) => total + period.gpa * period.credits, 0) / credits;
}

export function calculateWeightedGrade(scoresInput: string, weightsInput: string) {
  return weightedGradeSummary(scoresInput, weightsInput, false).grade;
}

export function weightedGradeSummary(scoresInput: string, weightsInput: string, allowPending = true) {
  const scores = scoresInput.split(/[\s,;]+/).filter(Boolean).map(score => allowPending && score === "-" ? null : Number(score));
  const weights = weightsInput.split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!scores.length || scores.length !== weights.length) throw new Error("Enter one weight for each category score.");
  if (scores.some(value => value !== null && (!Number.isFinite(value) || value < 0 || value > 100))) throw new Error("Scores must be between 0 and 100 percent.");
  if (weights.some(value => !Number.isFinite(value) || value < 0) || Math.abs(weights.reduce((sum, value) => sum + value, 0) - 100) > 1e-8) throw new Error("Category weights must be nonnegative and sum to 100 percent.");
  const gradedWeight = weights.reduce((sum, weight, index) => sum + (scores[index] === null ? 0 : weight), 0);
  if (gradedWeight === 0) throw new Error("Enter a scored category with positive weight.");
  const grade = scores.reduce<number>((sum, score, index) => sum + (score ?? 0) * weights[index]!, 0) / gradedWeight;
  return { grade, gradedWeight };
}

export function requiredFinalExamScore(targetPercent: number, currentPercent: number, completedWeightPercent: number, finalWeightPercent: number) {
  if (![targetPercent, currentPercent, completedWeightPercent, finalWeightPercent].every(Number.isFinite) || targetPercent < 0 || targetPercent > 100 || currentPercent < 0 || currentPercent > 100 || completedWeightPercent < 0 || finalWeightPercent <= 0 || Math.abs(completedWeightPercent + finalWeightPercent - 100) > 1e-8) throw new Error("Enter valid percentages; completed and final weights must total 100%.");
  const completed = currentPercent * completedWeightPercent / 100;
  const score = (targetPercent - completed) / (finalWeightPercent / 100);
  if (!Number.isFinite(score)) throw new Error("The required score is outside the supported numeric range.");
  // Stabilize exact eligibility boundaries without rounding ordinary scores.
  const boundaryTolerance = Number.EPSILON * 4 * 100;
  if (Math.abs(score) <= boundaryTolerance) return 0;
  if (Math.abs(score - 100) <= boundaryTolerance) return 100;
  return score;
}

// A displayed minimum cannot round down. Ignore floating-point noise at exact hundredths.
export function roundMinimumExamScore(score: number): number {
  const hundredths = score * 100;
  const nearest = Math.round(hundredths);
  if (nearest > 0 && Math.abs(hundredths - nearest) < 1e-8) return nearest / 100;
  return Math.ceil(hundredths) / 100;
}

function textWords(text: string) {
  return text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:(?:['’_-][\p{L}\p{N}]|[.,][\p{N}])[\p{L}\p{M}\p{N}]*)*/gu) ?? [];
}

export function keywordFrequencies(text: string, excludeCommon: boolean) {
  const common = new Set(["a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "is", "it", "of", "on", "or", "that", "the", "this", "to", "was", "were", "will", "with"]);
  const frequencies = new Map<string, number>();
  for (const token of textWords(text)) {
    const word = token.normalize("NFKC").replaceAll("’", "'").toLowerCase();
    if (!excludeCommon || !common.has(word)) frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
  }
  return [...frequencies].sort(([a, left], [b, right]) => right - left || a.localeCompare(b)).slice(0, 12);
}

export function countText(text: string) {
  const words = textWords(text);
  const sentences = text.trim() ? (text.trim().replace(/(?<=\p{N})\.(?=\p{N})/gu, '·').match(/[^.!?]+(?:[.!?]+|$)/g) ?? []).filter(value => /[\p{L}\p{N}]/u.test(value)).length : 0;
  const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).filter(value => value.trim()).length : 0;
  const characters = [...text];
  return { words: words.length, characters: characters.length, charactersWithoutSpaces: characters.filter(character => !/\s/u.test(character)).length, sentences, paragraphs };
}

export function estimateDuration(words: number, wordsPerMinute: number) {
  if (!Number.isSafeInteger(words) || words < 0 || !Number.isFinite(wordsPerMinute) || wordsPerMinute <= 0) throw new Error("Word count must be a nonnegative whole number and rate must be positive.");
  const minutes = words / wordsPerMinute;
  const seconds = Math.round(minutes * 60);
  if (!Number.isSafeInteger(seconds)) throw new Error("Duration is outside the supported numeric range.");
  return { minutes, seconds: minutes * 60, display: `${Math.floor(seconds / 60)} min ${seconds % 60} sec` };
}

export function estimateReadingAndSpeaking(wordsInput: string, readingInput: string, speakingInput: string) {
  const words = Number(wordsInput);
  if (!wordsInput.trim() || !Number.isSafeInteger(words) || words < 0) {
    return { reading: null, speaking: null, errors: ["Enter a nonnegative whole number for word count."] };
  }

  const errors: string[] = [];
  function estimate(input: string, label: string) {
    const rate = Number(input);
    if (!Number.isFinite(rate) || rate <= 0) {
      errors.push(`Enter a positive ${label} rate.`);
      return null;
    }
    try {
      return estimateDuration(words, rate).display;
    } catch {
      errors.push(`The ${label} duration is outside the supported numeric range.`);
      return null;
    }
  }
  const reading = estimate(readingInput, "reading");
  const speaking = estimate(speakingInput, "speaking");
  return { reading, speaking, errors };
}

export function estimateWordBudget(minutesInput: string, rateInput: string): number | null {
  if (!minutesInput.trim() || !rateInput.trim()) return null;
  const minutes = Number(minutesInput), rate = Number(rateInput);
  const words = Math.floor(minutes * rate);
  return Number.isFinite(minutes) && minutes > 0 && Number.isFinite(rate) && rate > 0 && Number.isSafeInteger(words) ? words : null;
}
