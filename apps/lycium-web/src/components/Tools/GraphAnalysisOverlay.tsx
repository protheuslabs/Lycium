"use client";

import { useState } from "react";
import type { Chart } from "function-plot";
import { formatCoordinate, gridStepFromTicks, type CoordinatePrecision } from "./graphCoordinates";
import { graphExpressionCurve, type GraphExpression } from "./graphExpressions";
import { collectGraphKeyPoints, type Curve, type GraphAnalysisKeyPoint } from "./graphIntersections";

export interface PositionedAnalysisDot extends GraphAnalysisKeyPoint {
  left: number;
  top: number;
  coordText: string;
}

export function computePositionedAnalysisDots(
  chart: Chart | undefined,
  expressions: readonly GraphExpression[],
  parameters: Readonly<Record<string, number>>,
  precision: CoordinatePrecision,
  library: typeof import("function-plot"),
): PositionedAnalysisDot[] {
  const xScale = chart?.meta.xScale, yScale = chart?.meta.yScale;
  if (!xScale || !yScale) return [];
  const xDomain = xScale.domain() as [number, number];
  const yDomain = yScale.domain() as [number, number];
  const curves: Curve[] = expressions
    .filter(expr => expr.id !== "__tangent__" && expr.visible && expr.expr.trim())
    .flatMap(expr => {
      try { return [graphExpressionCurve(expr, parameters, library)]; }
      catch { return []; }
    });
  if (!curves.length) return [];
  const xStep = gridStepFromTicks(xScale.ticks());
  const yStep = gridStepFromTicks(yScale.ticks());
  const marginLeft = chart?.meta.margin?.left ?? 0;
  const marginTop = chart?.meta.margin?.top ?? 0;
  return collectGraphKeyPoints(curves, xDomain, yDomain).map(point => ({
    ...point,
    left: xScale(point.x) + marginLeft,
    top: yScale(point.y) + marginTop,
    coordText: `(${formatCoordinate(point.x, xStep, precision)}, ${formatCoordinate(point.y, yStep, precision)})`,
  }));
}

export default function GraphAnalysisOverlay({ dots }: { dots: readonly PositionedAnalysisDot[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedDot = dots.find(dot => dot.id === selectedId) ?? null;

  if (!dots.length) return null;
  return (
    <div className="graph-analysis-overlay" aria-label="Interactive analysis points">
      {dots.map(dot => {
        const active = selectedId === dot.id;
        return (
          <button
            key={dot.id}
            type="button"
            className="graph-analysis-dot"
            data-kind={dot.kind}
            data-selected={active}
            style={{ left: dot.left, top: dot.top }}
            aria-label={`${dot.label} at ${dot.coordText}`}
            aria-pressed={active}
            title={`${dot.label}: ${dot.coordText}`}
            onClick={() => setSelectedId(current => (current === dot.id ? null : dot.id))}
          />
        );
      })}
      {selectedDot && (
        <div
          className="graph-analysis-label"
          style={{ left: selectedDot.left, top: selectedDot.top }}
          role="status"
        >
          <strong>{selectedDot.label}</strong>
          <span>{selectedDot.coordText}</span>
          <button type="button" aria-label="Dismiss analysis point label" onClick={() => setSelectedId(null)}>×</button>
        </div>
      )}
    </div>
  );
}
