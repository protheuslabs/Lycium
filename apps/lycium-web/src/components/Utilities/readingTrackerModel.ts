export type BookProgress = { id: string; title: string; currentPage: number; totalPages: number; targetDate?: string };

export function requiredDailyPages(book: BookProgress, today = new Date()): number | null {
  if (!book.targetDate || book.currentPage >= book.totalPages) return null;
  const target = Date.parse(`${book.targetDate}T00:00:00Z`);
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (!Number.isFinite(target)) return null;
  const days = Math.ceil((target - todayUtc) / 86_400_000);
  if (days < 0) return null;
  const remainingDays = days + 1;
  return Math.ceil((book.totalPages - book.currentPage) / remainingDays);
}

export function updateReadingPage(book: BookProgress, raw: string): BookProgress {
  const value = Number(raw);
  if (!raw.trim() || !Number.isSafeInteger(value) || value < 0) return book;
  return { ...book, currentPage: Math.min(book.totalPages, value) };
}

export type ReadingStatus = "all" | "active" | "finished";

export function filterReadingBooks(books: readonly BookProgress[], status: ReadingStatus): BookProgress[] {
  return books.filter(book => status === "all" || (book.currentPage >= book.totalPages) === (status === "finished"));
}
