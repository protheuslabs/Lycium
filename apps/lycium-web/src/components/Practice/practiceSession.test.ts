import { describe, expect, it } from "vitest";
import { practiceCatalog } from "./practiceEngine";
import { groupMissedPractice, missedPracticeQueue, normalizePracticeSession, startMissedReview, startSession } from "./practiceSession";

describe("targeted practice review", () => {
  it("groups incorrect attempts by concept and queues each exact missed seed once", () => {
    const first = practiceCatalog[0];
    const second = practiceCatalog.find(skill => skill.id !== first.id)!;
    const session = startSession([first, second], 0, "guided", 4);
    session.attempts = [
      { skillId: first.id, version: first.version, seed: 17, stage: "answer", response: "wrong", result: "incorrect", assisted: false },
      { skillId: first.id, version: first.version, seed: 17, stage: "answer", response: "wrong again", result: "incorrect", assisted: false },
      { skillId: first.id, version: first.version, seed: 18, stage: "calculation", response: "wrong", result: "incorrect", assisted: true },
      { skillId: second.id, version: second.version, seed: 29, stage: "answer", response: "wrong", result: "incorrect", assisted: false },
      { skillId: second.id, version: second.version, seed: 30, stage: "answer", response: "right", result: "correct", assisted: false },
    ];

    const queue = missedPracticeQueue(session);
    expect(queue).toEqual([
      { skillId: first.id, seed: 17 },
      { skillId: first.id, seed: 18 },
      { skillId: second.id, seed: 29 },
    ]);
    expect(groupMissedPractice(session)).toEqual([
      { skillId: first.id, title: first.title, category: first.version === 3 ? first.metadata?.topic ?? first.category : first.category, count: 2 },
      { skillId: second.id, title: second.title, category: second.version === 3 ? second.metadata?.topic ?? second.category : second.category, count: 1 },
    ]);

    const retry = startMissedReview(session, queue);
    expect(retry.reviewQueue).toEqual(queue);
    expect(retry.length).toBe(3);
    expect(retry.mode).toBe("guided");
    expect(normalizePracticeSession(JSON.parse(JSON.stringify(retry)))?.reviewQueue).toEqual(queue);
  });

  it("rejects malformed targeted retry schedules when restoring a saved session", () => {
    const session = startSession([practiceCatalog[0]], 0);
    expect(normalizePracticeSession({ ...session, reviewQueue: [{ skillId: "missing", seed: 4 }] })).toBeNull();
    expect(normalizePracticeSession({ ...session, reviewQueue: [{ skillId: practiceCatalog[0].id, seed: -1 }] })).toBeNull();
  });
});
