import { describe, expect, it } from "vitest";
import { parseSrt, subtitleTimestampMs } from "./subtitleEditorModel";

describe("Subtitle Editor SRT helpers", () => {
  it("parses BOM and CRLF files, retains multiline cue text, and sorts by start time", () => {
    const cues = parseSrt("\uFEFF2\r\n00:00:05,000 --> 00:00:06,000\r\nsecond line\r\ncontinued\r\n\r\n1\r\n00:00:01,000 --> 00:00:02,000\r\nfirst line");
    expect(cues.map((cue) => cue.text)).toEqual(["first line", "second line\ncontinued"]);
  });

  it("rejects malformed cues and invalid ranges", () => {
    expect(() => parseSrt("not an SRT cue")).toThrow(/Could not read SRT cue 1/);
    expect(() => parseSrt("1\n00:00:02,000 --> 00:00:01,000\nbackwards")).toThrow(/invalid time range/);
  });

  it("parses timestamps without allowing out-of-range minute or second fields", () => {
    expect(subtitleTimestampMs("01:02:03,004")).toBe(3_723_004);
    expect(subtitleTimestampMs("00:60:00,000")).toBeNull();
  });
});
