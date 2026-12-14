import { describe, expect, it } from "vitest";
import { groupLibrarySubjects } from "./librarySubjectTaxonomy";

describe("groupLibrarySubjects", () => {
  it("groups only present source subjects while preserving their exact labels", () => {
    const sourceSubjects = [["Chemistry", "General Chemistry"], ["Computer Science", "Ethics"]];
    expect(groupLibrarySubjects(sourceSubjects)).toEqual([
      { label: "Natural sciences", subjects: ["Chemistry", "General Chemistry"] },
      { label: "Computer science", subjects: ["Computer Science"] },
      { label: "Humanities", subjects: ["Ethics"] },
    ]);
    expect(sourceSubjects[0]).toEqual(["Chemistry", "General Chemistry"]);
  });

  it("keeps unknown source classifications discoverable without creating empty groups", () => {
    expect(groupLibrarySubjects([["Zoology", "Marine studies"]])).toEqual([
      { label: "Natural sciences", subjects: ["Zoology"] },
      { label: "Other subjects", subjects: ["Marine studies"] },
    ]);
    expect(groupLibrarySubjects([[]])).toEqual([]);
  });

  it("gives disciplines present in the Library catalog first-class browse groups", () => {
    expect(groupLibrarySubjects([[
      "Law - Contract Law",
      "Education - Higher Education",
      "Environmental Studies",
      "Library Science",
      "Humanities - Arts",
    ]])).toEqual([
      { label: "Education", subjects: ["Education - Higher Education"] },
      { label: "Environmental studies", subjects: ["Environmental Studies"] },
      { label: "Law", subjects: ["Law - Contract Law"] },
      { label: "Library & information science", subjects: ["Library Science"] },
      { label: "Arts & music", subjects: ["Humanities - Arts"] },
    ]);
  });
});
