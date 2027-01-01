export type FormFieldType = "text" | "email" | "number" | "textarea" | "checkbox";
export type FormField = { id: string; label: string; type: FormFieldType; required: boolean; min?: string; max?: string; condition?: { fieldId: string; equals: string } };
export type FormValues = Record<string, string>;
export type FormSubmission = { id: string; submittedAt: string; values: FormValues };
export const FORM_TYPES: FormFieldType[] = ["text", "email", "number", "textarea", "checkbox"];

export function visibleFormFields(fields: FormField[], values: FormValues) {
  const visible: FormField[] = [];
  for (const field of fields) {
    if (!field.condition || (visible.some(f => f.id === field.condition?.fieldId) && (values[field.condition.fieldId] ?? (fields.find(f => f.id === field.condition?.fieldId)?.type === "checkbox" ? "false" : "")) === field.condition.equals)) visible.push(field);
  }
  return visible;
}

// Capture the explicit unchecked state, while omitting fields hidden by conditions.
export function formResponseValues(fields: FormField[], values: FormValues): FormValues {
  return Object.fromEntries(visibleFormFields(fields, values).filter(field =>
    field.type === "checkbox" || Object.hasOwn(values, field.id)
  ).map(field => [field.id, field.type === "checkbox" ? String(values[field.id] === "true") : values[field.id]!]));
}

export function formConstraintError(field: FormField): string | undefined {
  if (field.type === "checkbox") return;
  const min = field.min?.trim() ? Number(field.min) : undefined;
  const max = field.max?.trim() ? Number(field.max) : undefined;
  const valid = (value: number | undefined) => value === undefined || (Number.isFinite(value) && (field.type === "number" || (value >= 0 && Number.isInteger(value))));
  if (!valid(min) || !valid(max)) return field.type === "number" ? "Bounds must be finite numbers." : "Length bounds must be nonnegative whole numbers.";
  if (min !== undefined && max !== undefined && min > max) return "Minimum must not exceed maximum.";
}

export function validateFormValues(fields: FormField[], values: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of visibleFormFields(fields, values)) {
    const value = (values[field.id] ?? "").trim();
    if (field.required && (!value || (field.type === "checkbox" && value !== "true"))) { errors[field.id] = "Required."; continue; }
    if (!value || field.type === "checkbox") continue;
    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors[field.id] = "Enter a valid email.";
    if (field.type === "number" && !Number.isFinite(Number(value))) errors[field.id] = "Enter a finite number.";
    const measured = field.type === "number" ? Number(value) : value.length;
    if (field.min && measured < Number(field.min)) errors[field.id] = `Minimum ${field.min}.`;
    if (field.max && measured > Number(field.max)) errors[field.id] = `Maximum ${field.max}.`;
  }
  return errors;
}

export function formSubmissionsCsv(fields: FormField[], submissions: FormSubmission[]): string {
  const quote = (value: string) => `"${(/^[\s]*[=+\-@]/.test(value) ? "'" + value : value).replace(/"/g, '""')}"`;
  return [["Submitted at", ...fields.map(f => f.label)], ...submissions.map(s => [s.submittedAt, ...fields.map(f => s.values[f.id] ?? "")])]
    .map(row => row.map(quote).join(",")).join("\r\n");
}
