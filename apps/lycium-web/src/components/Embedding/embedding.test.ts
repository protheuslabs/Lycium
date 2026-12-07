import { describe, expect, it } from "vitest";
import { constrainEmbedPermissions, isEmbedApplicationId, isEmbedToHostMessage, isHostToEmbedMessage, type HostToEmbedMessage } from "./embedProtocol";
import { fitProportionally } from "./proportionalLayout";

describe("native application embedding", () => {
  it("keeps the largest uniform scale within a width and height constraint", () => {
    expect(fitProportionally(1000, 500, 1440, 900)).toEqual({ scale: 500 / 900, width: 800, height: 500, left: 100, top: 0 });
    expect(fitProportionally(900, 900, 1440, 900)).toEqual({ scale: 900 / 1440, width: 900, height: 562.5, left: 0, top: 168.75 });
  });

  it("returns an empty fit for collapsed or invalid parent dimensions", () => {
    expect(fitProportionally(0, 500, 1440, 900)).toEqual({ scale: 0, width: 0, height: 0, left: 0, top: 0 });
    expect(fitProportionally(Number.NaN, 500, 1440, 900).scale).toBe(0);
  });

  it("validates the message version, application identity, and required permission booleans", () => {
    const init: HostToEmbedMessage = { protocol: 1, type: "initialize", applicationId: "periodic-table", config: { selectedSymbols: ["Cl"] }, permissions: { allowInteraction: true, allowAssistance: false }, theme: "light" };
    expect(isEmbedApplicationId("periodic-table")).toBe(true);
    expect(isEmbedApplicationId("assessment")).toBe(true);
    expect(isEmbedApplicationId("molecule-studio")).toBe(true);
    expect(isEmbedApplicationId("unknown")).toBe(false);
    expect(isHostToEmbedMessage(init, "periodic-table")).toBe(true);
    expect(isHostToEmbedMessage(init, "atom-studio")).toBe(false);
    const assessmentInit: HostToEmbedMessage = { protocol: 1, type: "initialize", applicationId: "assessment", config: { assessmentDocument: {} }, permissions: { allowInteraction: true, allowAssistance: false }, theme: "auto" };
    expect(isHostToEmbedMessage(assessmentInit, "assessment")).toBe(true);
    expect(isHostToEmbedMessage({ ...init, protocol: 2 }, "periodic-table")).toBe(false);
    expect(isHostToEmbedMessage({ ...init, permissions: { allowInteraction: "yes", allowAssistance: true } }, "periodic-table")).toBe(false);
    expect(isEmbedToHostMessage({ protocol: 1, type: "ready", applicationId: "atom-studio" })).toBe(true);
    expect(isEmbedToHostMessage({ protocol: 1, type: "resize", applicationId: "slideshow", height: 640 })).toBe(true);
    expect(isEmbedToHostMessage({ protocol: 1, type: "resize", applicationId: "slideshow", height: 10 })).toBe(false);
    expect(isEmbedToHostMessage({ protocol: 1, type: "resize", applicationId: "slideshow", height: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isEmbedToHostMessage({ protocol: 1, type: "scroll", applicationId: "slideshow", deltaY: 640 })).toBe(true);
    expect(isEmbedToHostMessage({ protocol: 1, type: "scroll", applicationId: "slideshow", deltaY: 1201 })).toBe(false);
    expect(isEmbedToHostMessage({ protocol: 1, type: "scroll", applicationId: "atom-studio", deltaY: 120 })).toBe(false);
    expect(isEmbedToHostMessage({ protocol: 1, type: "unknown", applicationId: "atom-studio" })).toBe(false);
  });

  it("allows bounded full-population state snapshots without raising other embed limits", () => {
    const state = { documentId: "particle-test", elapsed: 1, particles: Array.from({ length: 300 }, (_, index) => [`particle-${String(index).padStart(3, "0")}-identity-${"x".repeat(45)}`, "population", index + 0.123456, index + 0.654321, 1.234567, -1.234567]), measurements: { count: 300 } };
    const message = { protocol: 1, type: "state", applicationId: "particle-studio", state };
    expect(JSON.stringify(message).length).toBeGreaterThan(24_000);
    expect(JSON.stringify(message).length).toBeLessThan(96_000);
    expect(isEmbedToHostMessage(message)).toBe(true);
    expect(isEmbedToHostMessage({ protocol: 1, type: "state", applicationId: "atom-studio", state: "x".repeat(24_001) })).toBe(false);
  });

  it("prevents a nested application from restoring permissions denied by its host", () => {
    expect(constrainEmbedPermissions({ allowInteraction: false, allowAssistance: false }, { allowInteraction: true, allowAssistance: true })).toEqual({ allowInteraction: false, allowAssistance: false });
    expect(constrainEmbedPermissions({ allowInteraction: true, allowAssistance: false }, { allowInteraction: true, allowAssistance: true })).toEqual({ allowInteraction: true, allowAssistance: false });
    const nestedSlide = constrainEmbedPermissions({ allowInteraction: true, allowAssistance: false }, { allowInteraction: true, allowAssistance: true });
    expect(constrainEmbedPermissions(nestedSlide, { allowInteraction: true, allowAssistance: true })).toEqual({ allowInteraction: true, allowAssistance: false });
  });
});
