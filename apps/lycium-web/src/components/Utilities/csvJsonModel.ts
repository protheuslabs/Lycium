/** Parse comma-separated fields, including quoted commas, newlines and escaped quotes. */
export function parseCsv(input: string, delimiter: "," | "\t" = ","): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  if (!text) return [];
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false, closed = false, started = false;
  const pushField = () => { row.push(field); field = ""; closed = false; started = false; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else field += c;
    } else if (c === delimiter) { pushField(); }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      pushField(); rows.push(row); row = [];
    } else if (closed) throw new Error("Unexpected character after a quoted field.");
    else if (c === '"') {
      if (started) throw new Error("Unexpected quote in an unquoted field.");
      quoted = true; started = true;
    } else { field += c; started = true; }
  }
  if (quoted) throw new Error("Unclosed quoted field.");
  if (started || closed || row.length || !/[\r\n]$/.test(text)) { pushField(); rows.push(row); }
  return rows;
}
export function writeCsv(rows: readonly (readonly string[])[]): string {
  return rows.map(row => row.map(value => /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value).join(",")).join("\r\n");
}
