import { describe, expect, it } from "vitest";
import { isHostToEmbedMessage } from "./embedProtocol";

describe("native application transition messages", () => {
  it("accepts bounded video seek commands only for the video player", () => {
    const seek = { protocol: 1, type: "seek-video", applicationId: "video-player", seconds: 125.5 };
    expect(isHostToEmbedMessage(seek, "video-player")).toBe(true);
    expect(isHostToEmbedMessage(seek, "atom-studio")).toBe(false);
    expect(isHostToEmbedMessage({ ...seek, seconds: -1 }, "video-player")).toBe(false);
    expect(isHostToEmbedMessage({ ...seek, seconds: 86_401 }, "video-player")).toBe(false);
  });
  it("accepts only tokenized player commands for video embeds", () => {
    const command = { protocol: 1, type: "video-playback", applicationId: "video-player", operation: "play", token: "slide-1:cmd:1" };
    expect(isHostToEmbedMessage(command, "video-player")).toBe(true);
    expect(isHostToEmbedMessage({ ...command, operation: "pause" }, "video-player")).toBe(true);
    expect(isHostToEmbedMessage({ ...command, operation: "captions-off" }, "video-player")).toBe(true);
    expect(isHostToEmbedMessage({ ...command, operation: "set-volume", value: 0.45 }, "video-player")).toBe(true);
    expect(isHostToEmbedMessage({ ...command, operation: "set-volume", value: 1.1 }, "video-player")).toBe(false);
    expect(isHostToEmbedMessage({ ...command, operation: "set-rate", value: 1.25 }, "video-player")).toBe(true);
    expect(isHostToEmbedMessage({ ...command, operation: "set-rate", value: 2 }, "video-player")).toBe(false);
    expect(isHostToEmbedMessage({ ...command, applicationId: "slideshow" }, "slideshow")).toBe(false);
    expect(isHostToEmbedMessage({ ...command, operation: "toggle" }, "video-player")).toBe(false);
    expect(isHostToEmbedMessage({ ...command, token: "x".repeat(121) }, "video-player")).toBe(false);
  });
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
  it("accepts only bounded Reaction Studio playback commands", () => {
    const command = { protocol: 1, type: "reaction-command", applicationId: "reaction-studio", operation: "play", token: "slide-1:cue-1:play:0" };
    expect(isHostToEmbedMessage(command, "reaction-studio")).toBe(true);
    expect(isHostToEmbedMessage({ ...command, applicationId: "atom-studio" }, "atom-studio")).toBe(false);
    expect(isHostToEmbedMessage({ ...command, operation: "delete-document" }, "reaction-studio")).toBe(false);
    expect(isHostToEmbedMessage({ ...command, token: "x".repeat(121) }, "reaction-studio")).toBe(false);
  });
});
