import { describe, expect, it } from "vitest";
import { compareSha256, formatByteSize } from "./fileChecksumModel";

describe("file checksum helpers", () => {
  const digest = "a".repeat(64);
  it("compares normalized SHA-256 digests", () => { expect(compareSha256(` ${digest.toUpperCase()} `, digest)).toBe("match"); expect(compareSha256("b".repeat(64), digest)).toBe("mismatch"); expect(compareSha256("nope", digest)).toBe("invalid"); });
  it("formats byte sizes", () => { expect(formatByteSize(512)).toBe("512 B"); expect(formatByteSize(1024)).toBe("1 KB"); });
});
