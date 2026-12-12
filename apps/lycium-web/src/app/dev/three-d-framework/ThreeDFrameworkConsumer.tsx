"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ThreeDViewportFramework } from "../../../components/Utilities/threeDViewportFramework";

export function ThreeDFrameworkConsumer(){
  const canvasRef=useRef<HTMLCanvasElement>(null);const viewportRef=useRef<ThreeDViewportFramework|null>(null);const [selected,setSelected]=useState("");
  useEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const viewport=new ThreeDViewportFramework(canvas,{projection:"perspective",background:"#172433",camera:{position:new THREE.Vector3(5,4,7),target:new THREE.Vector3(0,0.8,0),fov:45,zoom:1}});
    viewportRef.current=viewport;
    const ambient=new THREE.HemisphereLight("#e5f1ff","#39495a",2);viewport.scene.add(ambient);
    const key=new THREE.DirectionalLight("#ffffff",2.4);key.position.set(-4,7,5);viewport.scene.add(key);
    const root=new THREE.Group();root.name="Scientific arrangement";viewport.scene.add(root);
    const center=new THREE.Mesh(new THREE.SphereGeometry(0.78,32,20),new THREE.MeshStandardMaterial({color:"#418bd1",roughness:0.4}));center.position.y=0.8;center.name="Central body";root.add(center);
    for(let index=0;index<4;index++){const angle=index*Math.PI/2;const marker=new THREE.Mesh(new THREE.SphereGeometry(0.22,20,14),new THREE.MeshStandardMaterial({color:"#e8b56b",roughness:0.55}));marker.position.set(Math.cos(angle)*2,0.8+Math.sin(index*1.3)*0.45,Math.sin(angle)*2);marker.name=`Marker ${index+1}`;root.add(marker);}
    const axes=new THREE.AxesHelper(2.5);viewport.scene.add(axes);viewport.frameObjects([root]);
    const observer=new ResizeObserver(()=>viewport.resize());observer.observe(canvas.parentElement!);
    const pick=(event:PointerEvent)=>{const rect=canvas.getBoundingClientRect();const hit=viewport.pickObject(event.clientX,event.clientY,rect,[root]);let object=hit?.object??null;while(object&&object!==root&&!object.name)object=object.parent;setSelected(object?.name??"");};
    canvas.addEventListener("pointerup",pick);
    return()=>{canvas.removeEventListener("pointerup",pick);observer.disconnect();viewport.scene.traverse(object=>{const mesh=object as THREE.Mesh;if(mesh.geometry)mesh.geometry.dispose();if(Array.isArray(mesh.material))mesh.material.forEach(material=>material.dispose());else if(mesh.material)mesh.material.dispose();});viewport.dispose();viewportRef.current=null;};
  },[]);
  return <main style={{height:"100dvh",display:"grid",gridTemplateRows:"auto 1fr",background:"var(--lycium-color-page,#f5f7fa)",color:"var(--lycium-color-text,#172b40)"}}>
    <header style={{display:"flex",alignItems:"center",gap:12,padding:"12px 18px",borderBottom:"1px solid var(--lycium-color-border,#ccd5df)"}}><strong>Shared 3D viewport fixture</strong><span>Independent scientific visualization consumer</span><button type="button" onClick={()=>viewportRef.current?.setViewDirection(new THREE.Vector3(0,1,0))}>Top view</button><button type="button" onClick={()=>viewportRef.current?.setViewDirection(new THREE.Vector3(1,1,1))}>Isometric view</button><button type="button" onClick={()=>viewportRef.current?.frameObjects(viewportRef.current.scene.children)}>Frame scene</button><span aria-live="polite">{selected?`Selected: ${selected}`:"Click a marker or central body"}</span></header>
    <section style={{position:"relative",minHeight:0}}><canvas ref={canvasRef} aria-label="Independent scientific visualization viewport" style={{display:"block",width:"100%",height:"100%"}}/></section>
  </main>;
}
