import assert from "node:assert/strict";
import { test } from "vitest";
import { decodeSubRip, formatSubtitleTime, makeSubtitleCue, parseSubtitleTime, readSubRip, writeSubRip } from "./subtitleEditorModel";

test("timecodes require valid components and round-trip millisecond precision", () => {
  assert.equal(formatSubtitleTime(parseSubtitleTime("99:59:59.999")), "99:59:59,999");
  assert.throws(() => parseSubtitleTime("00:60:10,000"));
  assert.throws(() => parseSubtitleTime("00:01:10,0"));
  assert.throws(() => makeSubtitleCue("00:00:02,000", "00:00:01,000", "Backwards"), /End time/);
  assert.throws(() => makeSubtitleCue("00:00:00,000", "00:00:01,000", "one\n\ntwo"), /blank lines/);
});

test("BOM and Windows line endings preserve multiline Unicode captions", () => {
  const sample = "\uFEFF1\r\n00:00:00,001 --> 00:00:02,000\r\nCafé\r\n你好\r\n";
  const cues = readSubRip(sample);
  assert.deepEqual(cues, [{ start: 1, end: 2000, text: "Café\n你好" }]);
  assert.deepEqual(readSubRip(writeSubRip(cues)), cues);
});

test("malformed later cues reject the whole file with a cue number", () => {
  assert.throws(() => readSubRip("1\n00:00:01,000 --> 00:00:02,000\nx\n\n2\nnot timings\ny"), /Cue 2:/);
  assert.throws(() => readSubRip(" "), /empty/);
});

test("serialization sorts by start and renumbers without changing the input", () => {
  const cues = [{ start: 2000, end: 3000, text: "Later" }, { start: 0, end: 2000, text: "First" }];
  assert.equal(writeSubRip(cues), "1\n00:00:00,000 --> 00:00:02,000\nFirst\n\n2\n00:00:02,000 --> 00:00:03,000\nLater\n");
  assert.equal(cues[0]?.text, "Later");
});

test("missing cue separators cannot swallow timing lines or generate a malformed export", () => {
  const first = "1\n00:00:01,000 --> 00:00:02,000\nOne\n";
  const second = "2\n00:00:03,000 --> 00:00:04,000\nTwo\n";
  assert.throws(() => readSubRip(first + second), /Separate numbered cues/);
  assert.equal(writeSubRip(readSubRip(first + "\n" + second)), first + "\n" + second);
  assert.equal(readSubRip(first + "Take 2 --> camera\n")[0]?.text, "One\nTake 2 --> camera");
});

test("file bytes preserve UTF-8 with BOM, but never silently replace invalid bytes", () => {
  const data = new TextEncoder().encode("\uFEFF1\n00:00:00,001 --> 00:00:02,000\nCafé\n");
  assert.equal(decodeSubRip(data.buffer)[0]?.text, "Café");
  assert.throws(() => decodeSubRip(Uint8Array.of(0x43, 0x61, 0x66, 0xe9).buffer), /UTF-8/);
});
