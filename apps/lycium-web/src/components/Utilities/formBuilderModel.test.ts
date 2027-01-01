import { expect, it } from "vitest";
import { formConstraintError, formResponseValues, formSubmissionsCsv, validateFormValues, visibleFormFields, type FormField } from "./formBuilderModel";
const fields: FormField[] = [
  { id: "a", label: "Continue", type: "checkbox", required: false },
  { id: "b", label: "Count", type: "number", required: true, min: "2", condition: { fieldId: "a", equals: "true" } },
];
it("validates only visible fields and enforces bounds", () => {
  expect(visibleFormFields(fields, {}).length).toBe(1);
  expect(validateFormValues(fields, { a: "true", b: "1" })).toEqual({ b: "Minimum 2." });
  expect(validateFormValues(fields, { a: "false" })).toEqual({});
});
it("escapes CSV and spreadsheet formulas", () => {
  expect(formSubmissionsCsv(fields, [{ id: "x", submittedAt: "today", values: { a: "=1+1", b: 'a,"b"' } }])).toContain('"\'=1+1"');
});

it("records the default unchecked value for visible checkboxes, but never hidden fields", () => {
  expect(formResponseValues(fields, { b: "stale" })).toEqual({ a: "false" });
  expect(formResponseValues(fields, { a: "true", b: "3" })).toEqual({ a: "true", b: "3" });
});
it("rejects impossible form constraints before authoring output", () => {
  expect(formConstraintError({ ...fields[1]!, min: "4", max: "2" })).toMatch(/Minimum/);
  expect(formConstraintError({ ...fields[1]!, type: "text", min: "1.5" })).toMatch(/whole/);
  expect(formConstraintError({ ...fields[1]!, min: "-2.5", max: "4.5" })).toBeUndefined();
});
