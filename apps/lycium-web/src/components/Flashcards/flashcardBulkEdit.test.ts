import { expect, it } from "vitest";
import { replaceCardText } from "./flashcardBulkEdit";
it("edits only selected cards without changing identity or creating empty sides", () => {
  const cards=[{id:"a",front:"old",back:"answer",createdAt:"1",updatedAt:"1"},{id:"b",front:"old",back:"answer",createdAt:"1",updatedAt:"1"}];
  expect(replaceCardText(cards,new Set(["a"]),"front","old","new","2")).toMatchObject({changed:1,cards:[{id:"a",front:"new",updatedAt:"2"},{id:"b",front:"old"}]});
  expect(replaceCardText(cards,new Set(["a"]),"front","old","","2").changed).toBe(0);
});
