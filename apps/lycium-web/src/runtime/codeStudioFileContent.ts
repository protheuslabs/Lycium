/** Preserve unknown formats as bytes rather than decoding them as UTF-8. */
export function studioMimeType(name: string): string {
  const extension = name.split(".").at(-1)?.toLowerCase();
  const types: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", svg: "image/svg+xml", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", mp4: "video/mp4", webm: "video/webm", pdf: "application/pdf", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", ico: "image/x-icon" };
  return types[extension ?? ""] ?? "application/octet-stream";
}

export function isStudioTextFile(name: string): boolean {
  const leaf = name.split("/").at(-1) ?? name;
  return /\.(?:html?|css|scss|sass|less|styl|pug|coffee|[cm]?js|jsx|tsx?|jsonc?|md|txt|csv|svg|xml|ya?ml|toml|py|sh|sql|vue|svelte|graphql|gql|ini|env)$/i.test(leaf)
    || /^(?:Dockerfile|Makefile|LICENSE|README|\.gitignore|\.npmrc|\.editorconfig)$/i.test(leaf);
}

export function studioBytesToDataUrl(bytes: Uint8Array, mime = "application/octet-stream"): string {
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 0x8000) chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)));
  return `data:${mime};base64,${btoa(chunks.join(""))}`;
}

export function studioDataUrlToBytes(url: string): Uint8Array {
  const match = /^data:[^,]*;base64,([\s\S]*)$/i.exec(url);
  if (!match) throw new Error("Invalid base64 asset.");
  return Uint8Array.from(atob(match[1]!), char => char.charCodeAt(0));
}
