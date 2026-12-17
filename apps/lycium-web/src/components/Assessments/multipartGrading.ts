export type MultipartPart = {
  id: string;
  prompt: string;
  weight: number;
  interaction: { type: "numeric"; answer: number; tolerance: number } |
    { type: "choice"; options: string[]; answer: number };
  feedback: string;
  when?: { partId: string; outcome: "correct" | "incorrect" };
  carriedForward?: { partId: string; operation: "add" | "subtract" | "multiply" | "divide"; operand: number; credit: number };
};

export type MultipartDefinition = { parts: MultipartPart[] };
export type PartGrade = { id: string; status: "correct" | "incorrect" | "method-credit" | "unanswered" | "skipped"; points: number; maxPoints: number; feedback: string };
export type MultipartGrade = { parts: PartGrade[]; score: number; maxScore: number; complete: boolean };

export function parseNumericResponse(input: string): number | undefined {
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  const terms = input.trim().split("/");
  if (terms.length > 2 || terms.some(term => !decimal.test(term.trim()))) return undefined;
  const value = terms.length === 2 ? Number(terms[0]) / Number(terms[1]) : Number(terms[0]);
  return Number.isFinite(value) ? value : undefined;
}

export function parseMultipartDefinition(value: unknown): MultipartDefinition {
  if (!value || typeof value !== "object" || !("parts" in value) || !Array.isArray(value.parts) || value.parts.length < 2 || value.parts.length > 30)
    throw new Error("Multipart questions require 2–30 parts.");
  const seen = new Map<string, MultipartPart>();
  for (const part of value.parts as MultipartPart[]) {
    if (!part || typeof part.id !== "string" || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(part.id) || seen.has(part.id) ||
      typeof part.prompt !== "string" || !part.prompt.trim() || typeof part.feedback !== "string" || !part.feedback.trim() ||
      !Number.isFinite(part.weight) || part.weight <= 0 || !part.interaction) throw new Error("Invalid multipart part.");
    const interaction = part.interaction;
    if (interaction.type === "numeric") {
      if (!Number.isFinite(interaction.answer) || !Number.isFinite(interaction.tolerance) || interaction.tolerance < 0) throw new Error("Invalid numeric grading.");
    } else if (interaction.type === "choice") {
      if (!Array.isArray(interaction.options) || interaction.options.length < 2 || interaction.options.some(option => typeof option !== "string" || !option.trim()) ||
        new Set(interaction.options).size !== interaction.options.length || !Number.isInteger(interaction.answer) || interaction.answer < 0 || interaction.answer >= interaction.options.length)
        throw new Error("Invalid choice grading.");
    } else throw new Error("Unsupported multipart interaction.");
    if (part.when && (!seen.has(part.when.partId) || !["correct", "incorrect"].includes(part.when.outcome))) throw new Error("A branch must refer to an earlier part.");
    if (part.carriedForward) {
      const carry = part.carriedForward;
      if (interaction.type !== "numeric" || seen.get(carry.partId)?.interaction.type !== "numeric" ||
        !["add", "subtract", "multiply", "divide"].includes(carry.operation) || !Number.isFinite(carry.operand) ||
        (carry.operation === "divide" && carry.operand === 0) || !Number.isFinite(carry.credit) || carry.credit <= 0 || carry.credit >= part.weight)
        throw new Error("Invalid carried-forward policy.");
    }
    seen.set(part.id, part);
  }
  return value as MultipartDefinition;
}

export function gradeMultipart(definition: MultipartDefinition, responses: Record<string, string>): MultipartGrade {
  parseMultipartDefinition(definition);
  const grades: PartGrade[] = [];
  const byId = new Map<string, PartGrade>();
  for (const part of definition.parts) {
    const prerequisite = part.when ? byId.get(part.when.partId) : undefined;
    const eligible = !part.when || (prerequisite && (part.when.outcome === "correct" ? prerequisite.status === "correct" :
      ["incorrect", "method-credit"].includes(prerequisite.status)));
    let grade: PartGrade = { id: part.id, status: "skipped", points: 0, maxPoints: 0, feedback: "" };
    if (eligible) {
      const response = responses[part.id]?.trim() ?? "";
      const interaction = part.interaction;
      const numeric = parseNumericResponse(response);
      const correct = response !== "" && (interaction.type === "choice"
        ? /^\d+$/.test(response) && Number(response) === interaction.answer
        : numeric !== undefined && Math.abs(numeric - interaction.answer) <= interaction.tolerance + Number.EPSILON * Math.max(1, Math.abs(interaction.answer)) * 4);
      grade = { id: part.id, status: !response ? "unanswered" : correct ? "correct" : "incorrect",
        points: correct ? part.weight : 0, maxPoints: part.weight, feedback: !response ? "" : part.feedback };
      const carry = part.carriedForward;
      if (!correct && response && interaction.type === "numeric" && numeric !== undefined && carry && ["incorrect", "method-credit"].includes(byId.get(carry.partId)?.status ?? "")) {
        const previous = parseNumericResponse(responses[carry.partId] ?? "");
        if (previous !== undefined) {
          const derived = carry.operation === "add" ? previous + carry.operand : carry.operation === "subtract" ? previous - carry.operand :
            carry.operation === "multiply" ? previous * carry.operand : previous / carry.operand;
          if (Number.isFinite(derived) && Math.abs(numeric - derived) <= interaction.tolerance + Number.EPSILON * Math.max(1, Math.abs(derived)) * 4) {
            grade = { ...grade, status: "method-credit", points: carry.credit, feedback: `Method credit: your calculation follows your earlier result. ${part.feedback}` };
          }
        }
      }
    }
    grades.push(grade); byId.set(part.id, grade);
  }
  return { parts: grades, score: grades.reduce((sum, part) => sum + part.points, 0),
    maxScore: grades.reduce((sum, part) => sum + part.maxPoints, 0), complete: grades.every(part => part.status !== "unanswered") };
}

export function exampleMultipart(): MultipartDefinition {
  return { parts: [
    { id: "a", prompt: "A sample has mass 12 g and volume 4 cm³. What is its density in g/cm³?", weight: 2,
      interaction: { type: "numeric", answer: 3, tolerance: 0 }, feedback: "Density is mass divided by volume: 12/4 = 3 g/cm³." },
    { id: "b", prompt: "Using your density from part A, what mass in grams would 5 cm³ of the sample have?", weight: 2,
      interaction: { type: "numeric", answer: 15, tolerance: 0 }, feedback: "Mass equals density times volume, so 3 × 5 = 15 g.",
      carriedForward: { partId: "a", operation: "multiply", operand: 5, credit: 1 } },
  ] };
}
