import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";

export type ViewportProjection = "perspective" | "orthographic";
export type ViewportCameraState = { position: THREE.Vector3; target: THREE.Vector3; fov: number; zoom: number };

export class ThreeDViewportFramework {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly orbit: OrbitControls;
  readonly transform: TransformControls;
  protected camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  protected readonly canvas: HTMLCanvasElement;
  protected disposed = false;
  private navigationFrame = 0;

  constructor(canvas:HTMLCanvasElement,options:{projection:ViewportProjection;background:string;camera:ViewportCameraState}){
    this.canvas=canvas;
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
    this.scene.background=new THREE.Color(options.background);
    this.camera=this.createCamera(options.projection,options.camera);
    this.orbit=this.createOrbitControls(this.camera,options.camera.target);
    this.transform=new TransformControls(this.camera,canvas);this.transform.setSize(0.9);this.transform.setSpace("world");this.scene.add(this.transform.getHelper());
    this.resize();
  }

  private createCamera(projection:ViewportProjection,state:ViewportCameraState){
    const aspect=Math.max(this.canvas.clientWidth,1)/Math.max(this.canvas.clientHeight,1);
    const camera=projection==="perspective"?new THREE.PerspectiveCamera(state.fov,aspect,0.05,10000):new THREE.OrthographicCamera(-5*aspect,5*aspect,5,-5,0.05,10000);
    camera.position.copy(state.position);camera.zoom=state.zoom;camera.lookAt(state.target);camera.updateProjectionMatrix();return camera;
  }

  private createOrbitControls(camera:THREE.PerspectiveCamera|THREE.OrthographicCamera,target:THREE.Vector3){
    const controls=new OrbitControls(camera,this.canvas);controls.target.copy(target);controls.enableDamping=true;controls.dampingFactor=0.075;controls.screenSpacePanning=true;controls.rotateSpeed=0.8;controls.zoomSpeed=0.9;controls.panSpeed=0.8;controls.addEventListener("change",this.render);return controls;
  }

  setNavigationView(position:THREE.Vector3,target:THREE.Vector3,up=new THREE.Vector3(0,1,0),onComplete?:()=>void){
    if(this.navigationFrame)window.cancelAnimationFrame(this.navigationFrame);
    const startPosition=this.camera.position.clone(),startTarget=this.orbit.target.clone(),startUp=this.camera.up.clone(),started=performance.now(),duration=220;
    const tick=(now:number)=>{const progress=Math.min(1,(now-started)/duration),eased=1-Math.pow(1-progress,3);this.camera.position.lerpVectors(startPosition,position,eased);this.camera.up.lerpVectors(startUp,up,eased).normalize();this.orbit.target.lerpVectors(startTarget,target,eased);this.camera.lookAt(this.orbit.target);this.orbit.update();this.render();if(progress<1)this.navigationFrame=window.requestAnimationFrame(tick);else{this.navigationFrame=0;this.camera.position.copy(position);this.orbit.target.copy(target);this.camera.up.copy(up);this.camera.lookAt(target);this.orbit.update();this.render();onComplete?.();}};
    this.navigationFrame=window.requestAnimationFrame(tick);
  }

  setViewDirection(direction:THREE.Vector3,onComplete?:()=>void){
    const target=this.orbit.target.clone(),distance=Math.max(3,this.camera.position.distanceTo(target)),unit=direction.clone().normalize();
    const up=Math.abs(unit.y)>0.99?new THREE.Vector3(0,0,unit.y>0?-1:1):new THREE.Vector3(0,1,0);
    this.setNavigationView(target.clone().addScaledVector(unit,distance),target,up,onComplete);
  }

  setCameraState(state:ViewportCameraState){this.camera.position.copy(state.position);this.orbit.target.copy(state.target);this.camera.zoom=state.zoom;if(this.camera instanceof THREE.PerspectiveCamera)this.camera.fov=state.fov;this.camera.lookAt(state.target);this.camera.updateProjectionMatrix();this.orbit.update();this.render();}

  frameObjects(objects:THREE.Object3D[]){
    const bounds=new THREE.Box3();for(const object of objects)if(object.visible)bounds.expandByObject(object);if(bounds.isEmpty())return;
    const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()),radius=Math.max(size.length()/2,0.75),direction=this.camera.position.clone().sub(this.orbit.target).normalize();
    this.orbit.target.copy(center);
    if(this.camera instanceof THREE.PerspectiveCamera){const distance=radius/Math.sin(THREE.MathUtils.degToRad(this.camera.fov/2))*1.18;this.camera.position.copy(center).addScaledVector(direction,distance);}
    else{this.camera.zoom=Math.min(100,5/radius);this.camera.position.copy(center).addScaledVector(direction,Math.max(radius*3,5));this.resize();}
    this.camera.lookAt(center);this.orbit.update();this.render();
  }

  pickObject(clientX:number,clientY:number,rect:DOMRect,selectable:THREE.Object3D[]):THREE.Intersection<THREE.Object3D>|null{
    const pointer=new THREE.Vector2((clientX-rect.left)/rect.width*2-1,-((clientY-rect.top)/rect.height)*2+1),raycaster=new THREE.Raycaster();raycaster.setFromCamera(pointer,this.camera);return raycaster.intersectObjects(selectable,true)[0]??null;
  }

  resize=()=>{
    if(this.disposed)return;const width=Math.max(1,this.canvas.clientWidth),height=Math.max(1,this.canvas.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));this.renderer.setSize(width,height,false);
    if(this.camera instanceof THREE.PerspectiveCamera)this.camera.aspect=width/height;
    else{this.camera.left=-5*width/height;this.camera.right=5*width/height;this.camera.top=5;this.camera.bottom=-5;}
    this.camera.updateProjectionMatrix();this.render();
  };

  render=()=>{if(!this.disposed)this.renderer.render(this.scene,this.camera);};
  getCanvas(){return this.canvas;}
  getCamera(){return this.camera;}

  dispose(){
    if(this.disposed)return;this.disposed=true;if(this.navigationFrame)window.cancelAnimationFrame(this.navigationFrame);
    this.orbit.dispose();this.transform.dispose();this.renderer.dispose();this.renderer.forceContextLoss();
  }
}
