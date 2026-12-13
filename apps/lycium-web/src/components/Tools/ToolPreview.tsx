import { Atom } from "lucide-react";

export default function ToolPreview({ id }: { id: string }) {
  if (id === "website-builder") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="100%" height="100%">
      <rect x="16" y="14" width="288" height="132" rx="8" fill="#ffffff" stroke="#e2e2e5" />
      <rect x="16" y="14" width="288" height="22" rx="8" fill="#f7f7f8" />
      <circle cx="32" cy="25" r="3" fill="#2563eb" />
      <rect x="242" y="21" width="44" height="8" rx="4" fill="#2563eb" />
      <rect x="92" y="48" width="136" height="10" rx="3" fill="#171717" />
      <rect x="110" y="64" width="100" height="6" rx="2" fill="#737373" />
      <rect x="132" y="78" width="56" height="14" rx="4" fill="#2563eb" />
      <rect x="34" y="104" width="76" height="30" rx="5" fill="#f7f7f8" stroke="#e2e2e5" />
      <rect x="122" y="104" width="76" height="30" rx="5" fill="#f7f7f8" stroke="#e2e2e5" />
      <rect x="210" y="104" width="76" height="30" rx="5" fill="#f7f7f8" stroke="#e2e2e5" />
    </svg>
  </div>;

  if (id === "code-playground") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="100%" height="100%">
      <rect x="16" y="14" width="288" height="132" rx="8" fill="#101010" stroke="#303030" />
      <rect x="16" y="14" width="288" height="22" rx="8" fill="#181818" />
      <circle cx="30" cy="25" r="3" fill="#ef4444" /><circle cx="40" cy="25" r="3" fill="#f59e0b" /><circle cx="50" cy="25" r="3" fill="#22c55e" />
      <rect x="16" y="36" width="52" height="110" fill="#141414" />
      <rect x="24" y="46" width="36" height="6" rx="2" fill="#3b82f6" opacity="0.8" />
      <rect x="24" y="58" width="30" height="5" rx="2" fill="#525252" />
      <rect x="24" y="68" width="34" height="5" rx="2" fill="#525252" />
      <rect x="78" y="48" width="76" height="5" rx="2" fill="#569cd6" />
      <rect x="86" y="60" width="60" height="5" rx="2" fill="#ce9178" />
      <rect x="86" y="72" width="84" height="5" rx="2" fill="#9cdcfe" />
      <rect x="78" y="84" width="48" height="5" rx="2" fill="#569cd6" />
      <rect x="192" y="36" width="112" height="110" fill="#ffffff" />
      <rect x="212" y="58" width="72" height="44" rx="6" fill="#f7f7f8" stroke="#e2e2e5" />
      <rect x="228" y="74" width="40" height="12" rx="3" fill="#2563eb" />
    </svg>
  </div>;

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
  if (id === "spreadsheet-studio") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true"><svg viewBox="0 0 320 160"><rect x="22" y="18" width="276" height="124" rx="9" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><rect x="22" y="18" width="276" height="22" rx="9" fill="var(--lycium-color-surface)"/><rect x="34" y="24" width="56" height="9" rx="3" fill="var(--lycium-color-accent)"/>{Array.from({length: 5},(_,i)=><g key={i}><rect x={35+i*50} y="49" width="46" height="17" rx="2" fill={i===1?"color-mix(in srgb, var(--lycium-color-accent) 25%, white)":"var(--lycium-color-surface)"}/><rect x={35+i*50} y="72" width="46" height="17" rx="2" fill="var(--lycium-color-surface)"/><rect x={35+i*50} y="95" width="46" height="17" rx="2" fill={i===3?"#dceee8":"var(--lycium-color-surface)"}/></g>)}<path d="M38 126h178" stroke="var(--lycium-color-border)" strokeWidth="2"/></svg></div>;
  if (id === "database-studio" || id === "database-designer") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true"><svg viewBox="0 0 320 160"><rect x="22" y="18" width="276" height="124" rx="9" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><rect x="22" y="18" width="276" height="24" rx="9" fill="var(--lycium-color-surface)"/><rect x="38" y="55" width="115" height="68" rx="5" fill="var(--lycium-color-surface)" stroke="var(--lycium-color-accent)"/><rect x="52" y="67" width="75" height="6" rx="3" fill="var(--lycium-color-accent)"/>{[84,98,112].map(y=><path key={y} d={`M52 ${y}h84`} stroke="var(--lycium-color-border)" strokeWidth="4"/>)}<rect x="182" y="56" width="94" height="67" rx="5" fill="#171b22"/><path d="M194 70h35m-35 12h58m-58 12h43m-43 12h62" stroke="#75b9a2" strokeWidth="3" strokeLinecap="round"/><path d="M153 87h25" stroke="var(--lycium-color-accent)" strokeWidth="2"/><path d="m171 82 7 5-7 5" fill="none" stroke="var(--lycium-color-accent)" strokeWidth="2"/></svg></div>;
  if (id === "notebook-studio" || id === "notebook") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true"><svg viewBox="0 0 320 160"><rect x="35" y="15" width="250" height="130" rx="8" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><path d="M54 15v130" stroke="var(--lycium-color-border)" strokeWidth="2"/><rect x="70" y="32" width="105" height="9" rx="4" fill="var(--lycium-color-text)" opacity=".8"/><rect x="70" y="51" width="188" height="5" rx="2" fill="var(--lycium-color-border)"/><rect x="68" y="68" width="198" height="44" rx="5" fill="#171b22"/><path d="M80 82h32m-32 10h68m-68 10h48" stroke="#8ec5b1" strokeWidth="3" strokeLinecap="round"/><rect x="72" y="121" width="130" height="5" rx="2" fill="var(--lycium-color-border)"/></svg></div>;
  if (id === "architecture-designer") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true"><svg viewBox="0 0 320 160"><path d="M79 55 158 39l81 31-67 48-91-23z" fill="none" stroke="var(--lycium-color-accent)" strokeWidth="2"/><rect x="45" y="43" width="67" height="27" rx="6" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><rect x="129" y="25" width="67" height="27" rx="6" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><rect x="211" y="61" width="67" height="27" rx="6" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><rect x="127" y="104" width="67" height="27" rx="6" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><circle cx="78" cy="56" r="5" fill="var(--lycium-color-accent)"/><circle cx="162" cy="39" r="5" fill="#7da996"/><circle cx="245" cy="75" r="5" fill="#d4a96a"/><circle cx="161" cy="117" r="5" fill="#9b87bd"/></svg></div>;
  if (id === "vector-studio") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true"><svg viewBox="0 0 320 160"><rect x="22" y="15" width="276" height="130" rx="8" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><path d="M42 122h236M68 132V31" stroke="var(--lycium-color-border)"/><path d="M80 107 132 52l45 39 67-52" fill="none" stroke="var(--lycium-color-accent)" strokeWidth="5" strokeLinejoin="round"/><circle cx="132" cy="52" r="7" fill="#df7968"/><circle cx="177" cy="91" r="7" fill="#7da996"/><circle cx="244" cy="39" r="7" fill="#b18fc7"/></svg></div>;
  if (id === "ui-designer") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true"><svg viewBox="0 0 320 160"><rect x="25" y="17" width="270" height="126" rx="8" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/><rect x="25" y="17" width="270" height="22" rx="8" fill="var(--lycium-color-surface)"/><rect x="42" y="53" width="94" height="72" rx="6" fill="var(--lycium-color-surface)" stroke="var(--lycium-color-border)"/><rect x="55" y="64" width="68" height="9" rx="3" fill="var(--lycium-color-text)" opacity=".7"/><rect x="55" y="81" width="58" height="5" rx="2" fill="var(--lycium-color-border)"/><rect x="55" y="98" width="52" height="16" rx="5" fill="var(--lycium-color-accent)"/><rect x="153" y="53" width="121" height="27" rx="5" fill="var(--lycium-color-surface)" stroke="var(--lycium-color-border)"/><rect x="153" y="91" width="121" height="34" rx="5" fill="var(--lycium-color-surface)" stroke="var(--lycium-color-accent)"/><path d="M160 61h70m-70 39h79m-79 9h53" stroke="var(--lycium-color-border)" strokeWidth="4" strokeLinecap="round"/></svg></div>;
  if (id === "3d-studio") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true"><svg viewBox="0 0 320 160">
    <defs><linearGradient id="tool-3d-floor" x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--lycium-color-surface)"/><stop offset="1" stopColor="var(--lycium-color-surface-raised)"/></linearGradient></defs>
    <rect x="12" y="12" width="296" height="136" rx="7" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)"/>
    <path d="M12 19a7 7 0 0 1 7-7h282a7 7 0 0 1 7 7v12H12z" fill="var(--lycium-color-surface)"/>
    <circle cx="25" cy="21" r="3" fill="#d86b64"/><circle cx="36" cy="21" r="3" fill="#d7ad60"/><circle cx="47" cy="21" r="3" fill="#72aa87"/>
    <rect x="12" y="31" width="32" height="117" fill="var(--lycium-color-surface)"/>
    <path d="M19 43h17M19 53h17M19 63h17M19 73h17M19 83h17M19 93h17" stroke="var(--lycium-color-border)" strokeWidth="3" strokeLinecap="round"/>
    <rect x="270" y="31" width="38" height="117" fill="var(--lycium-color-surface)"/>
    <path d="M277 43h23M277 53h18M277 83h23M277 93h19M277 103h21" stroke="var(--lycium-color-border)" strokeWidth="3" strokeLinecap="round"/>
    <path d="M44 31h226v117H44z" fill="url(#tool-3d-floor)"/>
    <path d="M54 47h205M54 66h205M54 85h205M54 104h205M54 123h205M75 33v112M110 33v112M145 33v112M180 33v112M215 33v112M250 33v112" stroke="var(--lycium-color-border)" strokeWidth=".7" opacity=".55"/>
    <path d="m161 53 25 14v28l-25 14-25-14V67z" fill="#4778a7" stroke="#b9d2e8" strokeWidth="1.4"/>
    <path d="m161 53 0 29m25-15-25 15-25-15m25 15v28" fill="none" stroke="#d9e8f6" strokeWidth="1.3"/>
    <path d="m147 82 15-9 15 9-15 9z" fill="#e0ad68" stroke="#fff0d7" strokeWidth="1"/>
    <path d="m147 82v18l15 9V91z" fill="#bc7e52" stroke="#fff0d7" strokeWidth="1"/>
    <path d="m162 91 15-9v18l-15 9z" fill="#d89d59" stroke="#fff0d7" strokeWidth="1"/>
    <circle cx="161" cy="82" r="4" fill="var(--lycium-color-accent)" stroke="white" strokeWidth="1.5"/>
  </svg></div>;
  if (id === "floor-plan-designer") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true"><svg viewBox="0 0 320 160"><rect x="42" y="22" width="236" height="116" rx="3" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-text-muted)" strokeWidth="4"/><path d="M152 22v44h126M42 87h73v51m82-73v73" fill="none" stroke="var(--lycium-color-text-muted)" strokeWidth="4"/><rect x="65" y="39" width="57" height="30" rx="6" fill="#d8e7df" stroke="#76a992" strokeWidth="2"/><rect x="174" y="39" width="80" height="18" rx="5" fill="#dce5f4" stroke="#7f9cc7" strokeWidth="2"/><rect x="131" y="91" width="48" height="31" rx="5" fill="#eedfc9" stroke="#c49c64" strokeWidth="2"/><circle cx="230" cy="101" r="12" fill="#ded5ee" stroke="#9b87bd" strokeWidth="2"/></svg></div>;
  if (id === "planner") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="100%" height="100%">
      <rect x="20" y="18" width="280" height="124" rx="8" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)" />
      <line x1="20" y1="42" x2="300" y2="42" stroke="var(--lycium-color-border)" />
      <rect x="34" y="54" width="60" height="32" rx="5" fill="#3b82f6" opacity="0.85" />
      <rect x="106" y="72" width="60" height="44" rx="5" fill="#8b5cf6" opacity="0.85" />
      <rect x="178" y="50" width="60" height="28" rx="5" fill="#10b981" opacity="0.85" />
      <rect x="250" y="88" width="38" height="36" rx="5" fill="#d97706" opacity="0.85" />
    </svg>
  </div>;
  if (id === "flashcards") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="100%" height="100%">
      <rect x="52" y="28" width="216" height="104" rx="10" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)" />
      <rect x="110" y="64" width="100" height="8" rx="4" fill="var(--lycium-color-text)" opacity="0.7" />
      <rect x="130" y="82" width="60" height="6" rx="3" fill="var(--lycium-color-accent)" opacity="0.7" />
    </svg>
  </div>;
  if (id === "blackboard") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="100%" height="100%">
      <rect x="24" y="20" width="272" height="120" rx="8" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)" />
      <path d="M55 110 Q 120 35, 195 95 T 265 55" fill="none" stroke="var(--lycium-color-accent)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="195" cy="95" r="5" fill="#ef4444" />
    </svg>
  </div>;
  if (id === "slideshow") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="100%" height="100%">
      <rect x="36" y="22" width="190" height="116" rx="6" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)" />
      <rect x="54" y="42" width="110" height="10" rx="4" fill="var(--lycium-color-accent)" opacity="0.8" />
      <rect x="54" y="64" width="140" height="6" rx="3" fill="var(--lycium-color-text-muted)" opacity="0.5" />
      <rect x="240" y="26" width="44" height="30" rx="4" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)" />
      <rect x="240" y="64" width="44" height="30" rx="4" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)" />
      <rect x="240" y="102" width="44" height="30" rx="4" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)" />
    </svg>
  </div>;
  if (id === "practice") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="100%" height="100%">
      <rect x="34" y="24" width="252" height="112" rx="8" fill="var(--lycium-color-surface-raised)" stroke="var(--lycium-color-border)" />
      <circle cx="62" cy="58" r="8" fill="#10b981" />
      <rect x="82" y="54" width="150" height="8" rx="4" fill="var(--lycium-color-text)" opacity="0.65" />
      <circle cx="62" cy="94" r="8" fill="none" stroke="var(--lycium-color-border)" strokeWidth="2" />
      <rect x="82" y="90" width="120" height="8" rx="4" fill="var(--lycium-color-text-muted)" opacity="0.5" />
    </svg>
  </div>;
  if (id === "text-to-speech-reader") return <div className="tool-entry-preview tools-featured-preview" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="100%" height="100%">
      {[40, 68, 96, 124, 152, 180, 208, 236, 264].map((x, idx) => {
        const h = [28, 52, 76, 44, 88, 60, 40, 68, 32][idx]!;
        return <rect key={x} x={x} y={80 - h / 2} width="12" height={h} rx="6" fill="var(--lycium-color-accent)" opacity={0.45 + (idx % 3) * 0.2} />;
      })}
    </svg>
  </div>;

  return <div className="tool-entry-preview tool-periodic-preview tools-featured-preview" aria-hidden="true">
    <div className="tool-periodic-mini-grid">{["H","He","Li","Be","B","C","N","O","F","Ne","Na","Mg","Al","Si","P","S","Cl","Ar"].map((symbol,index) => <span key={symbol} data-accent={symbol === "O"}>{index + 1}<b>{symbol}</b></span>)}</div>
    <Atom className="tool-periodic-orbit" size={38}/>
  </div>;
}
