import { describe, expect, it } from "vitest";
import { normalizePreviewUrl, validateViewport } from "./responsivePreviewModel";

describe("responsive preview helpers", () => {
  it("normalizes local paths and public web addresses", () => {
    expect(normalizePreviewUrl("/Lycium/tools", "https://lycium.example")).toBe("https://lycium.example/Lycium/tools");
    expect(normalizePreviewUrl("example.org/page", "https://lycium.example")).toBe("https://example.org/page");
  });
  it("rejects unsafe schemes and embedded credentials", () => {
    expect(() => normalizePreviewUrl("javascript:alert(1)", "https://lycium.example")).toThrow(/HTTP\(S\)/);
    expect(() => normalizePreviewUrl("https://user:pass@example.org", "https://lycium.example")).toThrow(/credentials/);
  });
  it("bounds custom viewport dimensions", () => {
    expect(validateViewport(390, 844)).toEqual({ width: 390, height: 844 });
    expect(() => validateViewport(100, 844)).toThrow(/Width must/);
    expect(() => validateViewport(390, 1600)).toThrow(/Height must/);
  });
});

it("accepts bare host and explicit port without interpreting the host as a scheme", () => {
  expect(normalizePreviewUrl("example.org:8443/demo", "https://lycium.example")).toBe("https://example.org:8443/demo");
  expect(normalizePreviewUrl("localhost:3000", "https://lycium.example")).toBe("https://localhost:3000/");
  expect(() => normalizePreviewUrl("ftp:123", "https://lycium.example")).toThrow(/HTTP/);
});
