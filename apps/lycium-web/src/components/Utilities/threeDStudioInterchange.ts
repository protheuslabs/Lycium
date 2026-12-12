import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { OBJExporter } from "three/addons/exporters/OBJExporter.js";
import { STLExporter } from "three/addons/exporters/STLExporter.js";
import {
  createSceneDocument, parseThreeDStudioDocument, type GeometrySpec, type StudioMaterial, type ThreeDObject, type ThreeDStudioDocument,
} from "./threeDStudioModel";
import { buildThreeDGeometry, buildThreeDMaterial } from "./threeDStudioRuntime";

export const THREE_D_IMPORT_LIMIT = 50 * 1024 * 1024;
export type ThreeDImportResult = { document: ThreeDStudioDocument; warnings: string[] };
export type ThreeDExportFormat = "lyscene" | "glb" | "gltf" | "obj" | "stl";
export type ThreeDExportResult = { blob: Blob; filename: string; warnings: string[] };

function shortName(value:string,fallback:string){return value.trim().slice(0,120)||fallback;}
function makeId(prefix:string){return `${prefix}-${crypto.randomUUID()}`;}
function materialColor(value:THREE.Color|undefined,fallback="#8aa0b3"){return value?`#${value.getHexString()}`:fallback;}

function geometryToSpec(geometry:THREE.BufferGeometry,warnings:string[],name:string):GeometrySpec{
  const position=geometry.getAttribute("position");
  if(!position||position.count<3)throw new Error("The imported mesh has no usable vertices.");
  const vertices: [number,number,number][]=[];
  const remap:number[]=[];const vertexByPosition=new Map<string,number>();
  for(let index=0;index<position.count;index++){
    const point:[number,number,number]=[position.getX(index),position.getY(index),position.getZ(index)];
    const key=point.map(value=>Math.round(value*1_000_000)).join(":");let vertexId=vertexByPosition.get(key);
    if(vertexId===undefined){vertexId=vertices.push(point)-1;vertexByPosition.set(key,vertexId);}remap.push(vertexId);
  }
  if(vertices.length>80_000)throw new Error("An imported mesh exceeds the 80,000 vertex limit.");
  const index=geometry.getIndex(); const faces:number[][]=[]; const indexCount=index?.count??position.count;
  if(indexCount%3!==0)throw new Error("The imported mesh does not contain complete triangles.");
  let droppedDegenerate=0;
  for(let offset=0;offset<indexCount;offset+=3){
    const face=index?[index.getX(offset),index.getX(offset+1),index.getX(offset+2)]:[offset,offset+1,offset+2];
    const mapped=face.map(vertex=>remap[vertex]!);if(new Set(mapped).size<3){droppedDegenerate++;continue;}
    const [a,b,c]=mapped.map(vertex=>vertices[vertex]!);const ab=new THREE.Vector3(b![0]-a![0],b![1]-a![1],b![2]-a![2]);const ac=new THREE.Vector3(c![0]-a![0],c![1]-a![1],c![2]-a![2]);
    if(ab.cross(ac).lengthSq()<1e-20){droppedDegenerate++;continue;}faces.push(mapped);
  }
  if(droppedDegenerate)warnings.push(`${name}: removed ${droppedDegenerate} degenerate triangle${droppedDegenerate===1?"":"s"} while joining coincident vertices.`);
  if(faces.length>100_000)throw new Error("An imported mesh exceeds the 100,000 face limit.");
  if(!faces.length)throw new Error("The imported mesh contains no non-degenerate faces.");
  return {kind:"mesh",vertices,faces};
}

function addImportedTree(root:THREE.Object3D,document:ThreeDStudioDocument,warnings:string[]):ThreeDStudioDocument{
  const objects:ThreeDObject[]=[]; const materials:StudioMaterial[]=[]; const materialIds=new Map<THREE.Material,string>();
  const visit=(source:THREE.Object3D,parentId:string|null)=>{
    if(source===root&&source.type==="Scene"){for(const child of source.children)visit(child,parentId);return;}
    let kind:ThreeDObject["kind"]|null=null;let geometry:GeometrySpec|undefined;let materialId:string|undefined;let light:ThreeDObject["light"];
    if(source instanceof THREE.Mesh){kind="mesh";geometry=geometryToSpec(source.geometry,warnings,source.name||"Imported mesh");const sourceMaterial=Array.isArray(source.material)?source.material[0]:source.material;if(Array.isArray(source.material)&&source.material.length>1)warnings.push(`${source.name||"A mesh"}: only its first material was retained.`);let nextMaterial=materialIds.get(sourceMaterial);if(!nextMaterial){nextMaterial=makeId("mat");materialIds.set(sourceMaterial,nextMaterial);const meshMaterial=sourceMaterial as THREE.MeshStandardMaterial & {roughness?:number;metalness?:number;emissive?:THREE.Color};materials.push({id:nextMaterial,name:shortName(sourceMaterial.name,"Imported material"),color:materialColor(meshMaterial.color),roughness:meshMaterial.roughness??0.75,metalness:meshMaterial.metalness??0,opacity:meshMaterial.opacity??1,emissive:materialColor(meshMaterial.emissive,"#000000"),wireframe:meshMaterial.wireframe??false});}materialId=nextMaterial;}
    else if(source instanceof THREE.PointLight){kind="pointLight";light={color:materialColor(source.color),intensity:source.intensity,distance:source.distance};}
    else if(source instanceof THREE.DirectionalLight){kind="directionalLight";light={color:materialColor(source.color),intensity:source.intensity};}
    else if(source instanceof THREE.AmbientLight||source instanceof THREE.HemisphereLight){kind="ambientLight";light={color:materialColor(source.color),intensity:source.intensity};}
    else if(source instanceof THREE.Camera){kind="camera";}
    else kind="group";
    const id=makeId(kind==="group"?"group":"obj");
    const importedCamera=source instanceof THREE.PerspectiveCamera||source instanceof THREE.OrthographicCamera?source:null;
    const object:ThreeDObject={id,name:shortName(source.name,kind==="mesh"?"Imported mesh":kind==="group"?"Imported group":kind),kind,parentId,visible:source.visible,position:source.position.toArray() as [number,number,number],rotation:[THREE.MathUtils.radToDeg(source.rotation.x),THREE.MathUtils.radToDeg(source.rotation.y),THREE.MathUtils.radToDeg(source.rotation.z)],scale:source.scale.toArray() as [number,number,number],...(geometry?{geometry}:{}),...(materialId?{materialId}:{}),...(light?{light}:{}),...(kind==="camera"?{camera:{projection:source instanceof THREE.OrthographicCamera?"orthographic" as const:"perspective" as const,fov:source instanceof THREE.PerspectiveCamera?source.fov:45,near:source instanceof THREE.Camera&&"near" in source?source.near as number:0.1,far:source instanceof THREE.Camera&&"far" in source?source.far as number:1000,zoom:importedCamera?.zoom??1}}:{})};
    objects.push(object);
    if(source instanceof THREE.SkinnedMesh)warnings.push(`${source.name||"A mesh"}: rigging and skin weights are not preserved in the native scene.`);
    for(const child of source.children)visit(child,id);
  };
  if(root instanceof THREE.Scene){for(const child of root.children)visit(child,null);}else visit(root,null);
  if(!objects.length)throw new Error("No supported scene objects were found in this file.");
  const allMaterials=[...materials];if(!allMaterials.length)allMaterials.push({id:"mat-default",name:"Default",color:"#8aa0b3",roughness:0.75,metalness:0,opacity:1,emissive:"#000000",wireframe:false});
  const fixedObjects=objects.map(object=>object.kind==="mesh"&&!object.materialId?{...object,materialId:allMaterials[0]!.id}:object);
  return parseThreeDStudioDocument({...document,objects:fixedObjects,materials:allMaterials});
}

function assertNoExternalGltfResources(text:string){
  let gltf:Record<string,unknown>;try{gltf=JSON.parse(text) as Record<string,unknown>;}catch{throw new Error("The .gltf file is not valid JSON.");}
  for(const category of ["buffers","images"]){const entries=gltf[category];if(!Array.isArray(entries))continue;for(const entry of entries){if(entry&&typeof entry==="object"&&"uri" in entry&&typeof (entry as {uri:unknown}).uri==="string"&&!String((entry as {uri:string}).uri).startsWith("data:"))throw new Error("This .gltf refers to external files. For privacy and reliable import, package its resources as a .glb or embed them as data URIs.");}}
}

export async function importThreeDFile(file:File):Promise<ThreeDImportResult>{
  if(file.size>THREE_D_IMPORT_LIMIT)throw new Error("3D model imports are limited to 50 MB.");
  const extension=file.name.split(".").pop()?.toLowerCase();const base=createSceneDocument(file.name.replace(/\.[^.]+$/,""));base.objects=[];base.materials=[];const warnings:string[]=[];let root:THREE.Object3D;
  if(extension==="lyscene"||extension==="json"){
    if(file.size>25*1024*1024)throw new Error("Lycium scene files are limited to 25 MB.");
    const parsed=parseThreeDStudioDocument(JSON.parse(await file.text()));return{document:parsed,warnings:[]};
  }
  if(extension==="glb"){
    const gltf=await new GLTFLoader().parseAsync(await file.arrayBuffer(),"");root=gltf.scene;if(gltf.animations.length)warnings.push("Animation clips are not included in the editable scene document.");
  }else if(extension==="gltf"){
    const text=await file.text();assertNoExternalGltfResources(text);const gltf=await new GLTFLoader().parseAsync(text,"");root=gltf.scene;if(gltf.animations.length)warnings.push("Animation clips are not included in the editable scene document.");
  }else if(extension==="obj"){
    root=new OBJLoader().parse(await file.text());warnings.push("OBJ contains geometry and hierarchy only; external MTL files and texture maps are not loaded.");
  }else if(extension==="stl"){
    const geometry=new STLLoader().parse(await file.arrayBuffer());const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:"#8aa0b3",roughness:0.75}));mesh.name=file.name.replace(/\.[^.]+$/i,"");root=mesh;warnings.push("STL contains geometry only. Material, hierarchy, and units are not encoded by the format.");
  }else throw new Error("Choose a Lycium .lyscene, GLB, self-contained glTF, OBJ, or STL file.");
  const document=addImportedTree(root,{...base,title:file.name.replace(/\.[^.]+$/i,"")},warnings);
  return{document,warnings:[...new Set(warnings)]};
}

function buildExportScene(document:ThreeDStudioDocument):THREE.Scene{
  const scene=new THREE.Scene();const nodes=new Map<string,THREE.Object3D>();
  for(const object of document.objects){let result:THREE.Object3D;
    if(object.kind==="group")result=new THREE.Group();
    else if(object.kind==="camera")result=object.camera?.projection==="orthographic"?new THREE.OrthographicCamera(-1,1,1,-1,object.camera.near,object.camera.far):new THREE.PerspectiveCamera(object.camera?.fov??45,1,object.camera?.near??0.1,object.camera?.far??1000);
    else if(object.kind==="pointLight")result=new THREE.PointLight(object.light!.color,object.light!.intensity,object.light!.distance??0);
    else if(object.kind==="directionalLight")result=new THREE.DirectionalLight(object.light!.color,object.light!.intensity);
    else if(object.kind==="ambientLight")result=new THREE.AmbientLight(object.light!.color,object.light!.intensity);
    else {const material=document.materials.find(item=>item.id===object.materialId)??document.materials[0]!;result=new THREE.Mesh(buildThreeDGeometry(object.geometry!),buildThreeDMaterial(material));}
    result.name=object.name;result.visible=object.visible;result.position.fromArray(object.position);result.rotation.set(...object.rotation.map(THREE.MathUtils.degToRad) as [number,number,number]);result.scale.fromArray(object.scale);nodes.set(object.id,result);
  }
  for(const object of document.objects){const node=nodes.get(object.id)!;const parent=object.parentId?nodes.get(object.parentId):undefined;(parent instanceof THREE.Group?parent:scene).add(node);}
  scene.updateMatrixWorld(true);return scene;
}

export async function exportThreeDScene(document:ThreeDStudioDocument,format:ThreeDExportFormat):Promise<ThreeDExportResult>{
  const scene=buildExportScene(parseThreeDStudioDocument(document));const safeName=document.title.replace(/[^a-z0-9._-]+/gi,"-").replace(/^-+|-+$/g,"").slice(0,80)||"lycium-scene";let blob:Blob;const warnings:string[]=[];
  if(format==="lyscene")blob=new Blob([JSON.stringify(document,null,2)],{type:"application/vnd.lycium.3d-scene+json"});
  else if(format==="glb"||format==="gltf"){
    const result=await new GLTFExporter().parseAsync(scene,{binary:format==="glb",trs:true,onlyVisible:false});
    if(format==="glb"){if(!(result instanceof ArrayBuffer))throw new Error("GLB exporter returned an invalid binary result.");blob=new Blob([result],{type:"model/gltf-binary"});}
    else {blob=new Blob([JSON.stringify(result,null,2)],{type:"model/gltf+json"});warnings.push("The glTF JSON export contains embedded data URIs so it can be downloaded as a single file.");}
  }else if(format==="obj"){blob=new Blob([new OBJExporter().parse(scene)],{type:"text/plain"});warnings.push("OBJ export preserves mesh geometry and object names; materials and lights are not encoded because OBJ needs a companion MTL file.");}
  else {const result=new STLExporter().parse(scene,{binary:true});blob=new Blob([result.buffer],{type:"model/stl"});warnings.push("STL export contains visible mesh geometry only; materials, hierarchy, lights, and units are not encoded.");}
  scene.traverse(node=>{const mesh=node as THREE.Mesh;if(mesh.geometry)mesh.geometry.dispose();if(Array.isArray(mesh.material))mesh.material.forEach(item=>item.dispose());else if(mesh.material)mesh.material.dispose();});
  return{blob,filename:`${safeName}.${format}`,warnings};
}
