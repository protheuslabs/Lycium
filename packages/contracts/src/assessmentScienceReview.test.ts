import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const batch = JSON.parse(readFileSync(new URL("../../../assessment-bank/candidates/act-science-release2.json", import.meta.url), "utf8"));
// Independent checks derive answers from stimulus measurements or the stated experimental controls.
const expectedAnswers = (tables: (string[][] | null)[]): string[] => {
  const n = (group: number, row: number, column: number) => Number(tables[group]![row]![column]);
  const maxRow = (group: number, column: number) => tables[group]!.slice(1).reduce((best, row) => Number(row[column]) > Number(best[column]) ? row : best);
  return [
    maxRow(0, 2)[0]!, `${n(0, 2, 1) - n(0, 2, 2)}°C`, "Repeat with equal water volumes and identical cups, varying only the covering.",
    `${maxRow(1, 2)[0]} hours/day`, `${n(1, 2, 2) - n(1, 2, 1)} cells/mL`, "Across the tested conditions, longer light exposure was associated with greater growth.",
    "It halves.", `${n(2, 3, 0) * n(2, 3, 2)} N`, `${n(2, 3, 1) / 6} m/s²`,
    `${maxRow(3, 2)[0]}°C`, `${n(3, 3, 2) - n(3, 1, 2)} g`, "To compare salt solubility at different temperatures on the same basis.",
    `${n(4, 2, 2) / n(4, 2, 1)} s`, `${maxRow(4, 2)[0]} cm`, "The period is proportional to the square root of length.",
    "A", `${n(5, 2, 2) - n(5, 1, 2)} cm`, "The individual plant heights and number of plants per group",
    "Mulch", `${n(6, 1, 2) - n(6, 2, 2)} g`, "Use the same surface and vary only the slope across trays.",
    `${n(7, 2, 2)} A`, "It becomes one-third as large.", `${n(7, 1, 1) / 12} A`,
    maxRow(8, 2)[0]!, `${n(8, 1, 2) - n(8, 3, 2)} mg/L`, "Other conditions may differ among sites, and each site was measured only once.",
    "The pole is 5 m tall in both months.", "The Sun's elevation angle at noon in both months", "The observations favor Model A over Model B.",
    "Both light exposure and water amount differed.", "Vary light and water independently across otherwise identical pots.", "Model A",
    "10 g with yeast versus 10 g without yeast", `${n(11, 3, 2) - n(11, 2, 2)} mL`, "The 10 g yeast mixture produced more gas than the 0 g yeast mixture.",
  ];
};
describe("ACT Science independent scenario checks", () => {
  it("keeps the published revisions identical to the checked source", () => {
    const bank = JSON.parse(readFileSync(new URL("../../../assessment-bank/v1/questions/ACT/science.json", import.meta.url), "utf8"));
    for (const question of batch.questions) {
      const published = bank.questions.find((item: { id: string; revision: number }) => item.id === question.id && item.revision === question.revision);
      expect(published).toEqual({ ...question, publicationStatus: "published" });
    }
    for (const stimulus of batch.stimuli) {
      const published = bank.stimuli.find((item: { id: string; revision: number }) => item.id === stimulus.id && item.revision === stimulus.revision);
      expect(published).toEqual({ ...stimulus, publicationStatus: "published" });
    }
  });

  it("matches each answer to independently computed measurements and controls", () => {
    const tables = batch.stimuli.map((stimulus: { content: { rows: string[][] } | string }) => typeof stimulus.content === "string" ? null : stimulus.content.rows);
    const expected = expectedAnswers(tables);
    expect(batch.questions).toHaveLength(expected.length);
    batch.questions.forEach((question: { interaction: { options: { id: string; text: string }[]; answerOptionId: string }; stimulusId: string }, index: number) => {
      const interaction = question.interaction;
      expect(interaction.options.find(option => option.id === interaction.answerOptionId)?.text, `Question ${index + 1}`).toBe(expected[index]);
      expect(new Set(interaction.options.map(option => option.text)).size).toBe(4);
      expect(batch.stimuli.some((stimulus: { id: string }) => stimulus.id === question.stimulusId)).toBe(true);
    });
  });
});
