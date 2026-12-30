export function parseIsoTimestamp(input: string): number {
  const raw = input.trim();
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(raw);
  if (!match) throw new Error("Invalid ISO date");
  // Validate the entered wall time independently, so an offset cannot hide a rollover.
  const wall = match[1] + "." + (match[2] || "").padEnd(3, "0") + "Z";
  const wallDate = new Date(wall);
  if (!Number.isFinite(wallDate.getTime()) || wallDate.toISOString() !== wall) throw new Error("Invalid ISO date");
  const millis = new Date(raw).getTime();
  if (!Number.isFinite(millis)) throw new Error("Invalid ISO date");
  return millis;
}

export function parseUnixTimestamp(input: string, unit: "seconds" | "milliseconds"): string {
  const raw = input.trim();
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) throw new Error("Enter a decimal timestamp.");
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error("Enter a decimal timestamp.");
  return new Date(value * (unit === "seconds" ? 1000 : 1)).toISOString();
}
