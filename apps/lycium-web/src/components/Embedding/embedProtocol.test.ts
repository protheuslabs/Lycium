import { describe, expect, it } from "vitest";
import { isHostToEmbedMessage } from "./embedProtocol";

describe("native application transition messages", () => {
  it("accepts bounded validated-document transitions for supported native apps", () => {
    const atom = { protocol: 1, type: "transition-to", applicationId: "atom-studio", config: { atomDocument: { version: 1 } }, transitionId: "slide-2" };
    expect(isHostToEmbedMessage(atom, "atom-studio")).toBe(true);
    expect(isHostToEmbedMessage({ ...atom, applicationId: "blackboard", config: { blackboardDocument: {} } }, "blackboard")).toBe(true);
    expect(isHostToEmbedMessage({ ...atom, applicationId: "molecule-studio", config: { moleculeDocument: { version: 1 } }, instant: true }, "molecule-studio")).toBe(true);
    expect(isHostToEmbedMessage({ ...atom, applicationId: "molecule-studio", config: { atomDocument: {} } }, "molecule-studio")).toBe(false);
    expect(isHostToEmbedMessage({ ...atom, instant: "yes" }, "atom-studio")).toBe(false);
    expect(isHostToEmbedMessage({ ...atom, transitionId: "x".repeat(121) }, "atom-studio")).toBe(false);
    expect(isHostToEmbedMessage({ ...atom, config: null }, "atom-studio")).toBe(false);
  });
});
