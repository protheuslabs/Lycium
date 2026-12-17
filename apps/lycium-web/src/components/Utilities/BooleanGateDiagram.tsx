import type { BoolAst } from "./booleanAlgebraModel";
type Gate = { x: number; y: number; label: string; children: Gate[] };
export function BooleanGateDiagram({ ast }: { ast: BoolAst }) {
  let leaves=0, count=0;
  function layout(node: BoolAst): Gate {
    if (++count > 80) throw new Error("Diagram exceeds 80 gates.");
    const children = node.type === "not" ? [layout(node.child)] : node.type === "bin" ? [layout(node.left), layout(node.right)] : [];
    return { x: children.length ? children.reduce((n,c)=>n+c.x,0)/children.length : ++leaves,
      y: children.length ? 1+Math.max(...children.map(c=>c.y)) : 0,
      label: node.type === "var" ? node.name : node.type === "const" ? String(Number(node.value)) : node.type === "not" ? "NOT" : node.op,
      children };
  }
  let root: Gate;
  try { root=layout(ast); } catch { return <p>Diagram is too large to display.</p>; }
  const width=Math.max(120,leaves*78+20), height=(root.y+1)*55+15;
  const px=(g: Gate)=>g.x*78-25, py=(g: Gate)=>height-25-g.y*55;
  function draw(g: Gate, key: string): React.ReactNode {
    return <g key={key}>{g.children.map((child,i)=><g key={i}>
      <path d={`M ${px(child)} ${py(child)-13} V ${py(g)+23} L ${px(g)} ${py(g)+13}`} fill="none" stroke="currentColor" strokeWidth="1.5"/>
      {draw(child,key+"-"+i)}</g>)}
      <rect x={px(g)-30} y={py(g)-13} width="60" height="26" rx="7" fill="var(--surface, #e1eaf5)" stroke="currentColor"/>
      <text x={px(g)} y={py(g)+4} textAnchor="middle" fontSize="11" fill="#243b55">{g.label}</text></g>;
  }
  return <section className="utility-list-card"><strong>Logic connections</strong>
    <div style={{ overflow: "auto" }}><svg role="img" aria-label="Connected logic gate diagram" viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", minWidth: Math.min(width,600), maxHeight: 420 }}>{draw(root,"root")}</svg></div>
  </section>;
}
