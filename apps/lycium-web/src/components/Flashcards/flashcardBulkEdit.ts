import type { Flashcard } from "./flashcardDomain";
export function replaceCardText(cards: readonly Flashcard[], ids: ReadonlySet<string>, side: "front" | "back", find: string, replacement: string, now: string) {
  if (!find || find === replacement) return { cards: [...cards], changed: 0 };
  let changed = 0;
  const next = cards.map(card => {
    if (!ids.has(card.id) || !card[side].includes(find)) return card;
    const value = card[side].split(find).join(replacement);
    if (!value.trim()) return card;
    changed++;
    return { ...card, [side]: value, updatedAt: now };
  });
  return { cards: next, changed };
}
