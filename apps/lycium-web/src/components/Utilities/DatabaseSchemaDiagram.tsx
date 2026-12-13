"use client";

import { useMemo } from "react";
import { Background, BackgroundVariant, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow } from "@xyflow/react";
import type { Edge, Node, NodeProps } from "@xyflow/react";
import type { DatabaseTableInfo, DatabaseSchemaSnapshot } from "../../runtime/databaseRuntime";
import "@xyflow/react/dist/style.css";

type TableNodeData = { table: DatabaseTableInfo };

function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
  const { table } = data;
  return <div className="database-studio-erd-node">
    <Handle type="target" position={Position.Left}/>
    <strong>{table.name}</strong>
    <small>{table.schema} · {table.kind}</small>
    <ul>{table.columns.map((column) => <li key={column.name}>
      <span className={column.primaryKey ? "is-primary-key" : column.foreignKey ? "is-foreign-key" : ""}>{column.primaryKey ? "PK" : column.foreignKey ? "FK" : ""}</span>
      <code>{column.name}</code><small>{column.dataType}</small>
    </li>)}</ul>
    <Handle type="source" position={Position.Right}/>
  </div>;
}

const nodeTypes = { table: TableNode };

export function DatabaseSchemaDiagram({ snapshot }: { snapshot: DatabaseSchemaSnapshot }) {
  const { nodes, edges } = useMemo(() => {
    const tableId = (schema: string, table: string) => `${schema}.${table}`;
    const nextNodes: Node<TableNodeData>[] = snapshot.tables.map((table, index) => ({
      id: tableId(table.schema, table.name),
      type: "table",
      position: { x: (index % 3) * 300, y: Math.floor(index / 3) * 250 },
      data: { table },
    }));
    const nextEdges: Edge[] = [];
    for (const table of snapshot.tables) for (const column of table.columns) {
      if (!column.reference) continue;
      const source = tableId(table.schema, table.name);
      const target = tableId(column.reference.schema, column.reference.table);
      if (!snapshot.tables.some((candidate) => tableId(candidate.schema, candidate.name) === target)) continue;
      nextEdges.push({
        id: `${source}.${column.name}->${target}.${column.reference.column}`,
        source,
        target,
        label: `${column.name} → ${column.reference.column}`,
        markerEnd: { type: MarkerType.ArrowClosed },
        animated: false,
      });
    }
    return { nodes: nextNodes, edges: nextEdges };
  }, [snapshot]);

  if (!snapshot.tables.length) return <div className="database-studio-diagram-empty">Create tables and foreign keys to see their relationships here.</div>;

  return <div className="database-studio-erd-canvas" aria-label="Entity relationship diagram">
    <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: .2 }} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}>
      <Background variant={BackgroundVariant.Dots} gap={18} size={1}/>
      <Controls showInteractive={false}/>
      <MiniMap pannable zoomable nodeStrokeWidth={2}/>
    </ReactFlow>
  </div>;
}
