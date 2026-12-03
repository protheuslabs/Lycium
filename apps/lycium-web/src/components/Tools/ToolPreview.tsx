import { Atom } from "lucide-react";

export default function ToolPreview({ id }: { id: string }) {
  if (id === "orvane") return <div className="tool-entry-preview tools-featured-preview">
    <svg className="tool-graph-preview" viewBox="0 0 320 160" aria-hidden="true">
      <path className="tool-graph-grid" d="M16 24.5H304M16 56.5H304M16 88.5H304M16 120.5H304M48.5 16V144M96.5 16V144M144.5 16V144M192.5 16V144M240.5 16V144M288.5 16V144" />
      <path className="tool-graph-axis" d="M16 88.5H304M144.5 16V144" />
      <path className="tool-graph-curve tool-graph-curve-a" d="M23 35C62 61 92 102 118 125C130 136 138 140 145 140C152 140 160 136 172 125C198 102 228 61 297 35" />
      <path className="tool-graph-curve tool-graph-curve-b" d="M18 73C36 54 54 54 72 73S108 92 126 73S162 54 180 73S216 92 234 73S270 54 298 73" />
      <circle className="tool-graph-point" cx="192" cy="101" r="4" />
    </svg>
  </div>;

  if (id === "molecule") return <div className="tool-entry-preview tool-molecule-preview tools-featured-preview">
    <svg viewBox="0 0 300 160" aria-hidden="true">
      <defs>
        <radialGradient id="tool-water-oxygen" cx="34%" cy="28%" r="72%"><stop offset="0" stopColor="#fb7185"/><stop offset=".48" stopColor="#dc3545"/><stop offset="1" stopColor="#9f1d2c"/></radialGradient>
        <radialGradient id="tool-water-hydrogen" cx="35%" cy="28%" r="72%"><stop offset="0" stopColor="#fff"/><stop offset=".58" stopColor="#dbeafe"/><stop offset="1" stopColor="#8aa4c5"/></radialGradient>
      </defs>
      <g className="tool-water-bonds"><line x1="129" y1="85" x2="80" y2="119"/><line x1="171" y1="85" x2="220" y2="119"/></g>
      <circle className="tool-water-hydrogen" cx="65" cy="129" r="25"/><circle className="tool-water-hydrogen" cx="235" cy="129" r="25"/>
      <circle className="tool-water-oxygen" cx="150" cy="69" r="43"/><ellipse className="tool-water-highlight" cx="136" cy="52" rx="13" ry="9"/>
      <g className="tool-water-electrons"><circle cx="125" cy="18" r="3"/><circle cx="135" cy="14" r="3"/><circle cx="165" cy="14" r="3"/><circle cx="175" cy="18" r="3"/></g>
    </svg>
  </div>;

  return <div className="tool-entry-preview tool-periodic-preview tools-featured-preview" aria-hidden="true">
    <div className="tool-periodic-mini-grid">{["H","He","Li","Be","B","C","N","O","F","Ne","Na","Mg","Al","Si","P","S","Cl","Ar"].map((symbol,index) => <span key={symbol} data-accent={symbol === "O"}>{index + 1}<b>{symbol}</b></span>)}</div>
    <Atom className="tool-periodic-orbit" size={38}/>
  </div>;
}
