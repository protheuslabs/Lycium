"use client";

import { Eye, EyeOff, X } from "lucide-react";
import MathField from "../Math/MathField";
import type { GraphExpression } from "./graphExpressions";

export default function OrvaneExpressionRow({
  idPrefix,
  expression,
  index,
  order,
  rowNumber,
  error,
  isSelected,
  capabilities,
  adjustment,
  onSelect,
  onChange,
  onValidityChange,
  onUpdate,
  onRemove,
  onUpdateAdjustment,
  onAddParameter,
  onAddParameters,
  missingParameter,
  missingNames,
  onNavigateRow,
}: {
  idPrefix: string;
  expression: GraphExpression;
  index: number;
  order: number;
  rowNumber: number;
  error?: string;
  isSelected: boolean;
  capabilities: { horizontal: boolean; frequency: boolean };
  adjustment: { magnitude: number; horizontal: number; vertical: number; frequency: number };
  onSelect: () => void;
  onChange: (value: string) => void;
  onValidityChange: (invalid: boolean) => void;
  onUpdate: (patch: Partial<GraphExpression>) => void;
  onRemove: () => void;
  onUpdateAdjustment: (patch: Partial<{ magnitude: number; horizontal: number; vertical: number; frequency: number }>) => void;
  onAddParameter: (name: string) => void;
  onAddParameters: (names: string[]) => void;
  missingParameter?: string;
  missingNames: string[];
  onNavigateRow: (direction: -1 | 1, addIfLast?: boolean) => void;
}) {
  return (
    <div
      className="graphing-expression"
      data-hidden={!expression.visible}
      data-row-index={index}
      style={{ order }}
      onKeyDown={(event) => {
        if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
          event.preventDefault();
          onNavigateRow(event.key === "ArrowUp" ? -1 : 1, false);
        } else if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
          event.preventDefault();
          onNavigateRow(1, true);
        }
      }}
    >
      <div className="graphing-expression-row">
        <span className="graphing-expression-color" style={{ backgroundColor: expression.color }} aria-hidden="true">
          {rowNumber}
        </span>
        <button
          type="button"
          className="graphing-visibility-button"
          aria-label={expression.visible ? `Hide function ${index + 1}` : `Show function ${index + 1}`}
          aria-pressed={expression.visible}
          title={expression.visible ? "Hide curve" : "Show curve"}
          onPointerDown={event => event.stopPropagation()}
          onClick={() => onUpdate({ visible: !expression.visible })}
        >
          {expression.visible ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
        </button>
        <input
          type="color"
          className="graphing-row-color"
          aria-label={`Function ${index + 1} color`}
          title="Curve color"
          value={expression.color}
          onPointerDown={event => event.stopPropagation()}
          onChange={event => onUpdate({ color: event.target.value })}
        />
        <div onPointerDown={onSelect} onFocus={onSelect} onClick={onSelect}>
          <MathField
            label={`Function ${index + 1}`}
            format="ascii-math"
            variant="graph"
            invalid={Boolean(error)}
            describedBy={error ? `${idPrefix}-error-${expression.id}` : undefined}
            value={expression.expr}
            onChange={onChange}
            onValidityChange={onValidityChange}
          />
        </div>
        <button
          type="button"
          className="graphing-icon-button"
          aria-label={`Remove function ${index + 1}`}
          title="Remove function"
          onClick={onRemove}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {isSelected && !expression.expr.includes(";") && (
        <div className="graph-function-adjustments" aria-label={`Adjust function ${index + 1}`}>
          <label>Magnitude <input type="range" min="-3" max="3" step="0.1" value={adjustment.magnitude} onChange={(event) => onUpdateAdjustment({ magnitude: Number(event.target.value) })} /><output>{adjustment.magnitude}</output></label>
          {capabilities.frequency && <label>Frequency <input type="range" min="0.1" max="4" step="0.1" value={adjustment.frequency} onChange={(event) => onUpdateAdjustment({ frequency: Number(event.target.value) })} /><output>{adjustment.frequency}</output></label>}
          {capabilities.horizontal && <label>Horizontal <input type="range" min="-5" max="5" step="0.1" value={adjustment.horizontal} onChange={(event) => onUpdateAdjustment({ horizontal: Number(event.target.value) })} /><output>{adjustment.horizontal}</output></label>}
          <label>Vertical <input type="range" min="-5" max="5" step="0.1" value={adjustment.vertical} onChange={(event) => onUpdateAdjustment({ vertical: Number(event.target.value) })} /><output>{adjustment.vertical}</output></label>
        </div>
      )}
      {error && <p className="graphing-error" id={`${idPrefix}-error-${expression.id}`} role="status">{error}</p>}
      {missingParameter && (
        <>
          <button type="button" className="graphing-suggest-slider" onClick={() => onAddParameter(missingParameter)}>
            Add slider {missingParameter}
          </button>
          {missingNames.length > 1 && (
            <button type="button" className="graphing-suggest-slider" onClick={() => onAddParameters(missingNames)}>
              Add sliders {missingNames.join(", ")}
            </button>
          )}
        </>
      )}
    </div>
  );
}
