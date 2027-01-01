import { describe, expect, it } from "vitest";
import { compareSha256, formatByteSize, parseExpectedSha256Manifest } from "./fileChecksumModel";

describe("file checksum helpers", () => {
  const digest = "a".repeat(64);
  it("compares normalized SHA-256 digests", () => { expect(compareSha256(` ${digest.toUpperCase()} `, digest)).toBe("match"); expect(compareSha256("b".repeat(64), digest)).toBe("mismatch"); expect(compareSha256("nope", digest)).toBe("invalid"); });
  it("formats byte sizes", () => { expect(formatByteSize(512)).toBe("512 B"); expect(formatByteSize(1024)).toBe("1 KB"); });
  it("reads Lycium JSON and common SHA-256 sidecar manifests", () => {
    expect(parseExpectedSha256Manifest(JSON.stringify({ hashes: { "SHA-256": digest.toUpperCase() } }))).toBe(digest);
    expect(parseExpectedSha256Manifest(`${digest} *archive.zip`)).toBe(digest);
    expect(parseExpectedSha256Manifest(`SHA256 (archive.zip) = ${digest}`)).toBe(digest);
    expect(() => parseExpectedSha256Manifest("not a digest")).toThrow(/valid SHA-256/i);
  });
});

it("rejects malformed BSD checksum lines rather than accepting trailing fields", () => {
  expect(() => parseExpectedSha256Manifest("SHA256 (archive.zip) = " + "a".repeat(64) + " garbage")).toThrow(/valid SHA-256/);
});

it("selects a unique named SHA-256 record in a multi-file sidecar", () => {
  const a = "a".repeat(64), b = "b".repeat(64);
  const manifest = `${a}  downloads/one.txt
${b} *two.txt`;
  expect(parseExpectedSha256Manifest(manifest, "two.txt")).toBe(b);
  expect(parseExpectedSha256Manifest(manifest, "one.txt")).toBe(a);
  expect(parseExpectedSha256Manifest(`${manifest}\n${a}   spaced.txt `, " spaced.txt ")).toBe(a);
  expect(() => parseExpectedSha256Manifest(manifest, "missing.txt")).toThrow(/No SHA-256 entry/);
  expect(() => parseExpectedSha256Manifest(`${manifest}
${a}  other/two.txt`, "two.txt")).toThrow(/Multiple checksum entries/);
});
