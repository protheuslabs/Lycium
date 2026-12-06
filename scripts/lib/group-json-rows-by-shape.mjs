export function groupJsonRowsByShape(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = JSON.stringify(Object.keys(row).sort());
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}
