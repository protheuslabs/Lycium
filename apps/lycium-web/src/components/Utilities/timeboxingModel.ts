export type Timebox = { id: string; title: string; date: string; startMinute: number; endMinute: number; done: boolean };
export type TimeboxData = { blocks: Timebox[] };

export const DEFAULT_TIMEBOX_DATA: TimeboxData = { blocks: [] };

export function addTimebox(data: TimeboxData, block: Timebox): TimeboxData {
  if (!block.title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(block.date) || block.startMinute < 0 || block.endMinute > 1440 || block.endMinute <= block.startMinute) return data;
  if (data.blocks.some(item => item.date === block.date && block.startMinute < item.endMinute && block.endMinute > item.startMinute)) return data;
  return { blocks: [...data.blocks, { ...block, title: block.title.trim() }].sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute) };
}

export function toggleTimebox(data: TimeboxData, id: string): TimeboxData {
  return { blocks: data.blocks.map(block => block.id === id ? { ...block, done: !block.done } : block) };
}

export function moveTimebox(data: TimeboxData, id: string, startMinute: number): TimeboxData {
  const current = data.blocks.find(block => block.id === id);
  if (!current) return data;
  const duration = current.endMinute - current.startMinute;
  if (!Number.isInteger(startMinute) || startMinute < 0 || startMinute + duration > 1440) return data;
  if (data.blocks.some(item => item.id !== id && item.date === current.date && startMinute < item.endMinute && startMinute + duration > item.startMinute)) return data;
  return { blocks: data.blocks.map(block => block.id === id ? { ...block, startMinute, endMinute: startMinute + duration } : block).sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute) };
}

export function removeTimebox(data: TimeboxData, id: string): TimeboxData {
  return { blocks: data.blocks.filter(block => block.id !== id) };
}

export function selectTimeboxes(data: TimeboxData, date: string) {
  return data.blocks.filter(block => block.date === date).sort((a, b) => a.startMinute - b.startMinute);
}

export function copyTimeboxDay(data: TimeboxData, sourceDate: string, targetDate: string, createId: () => string): TimeboxData {
  if (sourceDate === targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return data;
  const source = selectTimeboxes(data, sourceDate);
  if (!source.length || source.some(block => data.blocks.some(existing => existing.date === targetDate && block.startMinute < existing.endMinute && block.endMinute > existing.startMinute))) return data;
  const copied = source.map(block => ({ ...block, id: createId(), date: targetDate, done: false }));
  return { blocks: [...data.blocks, ...copied].sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute) };
}

export function parseTimeInput(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]); const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

export function formatTimeboxMinute(value: number) {
  const hour = Math.floor(value / 60); const minute = value % 60;
  return `${String(hour % 12 || 12)}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
