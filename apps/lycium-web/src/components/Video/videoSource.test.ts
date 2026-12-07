import { describe, expect, it } from "vitest";
import { isDirectVideoUrl, isSupportedVideoUrl, isValidVideoReference, youtubeVideoId } from "./videoSource";

describe("video source validation", () => {
  it("accepts direct HTTPS media and exact supported YouTube hosts", () => {
    expect(isDirectVideoUrl("https://media.example/lesson.mp4?token=abc")).toBe(true);
    expect(isSupportedVideoUrl("https://www.youtube.com/watch?v=abcdefghijk")).toBe(true);
    expect(youtubeVideoId("https://youtu.be/abcdefghijk")).toBe("abcdefghijk");
  });

  it("rejects deceptive hosts, invalid IDs, and arbitrary iframe URLs", () => {
    expect(youtubeVideoId("https://notyoutube.com/watch?v=abcdefghijk")).toBeNull();
    expect(youtubeVideoId("https://youtube.com.evil.example/embed/abcdefghijk")).toBeNull();
    expect(youtubeVideoId("https://youtube.com/embed/short")).toBeNull();
    expect(isSupportedVideoUrl("https://media.example/lesson.html")).toBe(false);
    expect(isSupportedVideoUrl("http://media.example/lesson.mp4")).toBe(false);
  });

  it("bounds transcript, WebVTT captions, and clip chapter metadata", () => {
    const reference = { url: "https://media.example/lesson.mp4", title: "Lesson", mode: "excerpt", startSeconds: 750, endSeconds: 855, transcript: "A reviewed transcript.", transcriptUrl: "https://media.example/lesson.txt", captionTracks: [{ src: "https://media.example/lesson.vtt", label: "English", language: "en", default: true }], chapters: [{ startSeconds: 750, title: "Opening" }, { startSeconds: 810, title: "Worked example" }] };
    expect(isValidVideoReference(reference)).toBe(true);
    expect(isValidVideoReference({ ...reference, chapters: [{ startSeconds: 900, title: "Outside clip" }] })).toBe(false);
    expect(isValidVideoReference({ ...reference, captionTracks: [{ src: "javascript:alert(1)", label: "bad", language: "en" }] })).toBe(false);
    expect(isValidVideoReference({ ...reference, transcript: "x".repeat(100_001) })).toBe(false);
  });
});
