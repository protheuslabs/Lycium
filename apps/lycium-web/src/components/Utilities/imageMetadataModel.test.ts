import { describe, expect, it } from "vitest";
import { aspectRatioLabel, validateImageSelection } from "./imageMetadataModel";

describe("image metadata helpers", () => {
  it("validates file size and image MIME type", () => {
    expect(() => validateImageSelection("text/plain", 100)).toThrow(/JPEG, PNG, or WebP/);
    expect(() => validateImageSelection("image/gif", 100)).toThrow(/JPEG, PNG, or WebP/);
    expect(() => validateImageSelection("image/png", 21 * 1024 * 1024)).toThrow(/20 MiB/);
    expect(() => validateImageSelection("image/png", 1024)).not.toThrow();
  });
  it("reduces dimensions to a display aspect ratio", () => { expect(aspectRatioLabel(1920, 1080)).toBe("16:9"); expect(aspectRatioLabel(900, 900)).toBe("1:1"); });
});
