import { describe, expect, it } from "vitest";
import { DATAMIND_EMBED_ORIGIN, isStudyRadioCommandRequest, parseDataMindStateMessage, readStudyRadioAmbientLevels } from "./studyRadioModel";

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

  it("validates commands crossing from the utility to the shared player", () => {
    expect(isStudyRadioCommandRequest({ command: "play" })).toBe(true);
    expect(isStudyRadioCommandRequest({ command: "setVolume", value: 0.35 })).toBe(true);
    expect(isStudyRadioCommandRequest({ command: "setVolume", value: Number.NaN })).toBe(false);
    expect(isStudyRadioCommandRequest({ command: "run-script" })).toBe(false);
    expect(isStudyRadioCommandRequest(null)).toBe(false);
  });

  it("restores bounded ambient slider levels from the shared mixer settings", () => {
    expect(readStudyRadioAmbientLevels(JSON.stringify({ Rain: 42, Fireplace: 121, "Brown noise": -1, Ocean: 80 }))).toEqual({
      Rain: 42,
      Fireplace: 100,
      "Brown noise": 0,
    });
    expect(readStudyRadioAmbientLevels("invalid")).toEqual({ Rain: 0, Fireplace: 0, "Brown noise": 0 });
    expect(readStudyRadioAmbientLevels(null)).toEqual({ Rain: 0, Fireplace: 0, "Brown noise": 0 });
  });
});
