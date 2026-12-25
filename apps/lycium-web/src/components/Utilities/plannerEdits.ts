export type Chore = { id: string; title: string; frequency: "Daily" | "Weekly" | "Monthly"; done: boolean };
export type GiftItem = { id: string; recipient: string; idea: string; budget: number; bought: boolean };
export type EventTask = { id: string; title: string; done: boolean };
export type Guest = { id: string; name: string; rsvp: "Invited" | "Going" | "Maybe" | "Declined" };

export function editChore(items: Chore[], id: string, title: string, frequency: Chore["frequency"]) {
  const name = title.trim();
  if (!name || name.length > 100 || !["Daily", "Weekly", "Monthly"].includes(frequency)) return items;
  return items.map(item => item.id === id ? { ...item, title: name, frequency } : item);
}
export function editGift(items: GiftItem[], id: string, fields: Pick<GiftItem, "recipient" | "idea" | "budget">) {
  const recipient = fields.recipient.trim(), idea = fields.idea.trim();
  if (!recipient || !idea || recipient.length > 100 || idea.length > 150 || !Number.isFinite(fields.budget) || fields.budget < 0) return items;
  return items.map(item => item.id === id ? { ...item, recipient, idea, budget: fields.budget } : item);
}
export function editEventTask(items: EventTask[], id: string, title: string) {
  const name = title.trim();
  return name && name.length <= 150 ? items.map(item => item.id === id ? { ...item, title: name } : item) : items;
}
export function renameGuest(items: Guest[], id: string, name: string) {
  const cleaned = name.trim();
  return cleaned && cleaned.length <= 100 ? items.map(item => item.id === id ? { ...item, name: cleaned } : item) : items;
}
