import { createObject, type BlackboardAsset, type InstrumentSnapshotObject } from "./blackboardModel";

const svgData=(content:string)=>`data:image/svg+xml;charset=utf-8,${encodeURIComponent(content)}`;
const shell=(body:string,width=520,height=300)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" rx="20" fill="#f8fafc"/><g font-family="Arial,sans-serif">${body}</g></svg>`;
const templates={
  molecule:{title:"Water molecule",width:520,height:300,svg:shell(`<g stroke="#64748b" stroke-width="14" stroke-linecap="round"><path d="M235 140L145 205M285 140l90 65"/></g><g text-anchor="middle" dominant-baseline="central" font-weight="700"><circle cx="260" cy="120" r="62" fill="#ef4444"/><text x="260" y="120" font-size="46" fill="white">O</text><circle cx="125" cy="220" r="42" fill="#dbeafe" stroke="#94a3b8" stroke-width="3"/><text x="125" y="220" font-size="34" fill="#111827">H</text><circle cx="395" cy="220" r="42" fill="#dbeafe" stroke="#94a3b8" stroke-width="3"/><text x="395" y="220" font-size="34" fill="#111827">H</text></g>`)},
  atom:{title:"Carbon-12 atom",width:520,height:300,svg:shell(`<g transform="translate(260 150)" fill="none" stroke="#60a5fa" stroke-width="3"><ellipse rx="185" ry="65"/><ellipse rx="185" ry="65" transform="rotate(60)"/><ellipse rx="185" ry="65" transform="rotate(120)"/></g><g transform="translate(260 150)" text-anchor="middle" dominant-baseline="central"><circle r="56" fill="#1e293b"/><text font-size="34" font-weight="700" fill="white">C</text></g><g fill="#2563eb"><circle cx="445" cy="150" r="12"/><circle cx="168" cy="10" r="12"/><circle cx="168" cy="290" r="12"/></g>`)},
  reaction:{title:"Formation of water",width:620,height:260,svg:shell(`<g text-anchor="middle" dominant-baseline="central" fill="#111827"><text x="310" y="72" font-size="28" font-weight="700">2H₂ + O₂ → 2H₂O</text><text x="310" y="120" font-size="17" fill="#64748b">Hydrogen and oxygen form water</text></g><g transform="translate(190 190)"><circle cx="0" r="22" fill="#dbeafe" stroke="#94a3b8"/><circle cx="50" r="22" fill="#dbeafe" stroke="#94a3b8"/><path d="M90 0h80" stroke="#1d4ed8" stroke-width="5"/><path d="m170 0-18-12v24z" fill="#1d4ed8"/><circle cx="245" r="30" fill="#ef4444"/><circle cx="205" cy="30" r="20" fill="#dbeafe"/><circle cx="285" cy="30" r="20" fill="#dbeafe"/></g>`,620,260)},
  graph:{title:"Function graph",width:620,height:320,svg:shell(`<g stroke="#cbd5e1" stroke-width="1">${Array.from({length:11},(_,i)=>`<path d="M60 ${30+i*25}H590"/><path d="M${65+i*50} 25V290"/>`).join("")}</g><g stroke="#64748b" stroke-width="2"><path d="M60 160H590"/><path d="M310 25V295"/></g><path d="M70 265C165 225 240 50 310 50S455 225 580 265" fill="none" stroke="#1d4ed8" stroke-width="5"/><text x="88" y="58" font-size="20" fill="#111827">y = x²</text>`,620,320)},
} as const;

export type SnapshotTool=keyof typeof templates;
export function createInstrumentSnapshot(toolType:SnapshotTool,position={x:-260,y:-150}){
  const template=templates[toolType],assetId=`asset-${crypto.randomUUID()}`;
  const asset:BlackboardAsset={id:assetId,mimeType:"image/svg+xml",dataUrl:svgData(template.svg),width:template.width,height:template.height};
  const object=createObject("instrument",{x:position.x,y:position.y,width:template.width*.7,height:template.height*.7,assetId,toolType,documentVersion:1,sourceDocument:{kind:`${toolType}-example`,version:1},renderOptions:{background:"transparent"}}) as InstrumentSnapshotObject;
  return{asset,object,title:template.title};
}
