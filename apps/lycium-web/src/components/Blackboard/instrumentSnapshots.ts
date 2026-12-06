import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ATOM_EXAMPLES, atomicProperties, type AtomicDocument } from "../Atom/atomicModel";
import { MOLECULE_EXAMPLES, type MoleculeDocument } from "../Molecule/moleculeModel";
import { molecularFormula } from "../Molecule/moleculeChemistry";
import MoleculeDiagram from "../Molecule/MoleculeDiagram";
import AtomicDiagram from "../Atom/AtomicDiagram";
import { REACTION_EXAMPLES, type ReactionDocument } from "../Reaction/reactionModel";
import type { GraphDocument } from "../Tools/graphDocument";
import { graphExpressionCurve } from "../Tools/graphExpressions";
import * as functionPlot from "function-plot";
import { createObject, type BlackboardAsset, type InstrumentSnapshotObject } from "./blackboardModel";

const enc=(s:string)=>`data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
const esc=(s:string)=>s.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]!));
const svg=(body:string,w:number,h:number)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g font-family="Arial,sans-serif">${body}</g></svg>`;
const copy=<T,>(v:T):T=>JSON.parse(JSON.stringify(v));
export type SnapshotTool="molecule"|"atom"|"reaction"|"graph";
export type InstrumentCaptureDocument={molecule:MoleculeDocument;atom:AtomicDocument;reaction:ReactionDocument;graph:GraphDocument};
type Capture={title:string;width:number;height:number;svg:string;renderOptions:Record<string,unknown>};

function molecule(document:MoleculeDocument):Capture{
  const width=520,height=300,formula=molecularFormula(document);
  const rendered=renderToStaticMarkup(createElement(MoleculeDiagram,{document,label:`${formula} molecular structure`,displayMode:"model"}));
  const styles=`<style>.molecule-diagram{display:block;width:100%;height:100%;overflow:visible}.molecule-diagram-bond line{stroke:#334155;stroke-width:3;stroke-linecap:round}.molecule-diagram-body{fill:color-mix(in srgb,var(--atom-color) 76%,#e2e8f0);stroke:color-mix(in srgb,var(--atom-color) 72%,#111827);stroke-width:1.5}.molecule-diagram-atom text{fill:var(--atom-label-color);font:650 22px Arial,sans-serif;pointer-events:none}.scientific-particle-sphere{filter:drop-shadow(0 1.4px 1.6px rgb(2 6 23/.35))}.scientific-particle-specular{fill:rgb(255 255 255/.7);filter:blur(.45px)}</style>`;
  const body=rendered.replace(/^<svg\b/,`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"`).replace("</svg>",`${styles}</svg>`);
  return{title:`${formula} molecular structure`,width,height,svg:body,renderOptions:{displayMode:"model",background:"transparent",renderer:"molecule-studio:MoleculeDiagram",sourceSchema:"lycium-molecule-v1"}};
}
function atom(document:AtomicDocument):Capture{
  const width=520,height=300,props=atomicProperties(document);
  const diagram=renderToStaticMarkup(createElement("svg",{xmlns:"http://www.w3.org/2000/svg",width,height,viewBox:"0 0 520 300",role:"img","aria-label":props.element?`${props.element.name} ${props.massNumber}`:"Atomic structure"},createElement("style",null,`.atom-position{transform:translate(var(--atom-x),var(--atom-y))}.atom-shell{fill:none;stroke:#94a3b8;stroke-width:1.4;stroke-dasharray:5 6}.atom-nucleus-field{fill:#dbeafe;fill-opacity:.6;stroke:#94a3b8;stroke-width:1.5}.atom-proton .atom-particle,.atom-particle.atom-proton{fill:#d97745;stroke:#7c2d12}.atom-neutron .atom-particle,.atom-particle.atom-neutron{fill:#4b5563;stroke:#111827}.atom-electron{fill:#5146e5;stroke:#312e81}.atom-particle{stroke-width:1.1;filter:drop-shadow(0 1px 1px rgb(0 0 0/.2))}.atom-native-nucleon text{fill:white;text-anchor:middle;dominant-baseline:central;font:700 8px Arial,sans-serif;pointer-events:none}.scientific-particle-sphere{filter:drop-shadow(0 1.4px 1.6px rgb(2 6 23/.35))}.scientific-particle-specular{fill:rgb(255 255 255/.7);filter:blur(.45px)}`),createElement("g",{transform:"translate(260 150) scale(.58)"},createElement(AtomicDiagram,{document}))));
  const title=props.element?`${props.element.name} · ${props.massNumber}`:"Atomic structure";
  return{title,width,height,svg:diagram,renderOptions:{representation:"shell-model",background:"transparent",renderer:"atom-studio:AtomicDiagram",sourceSchema:"lycium-atom-v1"}};
}
const species=(v:ReactionDocument["reactants"][number])=>`${v.coefficient===1?"":v.coefficient}${v.formula}${v.charge?`${Math.abs(v.charge)===1?"":Math.abs(v.charge)}${v.charge>0?"+":"−"}`:""}`;
function reaction(document:ReactionDocument):Capture{const width=620,height=260,left=document.reactants.map(species).join(" + "),right=document.products.map(species).join(" + "),equation=`${left} → ${right}`,tiles=(items:typeof document.reactants,start:number)=>items.map((v,i)=>`<g><rect x="${start+i*92-34}" y="145" width="68" height="54" rx="12" fill="#dbeafe" stroke="#93c5fd"/><text x="${start+i*92}" y="173" text-anchor="middle" dominant-baseline="central" font-size="17" font-weight="700">${esc(v.formula)}</text></g>`).join("");return{title:"Reaction equation",width,height,svg:svg(`<text x="310" y="72" text-anchor="middle" font-size="28" font-weight="700">${esc(equation)}</text>${tiles(document.reactants,90)}<path d="M280 172h60" stroke="#1d4ed8" stroke-width="5"/><path d="m340 172-15-10v20z" fill="#1d4ed8"/>${tiles(document.products,430)}`,width,height),renderOptions:{view:"equation-and-particles",background:"transparent",renderer:"reaction-document-v1"}}}
function graph(document:GraphDocument):Capture{const width=620,height=320,v=document.viewport??{x:[-5,5] as [number,number],y:[-2,8] as [number,number]},mx=(x:number)=>46+(x-v.x[0])/(v.x[1]-v.x[0])*556,my=(y:number)=>22+(v.y[1]-y)/(v.y[1]-v.y[0])*266,grid=document.settings.grid?Array.from({length:11},(_,i)=>`<path d="M46 ${22+i*26.6}H602"/><path d="M${46+i*55.6} 22V288"/>`).join(""):"",parameters=Object.fromEntries(document.parameters.map(item=>[item.name,item.value])),paths=document.expressions.filter(e=>e.visible).map(e=>{try{const curve=graphExpressionCurve(e,parameters,functionPlot),segments:string[][]=[[]];for(let i=0;i<=320;i++){const x=v.x[0]+i/320*(v.x[1]-v.x[0]),y=curve.evaluate(x);if(Number.isFinite(y)&&y>=v.y[0]-Math.abs(v.y[1]-v.y[0])&&y<=v.y[1]+Math.abs(v.y[1]-v.y[0]))segments.at(-1)!.push(`${mx(x)},${my(y)}`);else if(segments.at(-1)!.length)segments.push([])}return segments.filter(points=>points.length>1).map(points=>`<polyline points="${points.join(" ")}" fill="none" stroke="${e.color}" stroke-width="4"/>`).join("")}catch{return""}}).join("");return{title:document.labels?.title||"Function graph",width,height,svg:svg(`<g stroke="#dbeafe">${grid}</g><g stroke="#64748b" stroke-width="2"><path d="M46 ${my(0)}H602"/><path d="M${mx(0)} 22V288"/></g>${paths}<text x="58" y="48" font-size="18" font-weight="700">${esc(document.expressions[0]?.expr??"Graph")}</text>`,width,height),renderOptions:{viewport:copy(v),background:"transparent",renderer:"graph-document-v1"}}}

const defaultGraph:GraphDocument={version:1,expressions:[{id:"f1",expr:"x^2",color:"#1d4ed8",visible:true}],parameters:[],viewport:{x:[-5,5],y:[-2,8]},settings:{grid:true,precision:"auto",snapToGrid:true},presentation:{interactiveParameters:[]}};
const defaults:InstrumentCaptureDocument={molecule:MOLECULE_EXAMPLES.water,atom:ATOM_EXAMPLES.carbon12,reaction:REACTION_EXAMPLES.water.document,graph:defaultGraph};
export function captureInstrumentDocument<T extends SnapshotTool>(tool:T,document:InstrumentCaptureDocument[T]){const result=tool==="molecule"?molecule(document as MoleculeDocument):tool==="atom"?atom(document as AtomicDocument):tool==="reaction"?reaction(document as ReactionDocument):graph(document as GraphDocument);return{...result,sourceDocument:copy(document)}}
export function createInstrumentSnapshot(tool:SnapshotTool,position={x:-260,y:-150},source?:unknown){const capture=captureInstrumentDocument(tool,(source??defaults[tool]) as never),id=`asset-${crypto.randomUUID()}`,asset:BlackboardAsset={id,mimeType:"image/svg+xml",dataUrl:enc(capture.svg),width:capture.width,height:capture.height},object=createObject("instrument",{x:position.x,y:position.y,width:capture.width*.7,height:capture.height*.7,assetId:id,toolType:tool,documentVersion:1,sourceDocument:capture.sourceDocument,renderOptions:capture.renderOptions}) as InstrumentSnapshotObject;return{asset,object,title:capture.title}}
