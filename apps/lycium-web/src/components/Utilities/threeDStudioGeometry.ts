import type { GeometrySpec, ThreeDPrimitive, Vector3Tuple } from "./threeDStudioTypes";

export const MAX_VERTICES = 80_000;
export const MAX_FACES = 100_000;
const vec = (x = 0, y = 0, z = 0): Vector3Tuple => [x, y, z];
const clone = <T,>(value: T): T => structuredClone(value);

export function primitiveGeometry(kind: ThreeDPrimitive): GeometrySpec {
  switch (kind) {
    case "box": return { kind, width: 1, height: 1, depth: 1 };
    case "sphere": return { kind, radius: 0.5, widthSegments: 24, heightSegments: 16 };
    case "cylinder": return { kind, radiusTop: 0.5, radiusBottom: 0.5, height: 1, radialSegments: 24 };
    case "cone": return { kind, radius: 0.5, height: 1, radialSegments: 24 };
    case "plane": return { kind, width: 1, height: 1 };
    case "torus": return { kind, radius: 0.5, tube: 0.15, radialSegments: 12, tubularSegments: 36 };
    case "pyramid": return { kind, size: 1, height: 1 };
    case "circle": return { kind, radius: 0.5, segments: 32 };
  }
}

export function geometryToTopology(spec: GeometrySpec): Extract<GeometrySpec, { kind: "mesh" }> {
  if (spec.kind === "mesh") return clone(spec);
  const vertices: Vector3Tuple[] = [];
  const faces: number[][] = [];
  if (spec.kind === "box") {
    const x = spec.width / 2, y = spec.height / 2, z = spec.depth / 2;
    vertices.push([-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]);
    faces.push([0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[1,2,6,5],[0,4,7,3]);
  } else if (spec.kind === "plane") {
    const x = spec.width / 2, y = spec.height / 2;
    vertices.push([-x,-y,0],[x,-y,0],[x,y,0],[-x,y,0]); faces.push([0,1,2,3]);
  } else if (spec.kind === "pyramid") {
    const x = spec.size / 2, h = spec.height / 2;
    vertices.push([-x,-h,-x],[x,-h,-x],[x,-h,x],[-x,-h,x],[0,h,0]); faces.push([0,1,2,3],[0,4,1],[1,4,2],[2,4,3],[3,4,0]);
  } else if (spec.kind === "circle") {
    vertices.push([0,0,0]);
    for (let index = 0; index < spec.segments; index++) { const angle = index / spec.segments * Math.PI * 2; vertices.push([Math.cos(angle) * spec.radius, Math.sin(angle) * spec.radius, 0]); }
    for (let index = 0; index < spec.segments; index++) faces.push([0,index + 1,(index + 1) % spec.segments + 1]);
  } else if (spec.kind === "sphere") {
    const rows = Math.max(3, Math.min(spec.heightSegments, 32)), columns = Math.max(6, Math.min(spec.widthSegments, 64));
    vertices.push([0,spec.radius,0]);
    for (let row = 1; row < rows; row++) {
      const phi = row / rows * Math.PI;
      for (let column = 0; column < columns; column++) { const theta = column / columns * Math.PI * 2; vertices.push([spec.radius * Math.sin(phi) * Math.cos(theta), spec.radius * Math.cos(phi), spec.radius * Math.sin(phi) * Math.sin(theta)]); }
    }
    const bottom = vertices.push([0,-spec.radius,0]) - 1;
    for (let column = 0; column < columns; column++) faces.push([0,1 + (column + 1) % columns,1 + column]);
    for (let row = 0; row < rows - 2; row++) for (let column = 0; column < columns; column++) { const a=1+row*columns+column,b=1+row*columns+(column+1)%columns,c=b+columns,d=a+columns; faces.push([a,b,c,d]); }
    const lastRing = 1 + (rows - 2) * columns;
    for (let column = 0; column < columns; column++) faces.push([lastRing + (column + 1) % columns,bottom,lastRing + column]);
  } else if (spec.kind === "cylinder" || spec.kind === "cone") {
    const segments = Math.max(3, Math.min(spec.radialSegments, 64));
    const topRadius = spec.kind === "cone" ? 0 : spec.radiusTop;
    const bottomRadius = spec.kind === "cone" ? spec.radius : spec.radiusBottom;
    const halfHeight = spec.height / 2;
    const bottomStart = bottomRadius > 0 ? 0 : -1;
    for (let index = 0; index < segments && bottomRadius > 0; index++) { const angle=index/segments*Math.PI*2; vertices.push([Math.cos(angle)*bottomRadius,-halfHeight,Math.sin(angle)*bottomRadius]); }
    const topStart = topRadius > 0 ? vertices.length : -1;
    for (let index = 0; index < segments && topRadius > 0; index++) { const angle=index/segments*Math.PI*2; vertices.push([Math.cos(angle)*topRadius,halfHeight,Math.sin(angle)*topRadius]); }
    const bottomApex = bottomRadius === 0 ? vertices.push([0,-halfHeight,0])-1 : -1;
    const topApex = topRadius === 0 ? vertices.push([0,halfHeight,0])-1 : -1;
    for (let index = 0; index < segments; index++) {
      const next = (index + 1) % segments;
      if (topRadius === 0) faces.push([bottomStart + index,topApex,bottomStart + next]);
      else if (bottomRadius === 0) faces.push([bottomApex,topStart + index,topStart + next]);
      else faces.push([bottomStart + index,topStart + index,topStart + next,bottomStart + next]);
    }
    if (bottomRadius > 0) { const center=vertices.push([0,-halfHeight,0])-1; for (let index=0;index<segments;index++) faces.push([center,bottomStart+index,bottomStart+(index+1)%segments]); }
    if (topRadius > 0) { const center=vertices.push([0,halfHeight,0])-1; for (let index=0;index<segments;index++) faces.push([center,topStart+(index+1)%segments,topStart+index]); }
  } else if (spec.kind === "torus") {
    const radial=Math.min(spec.radialSegments,24), tubular=Math.min(spec.tubularSegments,48);
    for (let row=0;row<radial;row++) for (let column=0;column<tubular;column++) { const u=row/radial*Math.PI*2,v=column/tubular*Math.PI*2,r=spec.radius+spec.tube*Math.cos(v); vertices.push([r*Math.cos(u),spec.tube*Math.sin(v),r*Math.sin(u)]); }
    for (let row=0;row<radial;row++) for (let column=0;column<tubular;column++) { const a=row*tubular+column,b=row*tubular+(column+1)%tubular,c=((row+1)%radial)*tubular+(column+1)%tubular,d=((row+1)%radial)*tubular+column; faces.push([a,b,c,d]); }
  }
  return { kind: "mesh", vertices, faces };
}

function faceNormal(vertices: Vector3Tuple[], face: number[]): Vector3Tuple {
  const a=vertices[face[0]!]!,b=vertices[face[1]!]!,c=vertices[face[2]!]!;
  const u:Vector3Tuple=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v:Vector3Tuple=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  const n:Vector3Tuple=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const length=Math.hypot(...n)||1; return [n[0]/length,n[1]/length,n[2]/length];
}

export function extrudeFaces(geometry: Extract<GeometrySpec,{kind:"mesh"}>,indices: number[],distance: number): Extract<GeometrySpec,{kind:"mesh"}> {
  if (!Number.isFinite(distance)||distance<0.001||distance>1000) throw new Error("Extrusion distance must be between 0.001 and 1,000 meters.");
  const selected=new Set(indices); if(!selected.size||[...selected].some(index=>!Number.isInteger(index)||index<0||index>=geometry.faces.length)) throw new Error("Select one or more faces to extrude.");
  const vertices=geometry.vertices.map(point=>[...point] as Vector3Tuple),faces=geometry.faces.filter((_,index)=>!selected.has(index)).map(face=>[...face]);
  const selectedFaces=[...selected].map(index=>geometry.faces[index]!); const vertexNormals=new Map<number,Vector3Tuple>();
  for(const face of selectedFaces){const normal=faceNormal(geometry.vertices,face);for(const vertexIndex of face){const prior=vertexNormals.get(vertexIndex)??vec();vertexNormals.set(vertexIndex,[prior[0]+normal[0],prior[1]+normal[1],prior[2]+normal[2]]);}}
  const duplicate=new Map<number,number>();
  for(const [index,raw] of vertexNormals){const length=Math.hypot(...raw)||1,normal=raw.map(value=>value/length) as Vector3Tuple,point=geometry.vertices[index]!;duplicate.set(index,vertices.push([point[0]+normal[0]*distance,point[1]+normal[1]*distance,point[2]+normal[2]*distance])-1);}
  const edgeKey=(a:number,b:number)=>a<b?`${a}:${b}`:`${b}:${a}`;const counts=new Map<string,{count:number;edge:[number,number]}>();
  selectedFaces.forEach(face=>face.forEach((a,index)=>{const b=face[(index+1)%face.length]!,key=edgeKey(a,b),found=counts.get(key);counts.set(key,{count:(found?.count??0)+1,edge:[a,b]});}));
  for(const {count,edge:[a,b]} of counts.values())if(count===1)faces.push([a,b,duplicate.get(b)!,duplicate.get(a)!]);
  faces.push(...selectedFaces.map(face=>face.map(index=>duplicate.get(index)!)));
  if(vertices.length>MAX_VERTICES||faces.length>MAX_FACES)throw new Error("This edit exceeds supported mesh size limits.");
  return {kind:"mesh",vertices,faces};
}

export function subdivideFaces(geometry: Extract<GeometrySpec,{kind:"mesh"}>,indices:number[]):Extract<GeometrySpec,{kind:"mesh"}> {
  const selected=new Set(indices);if(!selected.size||[...selected].some(index=>!Number.isInteger(index)||index<0||index>=geometry.faces.length))throw new Error("Select one or more faces to subdivide.");
  const vertices=geometry.vertices.map(point=>[...point] as Vector3Tuple),midpointCache=new Map<string,number>();
  const midpoint=(a:number,b:number)=>{const key=a<b?`${a}:${b}`:`${b}:${a}`;if(!midpointCache.has(key)){const p=geometry.vertices[a]!,q=geometry.vertices[b]!;midpointCache.set(key,vertices.push([(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2])-1);}return midpointCache.get(key)!;};
  const faces:number[][]=[];geometry.faces.forEach((face,faceIndex)=>{if(!selected.has(faceIndex)){faces.push([...face]);return;}const mids=face.map((vertex,index)=>midpoint(vertex,face[(index+1)%face.length]!));const center=vertices.push([face.reduce((sum,index)=>sum+geometry.vertices[index]![0],0)/face.length,face.reduce((sum,index)=>sum+geometry.vertices[index]![1],0)/face.length,face.reduce((sum,index)=>sum+geometry.vertices[index]![2],0)/face.length])-1;face.forEach((vertex,index)=>faces.push([vertex,mids[index]!,center,mids[(index+face.length-1)%face.length]!]));});
  if(vertices.length>MAX_VERTICES||faces.length>MAX_FACES)throw new Error("This edit exceeds supported mesh size limits.");
  return {kind:"mesh",vertices,faces};
}
