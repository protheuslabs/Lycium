import { atomVisual, type MoleculeDisplayMode } from "./moleculeAppearance";
import type { MoleculeDocument } from "./moleculeModel";

const offsets=(order:1|2|3)=>order===1?[0]:order===2?[-3.5,3.5]:[-6,0,6];
export function moleculeDiagramGeometry(document:MoleculeDocument,displayMode:MoleculeDisplayMode="model"){
  const xs=document.atoms.map(atom=>atom.x),ys=document.atoms.map(atom=>atom.y),bounds={minX:Math.min(...xs,0)-42,maxX:Math.max(...xs,0)+42,minY:Math.min(...ys,0)-42,maxY:Math.max(...ys,0)+42};
  const atoms=document.atoms.map(atom=>({atom,visual:atomVisual(atom.element,displayMode)}));
  const bonds=document.bonds.flatMap(link=>{const source=document.atoms.find(atom=>atom.id===link.source),target=document.atoms.find(atom=>atom.id===link.target);if(!source||!target)return[];const dx=target.x-source.x,dy=target.y-source.y,length=Math.hypot(dx,dy)||1,ux=dx/length,uy=dy/length,nx=-uy,ny=ux,sourceRadius=atomVisual(source.element,displayMode).radius,targetRadius=atomVisual(target.element,displayMode).radius;return offsets(link.order).map(offset=>({id:`${link.id}-${offset}`,x1:source.x+ux*sourceRadius+nx*offset,y1:source.y+uy*sourceRadius+ny*offset,x2:target.x-ux*targetRadius+nx*offset,y2:target.y-uy*targetRadius+ny*offset}))});
  return{bounds,atoms,bonds};
}
