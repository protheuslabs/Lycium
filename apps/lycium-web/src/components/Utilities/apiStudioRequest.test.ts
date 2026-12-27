import { expect, test } from "vitest";
import { parseApiHeaders } from "./apiStudioRequest";
test("request headers preserve explicit strings and reject ambiguous JSON values", () => {
  expect(parseApiHeaders('{"X-Count":"001","X-Empty":""}').get("x-count")).toBe("001");
  expect(parseApiHeaders('{"X-Empty":""}').get("x-empty")).toBe("");
  for (const value of ["null", "[]", '{"X":42}', '{"X":{"nested":1}}', '{"X":["a","b"]}', '{"X":false}']) {
    expect(() => parseApiHeaders(value)).toThrow(/Headers must|must have a string/);
  }
  expect(() => parseApiHeaders('{"bad name":"x"}')).toThrow();
});
