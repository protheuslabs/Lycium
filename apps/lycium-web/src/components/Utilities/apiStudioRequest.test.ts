import { expect, test } from "vitest";
import { parseApiHeaders, apiRequestBody } from "./apiStudioRequest";
test("request headers preserve explicit strings and reject ambiguous JSON values", () => {
  expect(parseApiHeaders('{"X-Count":"001","X-Empty":""}').get("x-count")).toBe("001");
  expect(parseApiHeaders('{"X-Empty":""}').get("x-empty")).toBe("");
  for (const value of ["null", "[]", '{"X":42}', '{"X":{"nested":1}}', '{"X":["a","b"]}', '{"X":false}']) {
    expect(() => parseApiHeaders(value)).toThrow(/Headers must|must have a string/);
  }
  expect(() => parseApiHeaders('{"bad name":"x"}')).toThrow();
});

test("preserves whitespace-only text payloads without assigning bodies to GET or HEAD", () => {
  expect(apiRequestBody("POST", " \r\n")).toBe(" \r\n");
  expect(apiRequestBody("PATCH", "")).toBeUndefined();
  expect(apiRequestBody("GET", "data")).toBeUndefined();
  expect(apiRequestBody("HEAD", "data")).toBeUndefined();
});
