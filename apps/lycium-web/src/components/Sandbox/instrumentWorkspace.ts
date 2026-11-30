export type InstrumentWorkspaceTool="molecule"|"atom"|"reaction"|"graph";
type Envelope={version:1;tool:InstrumentWorkspaceTool;document:unknown;updatedAt:string};
const key=(tool:InstrumentWorkspaceTool)=>`lycium-instrument-workspace-v1:${tool}`;
const transferKey="lycium-instrument-transfer-v1";

export function publishInstrumentDocument(tool:InstrumentWorkspaceTool,document:unknown){
  if(typeof window==="undefined")return;
  const envelope:Envelope={version:1,tool,document:structuredClone(document),updatedAt:new Date().toISOString()};
  localStorage.setItem(key(tool),JSON.stringify(envelope));
}
export function readInstrumentDocument(tool:InstrumentWorkspaceTool){
  if(typeof window==="undefined")return null;
  try{const value=JSON.parse(localStorage.getItem(key(tool))??"") as Envelope;return value.version===1&&value.tool===tool?structuredClone(value.document):null}catch{return null}
}
export function stageInstrumentDocument(tool:InstrumentWorkspaceTool,document:unknown){
  if(typeof window==="undefined")return;
  localStorage.setItem(transferKey,JSON.stringify({version:1,tool,document,updatedAt:new Date().toISOString()} satisfies Envelope));
}
export function consumeStagedInstrumentDocument(tool:InstrumentWorkspaceTool){
  if(typeof window==="undefined")return null;
  try{const value=JSON.parse(localStorage.getItem(transferKey)??"") as Envelope;if(value.version!==1||value.tool!==tool)return null;localStorage.removeItem(transferKey);return structuredClone(value.document)}catch{return null}
}
