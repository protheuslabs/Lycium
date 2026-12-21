import type { FloorPlanDocument } from "./floorPlanModel";
export type Partition = { id: string; x1: number; y1: number; x2: number; y2: number };
export function validPartition(p: Partition, width: number, depth: number) {
  return [p.x1, p.y1, p.x2, p.y2].every(Number.isFinite) &&
    p.x1 >= 0 && p.x2 >= 0 && p.x1 <= width && p.x2 <= width &&
    p.y1 >= 0 && p.y2 >= 0 && p.y1 <= depth && p.y2 <= depth &&
    ((p.x1 === p.x2 && p.y1 !== p.y2) || (p.y1 === p.y2 && p.x1 !== p.x2));
}
export function detectFloorRooms(plan: FloorPlanDocument) {
  const walls: Partition[] = [
    ...(plan.partitions ?? []),
    ...plan.interiorWalls.map(w => w.orientation === "vertical"
      ? { id: w.id, x1: w.offset, x2: w.offset, y1: 0, y2: plan.roomDepth }
      : { id: w.id, x1: 0, x2: plan.roomWidth, y1: w.offset, y2: w.offset }),
  ];
  const xs = [...new Set([0, plan.roomWidth, ...walls.flatMap(w => [w.x1, w.x2])])].sort((a,b) => a-b);
  const ys = [...new Set([0, plan.roomDepth, ...walls.flatMap(w => [w.y1, w.y2])])].sort((a,b) => a-b);
  const seen = new Set<string>(), rooms: { area: number }[] = [];
  const blocked = (vertical: boolean, fixed: number, low: number, high: number) => walls.some(w =>
    vertical ? w.x1 === fixed && w.x2 === fixed && Math.min(w.y1,w.y2) <= low && Math.max(w.y1,w.y2) >= high
      : w.y1 === fixed && w.y2 === fixed && Math.min(w.x1,w.x2) <= low && Math.max(w.x1,w.x2) >= high);
  for (let x=0; x<xs.length-1; x++) for (let y=0; y<ys.length-1; y++) {
    if (seen.has(`${x},${y}`)) continue;
    let area=0; const queue: Array<[number,number]> = [[x,y]]; seen.add(`${x},${y}`);
    while (queue.length) {
      const [i,j] = queue.pop()!;
      const x0=xs[i]!, x1=xs[i+1]!, y0=ys[j]!, y1=ys[j+1]!;
      area += (x1-x0)*(y1-y0);
      const neighbors: Array<[number,number,boolean]> = [
        [i-1,j,blocked(true,x0,y0,y1)], [i+1,j,blocked(true,x1,y0,y1)],
        [i,j-1,blocked(false,y0,x0,x1)], [i,j+1,blocked(false,y1,x0,x1)],
      ];
      for (const [a,b,wall] of neighbors) {
        const key=`${a},${b}`;
        if (!wall && a>=0 && b>=0 && a<xs.length-1 && b<ys.length-1 && !seen.has(key)) { seen.add(key); queue.push([a,b]); }
      }
    }
    rooms.push({ area });
  }
  return rooms;
}
