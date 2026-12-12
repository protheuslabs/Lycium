import { describe, expect, it } from "vitest";
import { createObject, type StrokeObject } from "./blackboardModel";
import { recognizeBlackboardShape } from "./blackboardShapeRecognition";

function makeStroke(points: Array<{ x: number; y: number }>, highlighter = false): StrokeObject {
  const minX = Math.min(...points.map(p => p.x));
  const minY = Math.min(...points.map(p => p.y));
  const maxX = Math.max(...points.map(p => p.x));
  const maxY = Math.max(...points.map(p => p.y));
  return createObject("stroke", {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    points: points.map(p => ({ x: p.x - minX, y: p.y - minY })),
    highlighter,
  }) as StrokeObject;
}

describe("Blackboard shape recognition", () => {
  it("converts a roughly straight stroke into a line object", () => {
    const stroke = makeStroke([
      { x: 10, y: 20 },
      { x: 50, y: 22 },
      { x: 90, y: 19 },
      { x: 130, y: 20 },
    ]);
    const shape = recognizeBlackboardShape(stroke);
    expect(shape?.type).toBe("line");
    expect(shape?.width).toBeCloseTo(120);
  });

  it("converts a single-stroke arrow into an arrow object", () => {
    const stroke = makeStroke([
      { x: 0, y: 50 },
      { x: 40, y: 50 },
      { x: 80, y: 50 },
      { x: 120, y: 50 },
      { x: 102, y: 36 },
      { x: 118, y: 49 },
      { x: 102, y: 64 },
    ]);
    const shape = recognizeBlackboardShape(stroke);
    expect(shape?.type).toBe("arrow");
  });

  it("converts a roughly drawn circle into an ellipse with equal axes", () => {
    const pts = Array.from({ length: 24 }, (_, i) => {
      const angle = (i / 23) * Math.PI * 2;
      return { x: 100 + Math.cos(angle) * 50, y: 100 + Math.sin(angle) * 48 };
    });
    const shape = recognizeBlackboardShape(makeStroke(pts));
    expect(shape?.type).toBe("ellipse");
    expect(shape?.width).toBeCloseTo(shape!.height, 4);
  });

  it("converts a roughly drawn box into a rectangle object", () => {
    const pts = [
      { x: 0, y: 0 }, { x: 50, y: 1 }, { x: 100, y: 0 },
      { x: 100, y: 40 }, { x: 99, y: 80 },
      { x: 50, y: 80 }, { x: 0, y: 79 },
      { x: 1, y: 40 }, { x: 0, y: 2 },
    ];
    const shape = recognizeBlackboardShape(makeStroke(pts));
    expect(shape?.type).toBe("rectangle");
    expect(shape?.width).toBeCloseTo(100);
    expect(shape?.height).toBeCloseTo(80);
  });

  it("ignores highlighter strokes and squiggly handwriting", () => {
    const squiggle = makeStroke([
      { x: 0, y: 0 }, { x: 15, y: 30 }, { x: 30, y: 0 }, { x: 45, y: 30 }, { x: 60, y: 0 }, { x: 75, y: 30 },
    ]);
    expect(recognizeBlackboardShape(squiggle)).toBeNull();
    const highlightLine = makeStroke([
      { x: 0, y: 0 }, { x: 30, y: 0 }, { x: 60, y: 0 }, { x: 90, y: 0 },
    ], true);
    expect(recognizeBlackboardShape(highlightLine)).toBeNull();
  });
});
