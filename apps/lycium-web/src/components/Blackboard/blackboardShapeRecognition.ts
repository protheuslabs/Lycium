import { createObject, type BlackboardPoint, type LineObject, type ShapeObject, type StrokeObject } from "./blackboardModel";

function dist(a: BlackboardPoint, b: BlackboardPoint) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointToLineDistance(point: BlackboardPoint, start: BlackboardPoint, end: BlackboardPoint) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return dist(point, start);
  return Math.abs((point.y - start.y) * dx - (point.x - start.x) * dy) / len;
}

function maxLineDeviation(points: readonly BlackboardPoint[], start: BlackboardPoint, end: BlackboardPoint) {
  let maxDev = 0;
  for (const pt of points) maxDev = Math.max(maxDev, pointToLineDistance(pt, start, end));
  return maxDev;
}

function pathLength(points: readonly BlackboardPoint[]) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += dist(points[i - 1]!, points[i]!);
  return total;
}

function toWorldPoint(stroke: StrokeObject, local: BlackboardPoint): BlackboardPoint {
  return { x: stroke.x + local.x, y: stroke.y + local.y };
}

function makeLineOrArrow(type: "line" | "arrow", start: BlackboardPoint, end: BlackboardPoint, stroke: StrokeObject): LineObject {
  const minX = Math.min(start.x, end.x), minY = Math.min(start.y, end.y);
  const width = Math.max(1, Math.abs(end.x - start.x)), height = Math.max(1, Math.abs(end.y - start.y));
  return createObject(type, {
    x: minX,
    y: minY,
    width,
    height,
    points: [{ x: start.x - minX, y: start.y - minY }, { x: end.x - minX, y: end.y - minY }],
    style: stroke.style,
  }) as LineObject;
}

/**
 * Recognizes roughly drawn lines, single-stroke arrows, circles/ellipses, and rectangles
 * from a freehand Blackboard stroke. Returns null for general handwriting or ambiguous paths.
 */
export function recognizeBlackboardShape(stroke: StrokeObject): LineObject | ShapeObject | null {
  if (stroke.highlighter || stroke.points.length < 4) return null;
  const worldPoints = stroke.points.map(pt => toWorldPoint(stroke, pt));
  const totalLength = pathLength(worldPoints);
  if (totalLength < 24) return null;

  const xs = worldPoints.map(p => p.x), ys = worldPoints.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = maxX - minX, h = maxY - minY;
  const maxDim = Math.max(w, h), minDim = Math.min(w, h);
  const start = worldPoints[0]!, end = worldPoints.at(-1)!;
  const endGap = dist(start, end);

  // 1. Straight line (open stroke with small chord deviation)
  if (endGap >= 20 && endGap >= totalLength * 0.84) {
    const dev = maxLineDeviation(worldPoints, start, end);
    if (dev <= Math.max(8, endGap * 0.08)) {
      return makeLineOrArrow("line", start, end, stroke);
    }
  }

  // 2. Single-stroke arrow (straight shaft ending in a sharp barb/hook near the tip)
  const tipMinIdx = Math.floor(worldPoints.length * 0.45);
  const tipMaxIdx = Math.floor(worldPoints.length * 0.92);
  let bestTipIdx = -1;
  let bestShaftLen = 0;
  for (let i = tipMinIdx; i <= tipMaxIdx; i += 1) {
    const candidate = worldPoints[i]!;
    const shaftLen = dist(start, candidate);
    if (shaftLen > bestShaftLen) {
      bestShaftLen = shaftLen;
      bestTipIdx = i;
    }
  }
  if (bestTipIdx > 2 && bestShaftLen >= 28 && endGap >= bestShaftLen * 0.6) {
    const tip = worldPoints[bestTipIdx]!;
    const shaftPoints = worldPoints.slice(0, bestTipIdx + 1);
    const tailPoints = worldPoints.slice(bestTipIdx);
    const tailLen = pathLength(tailPoints);
    const tailMaxDist = Math.max(...tailPoints.map(p => dist(p, tip)));
    const shaftDev = maxLineDeviation(shaftPoints, start, tip);
    if (
      shaftDev <= Math.max(9, bestShaftLen * 0.09)
      && tailLen >= 10
      && tailMaxDist <= Math.max(26, bestShaftLen * 0.42)
      && dist(end, tip) >= 6
    ) {
      return makeLineOrArrow("arrow", start, tip, stroke);
    }
  }

  // 3. Closed shapes: Circle/Ellipse vs. Rectangle
  if (maxDim < 20 || minDim < 14) return null;
  if (endGap > Math.max(28, maxDim * 0.3)) return null;

  const cx = minX + w / 2, cy = minY + h / 2;
  const rx = w / 2, ry = h / 2;
  const ellipseErrors = worldPoints.map(p => Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1));
  const meanEllipseErr = ellipseErrors.reduce((sum, e) => sum + e, 0) / ellipseErrors.length;

  const rectErrors = worldPoints.map(p => Math.min(Math.abs(p.x - minX), Math.abs(maxX - p.x), Math.abs(p.y - minY), Math.abs(maxY - p.y)));
  const meanRectErr = rectErrors.reduce((sum, e) => sum + e, 0) / rectErrors.length;
  const normalizedRectErr = meanRectErr / Math.max(1, minDim);

  // Check bounding perimeter coverage for closed shapes
  const quadrants = new Set(worldPoints.map(p => `${p.x >= cx ? 1 : 0}${p.y >= cy ? 1 : 0}`));
  if (quadrants.size < 3) return null;

  if (meanEllipseErr <= 0.22 && meanEllipseErr <= normalizedRectErr + 0.04) {
    const isCircle = Math.abs(w - h) <= maxDim * 0.18;
    const size = (w + h) / 2;
    const ew = isCircle ? size : w;
    const eh = isCircle ? size : h;
    return createObject("ellipse", {
      x: cx - ew / 2,
      y: cy - eh / 2,
      width: ew,
      height: eh,
      style: stroke.style,
    }) as ShapeObject;
  }

  if (normalizedRectErr <= 0.16 && maxLineDeviation([worldPoints[Math.floor(worldPoints.length / 2)]!], start, end) >= 0) {
    return createObject("rectangle", {
      x: minX,
      y: minY,
      width: w,
      height: h,
      style: stroke.style,
    }) as ShapeObject;
  }

  return null;
}
