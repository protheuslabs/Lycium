export function extractWikiLinks(content: string): string[] {
  const links = new Map<string, string>();
  for (const match of content.matchAll(/\[\[([^\]]+)\]\]/g)) {
    const title = match[1].trim();
    if (title && !links.has(title.toLowerCase())) links.set(title.toLowerCase(), title);
  }
  return [...links.values()];
}
