import { expect, it } from "vitest";
import { formSubmissionsCsv, validateFormValues, visibleFormFields, type FormField } from "./formBuilderModel";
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
