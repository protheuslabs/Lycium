import { describe, expect, it } from "vitest";
import { DATAMIND_EMBED_ORIGIN, parseDataMindStateMessage } from "./studyRadioModel";

describe("DataMind FM message adapter", () => {
  const frame = {};
  const stateMessage = {
    type: "dmfm:state",
    state: { playing: true, muted: false, volume: 0.7 },
    nowPlaying: { title: "A quiet study" },
  };

  it("accepts state only from the configured origin and current iframe", () => {
    expect(parseDataMindStateMessage(DATAMIND_EMBED_ORIGIN, frame, frame, stateMessage)).toEqual({
      playing: true,
      muted: false,
      volume: 0.7,
      title: "A quiet study",
    });
    expect(parseDataMindStateMessage("https://example.com", frame, frame, stateMessage)).toBeNull();
    expect(parseDataMindStateMessage(DATAMIND_EMBED_ORIGIN, {}, frame, stateMessage)).toBeNull();
  });

  it("rejects unrelated and malformed messages", () => {
    expect(parseDataMindStateMessage(DATAMIND_EMBED_ORIGIN, frame, frame, { ...stateMessage, type: "other" })).toBeNull();
    expect(parseDataMindStateMessage(DATAMIND_EMBED_ORIGIN, frame, frame, { type: "dmfm:state", state: null })).toBeNull();
    expect(parseDataMindStateMessage(DATAMIND_EMBED_ORIGIN, frame, frame, null)).toBeNull();
  });

  it("clamps external volume values and handles an offline station", () => {
    expect(parseDataMindStateMessage(DATAMIND_EMBED_ORIGIN, frame, frame, {
      type: "dmfm:state",
      state: { playing: false, muted: true, volume: 4 },
      nowPlaying: null,
    })).toEqual({ playing: false, muted: true, volume: 1, title: "Live station" });
  });
});
