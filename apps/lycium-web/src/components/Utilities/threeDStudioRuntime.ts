import * as THREE from "three";
import {
  type GeometrySpec, type StudioMaterial, type ThreeDObject, type ThreeDStudioDocument, type Vector3Tuple,
} from "./threeDStudioModel";
import { applyWorldDeltaToLocalTransform, applyWorldDeltaToRoots, eulerRadiansFromDocumentRotation, selectedHierarchyRoots } from "./threeDStudioTransforms";
import { ThreeDViewportFramework } from "./threeDViewportFramework";

export type TransformMode = "select" | "translate" | "rotate" | "scale";
export type EditSelectionMode = "vertex" | "edge" | "face";
export type ShadingMode = "wireframe" | "solid" | "material";
export type RuntimeTransform = { id: string; position: Vector3Tuple; rotation: Vector3Tuple; scale: Vector3Tuple };
export type RuntimeCameraView = { position: Vector3Tuple; target: Vector3Tuple; fov: number; zoom: number };
export type ViewDirection = "front" | "back" | "top" | "bottom" | "left" | "right" | "camera";

type MultiOrigin = { id: string; world: THREE.Matrix4 };

function vector(values: Vector3Tuple) { return new THREE.Vector3(...values); }
function color(hex: string) { return new THREE.Color(hex); }

export function buildThreeDGeometry(spec: GeometrySpec): THREE.BufferGeometry {
  switch (spec.kind) {
    case "box": return new THREE.BoxGeometry(spec.width,spec.height,spec.depth);
    case "sphere": return new THREE.SphereGeometry(spec.radius,spec.widthSegments,spec.heightSegments);
    case "cylinder": return new THREE.CylinderGeometry(spec.radiusTop,spec.radiusBottom,spec.height,spec.radialSegments);
    case "cone": return new THREE.ConeGeometry(spec.radius,spec.height,spec.radialSegments);
    case "plane": return new THREE.PlaneGeometry(spec.width,spec.height);
    case "torus": return new THREE.TorusGeometry(spec.radius,spec.tube,spec.radialSegments,spec.tubularSegments);
    case "pyramid": { const geometry = new THREE.ConeGeometry(spec.size/Math.SQRT2,spec.height,4); geometry.rotateY(Math.PI/4); return geometry; }
    case "circle": return new THREE.CircleGeometry(spec.radius,spec.segments);
    case "mesh": {
      const positions: number[] = []; const faceIndexMap: number[] = [];
      spec.faces.forEach((face,faceIndex) => { for (let i=1;i<face.length-1;i++) { for (const vertexId of [face[0]!,face[i]!,face[i+1]!]) positions.push(...spec.vertices[vertexId]!); faceIndexMap.push(faceIndex); } });
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3)); geometry.computeVertexNormals();
      geometry.userData.lyciumFaceIndexMap = faceIndexMap;
      return geometry;
    }
  }
}

export function buildThreeDMaterial(spec: StudioMaterial, shading: ShadingMode = "material"): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color:color(spec.color), roughness:spec.roughness, metalness:spec.metalness, opacity:spec.opacity, transparent:spec.opacity<1, emissive:color(spec.emissive), wireframe:shading === "wireframe" || spec.wireframe, side:THREE.DoubleSide });
}

export class ThreeDStudioRuntime extends ThreeDViewportFramework {
  readonly contentRoot = new THREE.Group();
  readonly grid = new THREE.GridHelper(20,40,"#657487","#465363");
  readonly axes = new THREE.AxesHelper(3);
  private readonly objects = new Map<string,THREE.Object3D>();
  private readonly meshById = new Map<string,THREE.Mesh>();
  private readonly selectable: THREE.Object3D[] = [];
  private selectionHelpers: THREE.BoxHelper[] = [];
  private editPoints: THREE.Points | null = null;
  private editLines: THREE.LineSegments | null = null;
  private editFaceOverlay: THREE.Mesh | null = null;
  private multiPivot: THREE.Group | null = null;
  private multiOrigin: { pivotWorld: THREE.Matrix4; objects: MultiOrigin[] } | null = null;
  private rejectedMultiTransform = false;
  private selectedIds: string[] = [];
  private currentDocument: ThreeDStudioDocument;
  private transformMode: TransformMode = "select";
  private editMode: EditSelectionMode | null = null;
  private shading: ShadingMode = "material";
  private renderFrame = 0;
  private activeOrbit = false;
  private orbitStopTimer: number | null = null;
  private cameraSignature = "";
  private onTransformCommit?: (transforms: RuntimeTransform[]) => void;
  private onTransformStart?: () => void;
  private onTransformRejected?: (message:string) => void;
  private onCameraCommit?: (camera: RuntimeCameraView) => void;

  constructor(canvas:HTMLCanvasElement,document:ThreeDStudioDocument,handlers:{onTransformCommit?:(transforms:RuntimeTransform[])=>void;onTransformStart?:()=>void;onTransformRejected?:(message:string)=>void;onCameraCommit?:(camera:RuntimeCameraView)=>void}={}){
    super(canvas,{projection:document.settings.cameraProjection,background:document.settings.background,camera:{position:vector(document.settings.activeCamera.position),target:vector(document.settings.activeCamera.target),fov:document.settings.activeCamera.fov,zoom:document.settings.activeCamera.zoom}});
    this.currentDocument=document;this.onTransformCommit=handlers.onTransformCommit;this.onTransformStart=handlers.onTransformStart;this.onTransformRejected=handlers.onTransformRejected;this.onCameraCommit=handlers.onCameraCommit;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.scene.add(new THREE.HemisphereLight("#dceaff","#35404f",1.6));
    const key=new THREE.DirectionalLight("#fff0d8",2.35);key.position.set(-5,9,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);this.scene.add(key);
    const fill=new THREE.DirectionalLight("#83b9ed",0.65);fill.position.set(7,4,-5);this.scene.add(fill);
    this.scene.add(this.grid,this.axes,this.contentRoot);this.grid.visible=document.settings.grid;this.axes.visible=document.settings.axes;this.grid.position.y=-0.002;
    this.cameraSignature=JSON.stringify(document.settings.activeCamera);
    this.orbit.addEventListener("start",this.onOrbitStart);this.orbit.addEventListener("end",this.onOrbitEnd);
    this.transform.addEventListener("change",this.render);this.transform.addEventListener("dragging-changed",this.onTransformDragging as (event:THREE.Event)=>void);this.transform.addEventListener("objectChange",this.onTransformObjectChange as (event:THREE.Event)=>void);
    this.setDocument(document);this.render();
  }

  private scheduleDampedOrbit = () => {
    if (this.disposed || !this.activeOrbit || this.renderFrame) return;
    this.renderFrame=window.requestAnimationFrame(()=>{ this.renderFrame=0; if (this.disposed || !this.activeOrbit) return; this.orbit.update(); this.render(); this.scheduleDampedOrbit(); });
  };
  private onOrbitStart = () => { this.activeOrbit=true; if(this.orbitStopTimer!==null)window.clearTimeout(this.orbitStopTimer); this.scheduleDampedOrbit(); };
  private onOrbitEnd = () => { if(this.orbitStopTimer!==null)window.clearTimeout(this.orbitStopTimer); this.orbitStopTimer=window.setTimeout(()=>{this.activeOrbit=false;this.orbitStopTimer=null;this.commitCameraView();},300); };

  private onTransformDragging = (event: { value?: boolean }) => {
    this.orbit.enabled=!event.value;
    if(event.value){
      this.rejectedMultiTransform=false;
      this.onTransformStart?.();
      if(this.multiPivot) this.captureMultiOrigin();
      else this.multiOrigin=null;
    } else {
      const transforms=this.selectedIds.flatMap(id=>{const object=this.objects.get(id); return object ? [{id,position:object.position.toArray() as Vector3Tuple,rotation:[THREE.MathUtils.radToDeg(object.rotation.x),THREE.MathUtils.radToDeg(object.rotation.y),THREE.MathUtils.radToDeg(object.rotation.z)] as Vector3Tuple,scale:object.scale.toArray() as Vector3Tuple}] : [];});
      if(transforms.length&&!this.rejectedMultiTransform)this.onTransformCommit?.(transforms);
      this.multiOrigin=null;
    }
    this.render();
  };

  private captureMultiOrigin() {
    if(!this.multiPivot)return;
    this.scene.updateMatrixWorld(true);
    const ids=selectedHierarchyRoots(this.currentDocument.objects,this.selectedIds).map(object=>object.id);
    this.multiOrigin={pivotWorld:this.multiPivot.matrixWorld.clone(),objects:ids.flatMap(id=>{const object=this.objects.get(id);return object?[{id,world:object.matrixWorld.clone()}]:[];})};
  }

  private onTransformObjectChange = () => {
    if(!this.multiPivot||!this.multiOrigin)return;
    this.scene.updateMatrixWorld(true);
    const delta=this.multiPivot.matrixWorld.clone().multiply(this.multiOrigin.pivotWorld.clone().invert());
    try{
      const transforms=applyWorldDeltaToRoots(this.currentDocument.objects,this.multiOrigin.objects.map(item=>item.id),delta);
      for(const [id,local] of transforms){const object=this.objects.get(id);if(!object)continue;object.position.fromArray(local.position);object.rotation.set(...eulerRadiansFromDocumentRotation(local.rotation));object.scale.fromArray(local.scale);}
    }catch(error){
      this.rejectedMultiTransform=true;
      const restorePivot=new THREE.Vector3(),restoreRotation=new THREE.Quaternion(),restoreScale=new THREE.Vector3();
      this.multiOrigin.pivotWorld.decompose(restorePivot,restoreRotation,restoreScale);
      this.multiPivot.position.copy(restorePivot);this.multiPivot.quaternion.copy(restoreRotation);this.multiPivot.scale.copy(restoreScale);this.multiPivot.updateMatrixWorld(true);
      const identity=new THREE.Matrix4();
      for(const origin of this.multiOrigin.objects){const object=this.objects.get(origin.id);if(!object)continue;object.parent?.updateWorldMatrix(true,false);const local=applyWorldDeltaToLocalTransform(origin.world,object.parent?.matrixWorld??new THREE.Matrix4(),identity);object.position.fromArray(local.position);object.rotation.set(...eulerRadiansFromDocumentRotation(local.rotation));object.scale.fromArray(local.scale);}
      this.onTransformRejected?.(error instanceof Error?error.message:"The selected objects cannot share this transform.");
    }
    this.scene.updateMatrixWorld(true);
    this.updateSelectionHelpers(); this.render();
  };

  private objectFor(documentObject: ThreeDObject): THREE.Object3D {
    let result: THREE.Object3D;
    if(documentObject.kind === "group") result=new THREE.Group();
    else if(documentObject.kind === "camera") { const camera=documentObject.camera?.projection === "orthographic" ? new THREE.OrthographicCamera(-1,1,1,-1,0.1,1000) : new THREE.PerspectiveCamera(documentObject.camera?.fov ?? 45,1,documentObject.camera?.near ?? 0.1,documentObject.camera?.far ?? 1000); result=camera; }
    else if(documentObject.kind === "pointLight") { const spec=documentObject.light!; result=new THREE.PointLight(spec.color,spec.intensity,spec.distance ?? 0); }
    else if(documentObject.kind === "directionalLight") { const spec=documentObject.light!; result=new THREE.DirectionalLight(spec.color,spec.intensity); }
    else if(documentObject.kind === "ambientLight") { const spec=documentObject.light!; result=new THREE.AmbientLight(spec.color,spec.intensity); }
    else {
      const geometry=buildThreeDGeometry(documentObject.geometry!);
      const spec=this.currentDocument.materials.find(item=>item.id===documentObject.materialId) ?? this.currentDocument.materials[0]!;
      const mesh=new THREE.Mesh(geometry,buildThreeDMaterial(spec,this.shading)); mesh.castShadow=true; mesh.receiveShadow=true; result=mesh; this.meshById.set(documentObject.id,mesh);
    }
    result.name=documentObject.name; result.visible=documentObject.visible; result.position.copy(vector(documentObject.position)); result.rotation.set(...eulerRadiansFromDocumentRotation(documentObject.rotation)); result.scale.copy(vector(documentObject.scale)); result.userData.lyciumId=documentObject.id;
    result.userData.lyciumKind=documentObject.kind;
    if(result instanceof THREE.Mesh){
      result.userData.lyciumGeometrySignature=JSON.stringify(documentObject.geometry);
      const materialSpec=this.currentDocument.materials.find(item=>item.id===documentObject.materialId)??this.currentDocument.materials[0]!;
      result.userData.lyciumMaterialSignature=JSON.stringify([materialSpec,this.shading]);
    }
    return result;
  }

  private syncRuntimeObject(runtime:THREE.Object3D,documentObject:ThreeDObject){
    runtime.name=documentObject.name;runtime.visible=documentObject.visible;runtime.position.fromArray(documentObject.position);runtime.rotation.set(...eulerRadiansFromDocumentRotation(documentObject.rotation));runtime.scale.fromArray(documentObject.scale);
    if(runtime instanceof THREE.Mesh&&documentObject.kind==="mesh"){
      const geometrySignature=JSON.stringify(documentObject.geometry);
      if(runtime.userData.lyciumGeometrySignature!==geometrySignature){const previous=runtime.geometry;runtime.geometry=buildThreeDGeometry(documentObject.geometry!);runtime.userData.lyciumGeometrySignature=geometrySignature;previous.dispose();}
      const materialSpec=this.currentDocument.materials.find(item=>item.id===documentObject.materialId)??this.currentDocument.materials[0]!;
      const materialSignature=JSON.stringify([materialSpec,this.shading]);
      if(runtime.userData.lyciumMaterialSignature!==materialSignature){const previous=runtime.material;runtime.material=buildThreeDMaterial(materialSpec,this.shading);runtime.userData.lyciumMaterialSignature=materialSignature;if(Array.isArray(previous))previous.forEach(item=>item.dispose());else previous.dispose();}
    }else if(runtime instanceof THREE.PointLight){const light=documentObject.light!;runtime.color.set(light.color);runtime.intensity=light.intensity;runtime.distance=light.distance??0;}
    else if(runtime instanceof THREE.DirectionalLight||runtime instanceof THREE.AmbientLight){const light=documentObject.light!;runtime.color.set(light.color);runtime.intensity=light.intensity;}
    else if(runtime instanceof THREE.Camera&&documentObject.camera){
      if(runtime instanceof THREE.PerspectiveCamera){runtime.fov=documentObject.camera.fov;runtime.near=documentObject.camera.near;runtime.far=documentObject.camera.far;runtime.zoom=documentObject.camera.zoom;runtime.updateProjectionMatrix();}
      else if(runtime instanceof THREE.OrthographicCamera){runtime.near=documentObject.camera.near;runtime.far=documentObject.camera.far;runtime.zoom=documentObject.camera.zoom;runtime.updateProjectionMatrix();}
    }
  }

  private disposeRuntimeObject(root:THREE.Object3D){
    root.traverse(object=>{const mesh=object as THREE.Mesh;if(mesh.geometry)mesh.geometry.dispose();if(Array.isArray(mesh.material))mesh.material.forEach(item=>item.dispose());else if(mesh.material)mesh.material.dispose();});
  }

  setDocument(document: ThreeDStudioDocument) {
    if(this.disposed)return;
    this.currentDocument=document;
    const cameraSignature=JSON.stringify(document.settings.activeCamera);
    if(cameraSignature!==this.cameraSignature){const active=vector(document.settings.activeCamera.position),target=vector(document.settings.activeCamera.target);this.setCameraState({position:active,target,fov:document.settings.activeCamera.fov,zoom:document.settings.activeCamera.zoom});this.cameraSignature=cameraSignature;}
    this.scene.background=color(document.settings.background); this.grid.visible=document.settings.grid; this.axes.visible=document.settings.axes;
    this.clearEditOverlays();
    const obsolete:THREE.Object3D[]=[];const nextSelectable:THREE.Object3D[]=[];const desiredIds=new Set(document.objects.map(object=>object.id));
    for(const object of document.objects){
      let runtime=this.objects.get(object.id);
      const cameraTypeMismatch=runtime instanceof THREE.Camera&&object.kind==="camera"&&((runtime instanceof THREE.OrthographicCamera)!==(object.camera?.projection==="orthographic"));
      if(runtime&&(runtime.userData.lyciumKind!==object.kind||cameraTypeMismatch)){
        if(this.transform.object===runtime)this.transform.detach();
        this.meshById.delete(object.id);this.objects.delete(object.id);obsolete.push(runtime);runtime=undefined;
      }
      if(!runtime){runtime=this.objectFor(object);this.objects.set(object.id,runtime);}
      else this.syncRuntimeObject(runtime,object);
      if(object.kind==="mesh"||object.kind==="camera"||object.kind.endsWith("Light"))nextSelectable.push(runtime);
    }
    for(const object of document.objects){const runtime=this.objects.get(object.id)!;const foundParent=object.parentId?this.objects.get(object.parentId):undefined;const parent=foundParent instanceof THREE.Group?foundParent:this.contentRoot;parent.add(runtime);}
    for(const [id,runtime] of this.objects)if(!desiredIds.has(id)){this.objects.delete(id);this.meshById.delete(id);if(this.transform.object===runtime)this.transform.detach();obsolete.push(runtime);}
    for(const runtime of obsolete){runtime.parent?.remove(runtime);this.disposeRuntimeObject(runtime);}
    this.selectable.splice(0,this.selectable.length,...nextSelectable);
    this.setSelection(this.selectedIds.filter(id=>this.objects.has(id)));
    this.render();
  }

  private clearContent(){
    while(this.contentRoot.children.length){const child=this.contentRoot.children[0]!;this.contentRoot.remove(child);child.traverse(object=>{const mesh=object as THREE.Mesh;if(mesh.geometry)mesh.geometry.dispose();if(Array.isArray(mesh.material))mesh.material.forEach(item=>item.dispose());else if(mesh.material)mesh.material.dispose();});}
  }
  private clearEditOverlays(){for(const item of [this.editPoints,this.editLines,this.editFaceOverlay])if(item){item.parent?.remove(item);item.geometry.dispose();if(Array.isArray(item.material))item.material.forEach(material=>material.dispose());else item.material.dispose();}this.editPoints=null;this.editLines=null;this.editFaceOverlay=null;}
  private clearSelectionHelpers(){for(const helper of this.selectionHelpers){this.scene.remove(helper);helper.geometry.dispose();(helper.material as THREE.Material).dispose();}this.selectionHelpers=[];if(this.multiPivot){this.transform.detach();this.scene.remove(this.multiPivot);this.multiPivot=null;this.multiOrigin=null;}}

  setSelection(ids: string[]) {
    this.selectedIds=[...new Set(ids)].filter(id=>this.objects.has(id));
    this.clearSelectionHelpers(); this.transform.detach();
    for(const id of this.selectedIds){const object=this.objects.get(id);if(object&&object instanceof THREE.Mesh){const helper=new THREE.BoxHelper(object,"#70b8ff");helper.material.depthTest=false;helper.renderOrder=999;this.scene.add(helper);this.selectionHelpers.push(helper);}}
    if(this.selectedIds.length===1){const object=this.objects.get(this.selectedIds[0]!);if(object&&this.transformMode!=="select"&&!this.editMode)this.transform.attach(object);}
    else if(this.selectedIds.length>1&&!this.editMode&&this.transformMode!=="select"){
      const box=new THREE.Box3();for(const id of this.selectedIds){const object=this.objects.get(id);if(object)box.expandByObject(object);}
      const center=box.getCenter(new THREE.Vector3());this.multiPivot=new THREE.Group();this.multiPivot.position.copy(center);this.scene.add(this.multiPivot);this.transform.attach(this.multiPivot);this.captureMultiOrigin();
    }
    this.updateSelectionHelpers(); this.render();
  }

  setTransformMode(mode: TransformMode) { this.transformMode=mode; if(mode==="select"){this.transform.detach();this.orbit.enabled=true;}else this.setSelection(this.selectedIds); }
  setEditMode(mode: EditSelectionMode | null){this.editMode=mode;this.transform.detach();this.clearEditOverlays();if(mode&&this.selectedIds.length===1)this.buildEditOverlays(this.selectedIds[0]!,mode,[]);this.render();}
  setEditSelection(mode: EditSelectionMode,indices: number[]){if(this.selectedIds.length===1){this.clearEditOverlays();this.buildEditOverlays(this.selectedIds[0]!,mode,indices);this.render();}}
  setShading(mode: ShadingMode){this.shading=mode;for(const [id,mesh] of this.meshById){const object=this.currentDocument.objects.find(item=>item.id===id);const spec=this.currentDocument.materials.find(item=>item.id===object?.materialId)??this.currentDocument.materials[0]!;const prior=mesh.material as THREE.Material;mesh.material=buildThreeDMaterial(spec,mode);mesh.userData.lyciumMaterialSignature=JSON.stringify([spec,mode]);if(Array.isArray(prior))prior.forEach(item=>item.dispose());else prior.dispose();}this.render();}
  setSnap(enabled: boolean){this.transform.setTranslationSnap(enabled?0.25:null);this.transform.setRotationSnap(enabled?THREE.MathUtils.degToRad(15):null);this.transform.setScaleSnap(enabled?0.1:null);}
  setLocalSpace(enabled: boolean){this.transform.setSpace(enabled?"local":"world");}
  getSelectedIds(){return [...this.selectedIds];}
  getObject(id: string){return this.objects.get(id);}

  setView(view:ViewDirection){
    if(view==="camera"){const saved=this.currentDocument.settings.activeCamera;this.setNavigationView(vector(saved.position),vector(saved.target),new THREE.Vector3(0,1,0),()=>this.commitCameraView());return;}
    const directions:Record<Exclude<ViewDirection,"camera">,Vector3Tuple>={front:[0,0,1],back:[0,0,-1],top:[0,1,0],bottom:[0,-1,0],left:[-1,0,0],right:[1,0,0]};
    this.setViewVector(directions[view]);
  }
  setViewVector(direction:Vector3Tuple){this.setViewDirection(vector(direction),()=>this.commitCameraView());}
  frame(ids:string[]=this.selectedIds){const entries=ids.length?ids:this.currentDocument.objects.map(object=>object.id);this.frameObjects(entries.flatMap(id=>{const object=this.objects.get(id);return object?[object]:[]}));this.commitCameraView();}
  private commitCameraView(){this.onCameraCommit?.({position:this.camera.position.toArray() as Vector3Tuple,target:this.orbit.target.toArray() as Vector3Tuple,fov:this.camera instanceof THREE.PerspectiveCamera?this.camera.fov:this.currentDocument.settings.activeCamera.fov,zoom:this.camera.zoom});}
  pick(clientX:number,clientY:number,rect:DOMRect,elementMode:EditSelectionMode|null=null):{objectId:string;elementIndex?:number}|null{
    const pointer=new THREE.Vector2((clientX-rect.left)/rect.width*2-1,-((clientY-rect.top)/rect.height)*2+1);const raycaster=new THREE.Raycaster();raycaster.setFromCamera(pointer,this.camera);
    if(elementMode&&this.selectedIds.length===1){const objectId=this.selectedIds[0]!;
      if(elementMode==="vertex"&&this.editPoints){raycaster.params.Points={threshold:Math.max(0.12,this.camera.position.distanceTo(this.orbit.target)*0.006)};const hit=raycaster.intersectObject(this.editPoints,false)[0];if(hit){const index=hit.index??0;return{objectId,elementIndex:(this.editPoints.userData.vertexIndices as number[])[index]??index};}}
      if(elementMode==="edge"&&this.editLines){raycaster.params.Line={threshold:Math.max(0.1,this.camera.position.distanceTo(this.orbit.target)*0.005)};const hit=raycaster.intersectObject(this.editLines,false)[0];if(hit){const index=hit.index??0;return{objectId,elementIndex:(this.editLines.userData.edgeIndices as number[])[Math.floor(index/2)]??Math.floor(index/2)};}}
      if(elementMode==="face"){const mesh=this.meshById.get(objectId);if(mesh){const hit=raycaster.intersectObject(mesh,false)[0];const faceIndex=hit?.faceIndex;if(typeof faceIndex==="number"){const map=mesh.geometry.userData.lyciumFaceIndexMap as number[]|undefined;return{objectId,elementIndex:map?.[faceIndex]??faceIndex};}}}
    }
    const hits=raycaster.intersectObjects(this.selectable,true);for(const hit of hits){let object:THREE.Object3D|null=hit.object;while(object&&!object.userData.lyciumId)object=object.parent;if(object?.userData.lyciumId)return{objectId:String(object.userData.lyciumId)};}return null;
  }

  private buildEditOverlays(id:string,mode:EditSelectionMode,selected:number[]){
    const mesh=this.meshById.get(id);if(!mesh)return;const spec=this.currentDocument.objects.find(object=>object.id===id)?.geometry;if(!spec||spec.kind!=="mesh")return;
    const position=mesh.geometry.getAttribute("position");const points=new THREE.BufferGeometry();const pointPositions:number[]=[];const vertexIds:number[]=[];spec.vertices.forEach((point,index)=>{pointPositions.push(...point);vertexIds.push(index);});points.setAttribute("position",new THREE.Float32BufferAttribute(pointPositions,3));this.editPoints=new THREE.Points(points,new THREE.PointsMaterial({color:"#ffcf70",size:9,sizeAttenuation:false,depthTest:false}));this.editPoints.userData.vertexIndices=vertexIds;this.editPoints.renderOrder=1001;mesh.add(this.editPoints);
    const edgeMap=new Map<string,[number,number]>();spec.faces.forEach(face=>face.forEach((a,index)=>{const b=face[(index+1)%face.length]!;edgeMap.set(a<b?`${a}:${b}`:`${b}:${a}`,[a,b]);}));const edgePositions:number[]=[];const edgeIds:number[]=[];[...edgeMap.values()].forEach(([a,b],index)=>{edgePositions.push(...spec.vertices[a]!,...spec.vertices[b]!);edgeIds.push(index);});const lines=new THREE.BufferGeometry();lines.setAttribute("position",new THREE.Float32BufferAttribute(edgePositions,3));this.editLines=new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:"#85a3bd",transparent:true,opacity:mode==="edge"?0.9:0.32,depthTest:false}));this.editLines.userData.edgeIndices=edgeIds;this.editLines.renderOrder=1000;mesh.add(this.editLines);
    if(mode==="face"&&selected.length){const facePositions:number[]=[];for(const faceIndex of selected){const face=spec.faces[faceIndex];if(!face)continue;for(let i=1;i<face.length-1;i++)for(const vertexId of [face[0]!,face[i]!,face[i+1]!])facePositions.push(...spec.vertices[vertexId]!);}const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.Float32BufferAttribute(facePositions,3));geometry.computeVertexNormals();this.editFaceOverlay=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:"#70b8ff",transparent:true,opacity:0.42,side:THREE.DoubleSide,depthTest:false}));this.editFaceOverlay.renderOrder=999;mesh.add(this.editFaceOverlay);}
    if(mode==="vertex"&&selected.length){const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.Float32BufferAttribute(selected.flatMap(index=>spec.vertices[index]??[]),3));const overlay=new THREE.Points(geometry,new THREE.PointsMaterial({color:"#ff7a73",size:13,sizeAttenuation:false,depthTest:false}));overlay.renderOrder=1002;mesh.add(overlay);this.editFaceOverlay=overlay as unknown as THREE.Mesh;}
    if(position.count===0)return;
  }

  private updateSelectionHelpers(){for(const helper of this.selectionHelpers)helper.update();}

  dispose(){
    if(this.disposed)return;this.activeOrbit=false;
    if(this.orbitStopTimer!==null)window.clearTimeout(this.orbitStopTimer);
    if(this.renderFrame)window.cancelAnimationFrame(this.renderFrame);
    this.clearEditOverlays();this.clearSelectionHelpers();this.clearContent();
    for(const helper of [this.grid,this.axes]){this.scene.remove(helper);helper.geometry.dispose();if(Array.isArray(helper.material))helper.material.forEach(material=>material.dispose());else helper.material.dispose();}
    this.objects.clear();this.meshById.clear();super.dispose();
  }
}
