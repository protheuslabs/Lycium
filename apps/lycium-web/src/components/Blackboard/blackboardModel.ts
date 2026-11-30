export type BlackboardBackground = "plain" | "dots" | "grid" | "blackboard" | "whiteboard";
export type BlackboardPoint = { x:number; y:number };
export type BlackboardStyle = { stroke:string; fill:string; strokeWidth:number; opacity:number; dash:"solid"|"dashed"; fontSize:number; fontWeight:400|600|700; fontFamily:"sans-serif"|"serif"; textAlign:"left"|"center"|"right" };
type BaseObject = { id:string; x:number; y:number; width:number; height:number; rotation:number; layer:number; locked:boolean; groupId?:string; style:BlackboardStyle };
export type StrokeObject = BaseObject & { type:"stroke"; points:BlackboardPoint[]; highlighter?:boolean };
export type LineObject = BaseObject & { type:"line"|"arrow"; points:[BlackboardPoint,BlackboardPoint]; doubleHeaded?:boolean };
export type ShapeObject = BaseObject & { type:"rectangle"|"ellipse"; rounded?:boolean };
export type TextObject = BaseObject & { type:"text"; text:string };
export type EquationObject = BaseObject & { type:"equation"; latex:string };
export type ImageObject = BaseObject & { type:"image"; assetId:string; alt:string };
export type InstrumentSnapshotObject = BaseObject & { type:"instrument"; assetId:string; toolType:"molecule"|"atom"|"reaction"|"graph"; documentVersion:number; sourceDocument:unknown; renderOptions:Record<string,unknown> };
export type BlackboardObject = StrokeObject|LineObject|ShapeObject|TextObject|EquationObject|ImageObject|InstrumentSnapshotObject;
export type BlackboardAsset = { id:string; mimeType:"image/png"|"image/jpeg"|"image/svg+xml"; dataUrl:string; width:number; height:number };
export type BlackboardDocument = { version:1; id:string; title:string; objects:BlackboardObject[]; assets:BlackboardAsset[]; settings:{ background:BlackboardBackground; snapToGrid:boolean; shapeRecognition:boolean; gridSize:number } };
export type BlackboardBounds = { x:number; y:number; width:number; height:number };

export const DEFAULT_STYLE:BlackboardStyle={stroke:"#1d4ed8",fill:"transparent",strokeWidth:3,opacity:1,dash:"solid",fontSize:24,fontWeight:600,fontFamily:"sans-serif",textAlign:"left"};
const uid=(prefix="bb")=>`${prefix}-${crypto.randomUUID()}`;
export function createBlackboardDocument(title="Untitled board"):BlackboardDocument{return{version:1,id:uid("board"),title,objects:[],assets:[],settings:{background:"dots",snapToGrid:false,shapeRecognition:true,gridSize:24}};}
export type CreateObjectSpec=Pick<BaseObject,"x"|"y">&Partial<Omit<BaseObject,"x"|"y"|"style">>&{style?:Partial<BlackboardStyle>;points?:BlackboardPoint[];highlighter?:boolean;doubleHeaded?:boolean;rounded?:boolean;text?:string;latex?:string;assetId?:string;alt?:string;toolType?:InstrumentSnapshotObject["toolType"];documentVersion?:number;sourceDocument?:unknown;renderOptions?:Record<string,unknown>};
export function createObject(type:BlackboardObject["type"],spec:CreateObjectSpec):BlackboardObject{
  const common={id:spec.id??uid(type),x:spec.x,y:spec.y,width:spec.width??160,height:spec.height??90,rotation:spec.rotation??0,layer:spec.layer??0,locked:spec.locked??false,groupId:spec.groupId,style:{...DEFAULT_STYLE,...spec.style}};
  if(type==="stroke")return{...common,type,points:spec.points??[{x:0,y:0}],highlighter:spec.highlighter};
  if(type==="line"||type==="arrow")return{...common,type,points:(spec.points?.slice(0,2) as [BlackboardPoint,BlackboardPoint]|undefined)??[{x:0,y:0},{x:160,y:0}],doubleHeaded:spec.doubleHeaded};
  if(type==="text")return{...common,type,text:spec.text??"Text"};
  if(type==="equation")return{...common,type,latex:spec.latex??"x^2+y^2=r^2"};
  if(type==="image")return{...common,type,assetId:spec.assetId??"",alt:spec.alt??"Inserted image"};
  if(type==="instrument")return{...common,type,assetId:spec.assetId??"",toolType:spec.toolType??"molecule",documentVersion:spec.documentVersion??1,sourceDocument:spec.sourceDocument??{},renderOptions:spec.renderOptions??{}};
  return{...common,type,rounded:spec.rounded};
}
export function objectBounds(object:BlackboardObject):BlackboardBounds{
  const width=Math.max(1,Math.abs(object.width)),height=Math.max(1,Math.abs(object.height));
  if(!object.rotation)return{x:object.x,y:object.y,width,height};
  const radians=object.rotation*Math.PI/180,cx=object.x+width/2,cy=object.y+height/2;
  const corners=[[object.x,object.y],[object.x+width,object.y],[object.x+width,object.y+height],[object.x,object.y+height]].map(([x,y])=>({x:cx+(x-cx)*Math.cos(radians)-(y-cy)*Math.sin(radians),y:cy+(x-cx)*Math.sin(radians)+(y-cy)*Math.cos(radians)}));
  const x=Math.min(...corners.map(point=>point.x)),y=Math.min(...corners.map(point=>point.y)),right=Math.max(...corners.map(point=>point.x)),bottom=Math.max(...corners.map(point=>point.y));
  return{x,y,width:right-x,height:bottom-y};
}
export function inscribedTextBounds(shape:ShapeObject,padding=Math.max(8,shape.style.strokeWidth+4)):{x:number;y:number;width:number;height:number;rotation:number}{
  const innerWidth=Math.max(1,shape.width-2*padding),innerHeight=Math.max(1,shape.height-2*padding),width=shape.type==="ellipse"?innerWidth/Math.SQRT2:innerWidth,height=shape.type==="ellipse"?innerHeight/Math.SQRT2:innerHeight;
  return{x:shape.x+(shape.width-width)/2,y:shape.y+(shape.height-height)/2,width,height,rotation:shape.rotation};
}
export function getBounds(document:BlackboardDocument,ids?:string[]):BlackboardBounds|null{const objects=ids?document.objects.filter(item=>ids.includes(item.id)):document.objects;if(!objects.length)return null;const bounds=objects.map(objectBounds),x=Math.min(...bounds.map(b=>b.x)),y=Math.min(...bounds.map(b=>b.y)),right=Math.max(...bounds.map(b=>b.x+b.width)),bottom=Math.max(...bounds.map(b=>b.y+b.height));return{x,y,width:right-x,height:bottom-y};}
export function addObject(document:BlackboardDocument,object:BlackboardObject){return{...document,objects:[...document.objects,{...object,layer:document.objects.reduce((max,item)=>Math.max(max,item.layer),-1)+1}]};}
export function updateObject(document:BlackboardDocument,id:string,patch:Partial<BlackboardObject>){return{...document,objects:document.objects.map(item=>item.id===id?{...item,...patch,style:patch.style?{...item.style,...patch.style}:item.style} as BlackboardObject:item)};}
export function resizeObject(object:BlackboardObject,width:number,height:number):BlackboardObject{
  const nextWidth=Math.max(1,width),nextHeight=Math.max(1,height),scaleX=nextWidth/Math.max(1,Math.abs(object.width)),scaleY=nextHeight/Math.max(1,Math.abs(object.height));
  if(object.type==="stroke"||object.type==="line"||object.type==="arrow")return{...object,width:nextWidth,height:nextHeight,points:object.points.map(point=>({x:point.x*scaleX,y:point.y*scaleY}))} as BlackboardObject;
  if(object.type==="text"||object.type==="equation")return{...object,width:nextWidth,height:nextHeight,style:{...object.style,fontSize:Math.max(8,object.style.fontSize*Math.min(scaleX,scaleY))}};
  return{...object,width:nextWidth,height:nextHeight};
}
export function deleteObjects(document:BlackboardDocument,ids:string[]){const removed=new Set(ids);return{...document,objects:document.objects.filter(item=>!removed.has(item.id))};}
export function duplicateObjects(document:BlackboardDocument,ids:string[]){const copies=document.objects.filter(item=>ids.includes(item.id)).map(item=>({...item,id:uid(item.type),x:item.x+24,y:item.y+24,groupId:undefined,layer:document.objects.length+item.layer}));return{document:{...document,objects:[...document.objects,...copies]},ids:copies.map(item=>item.id)};}
export function groupObjects(document:BlackboardDocument,ids:string[]){if(ids.length<2)return document;const groupId=uid("group");return{...document,objects:document.objects.map(item=>ids.includes(item.id)?{...item,groupId}:item)};}
export function ungroupObjects(document:BlackboardDocument,ids:string[]){const groups=new Set(document.objects.filter(item=>ids.includes(item.id)).map(item=>item.groupId).filter(Boolean));return{...document,objects:document.objects.map(item=>item.groupId&&groups.has(item.groupId)?{...item,groupId:undefined}:item)};}
export function arrange(document:BlackboardDocument,ids:string[],operation:"align-left"|"align-center"|"align-right"|"align-top"|"align-middle"|"align-bottom"|"distribute-horizontal"|"distribute-vertical"){const selected=document.objects.filter(item=>ids.includes(item.id));if(selected.length<2)return document;const bounds=getBounds(document,ids)!;let objects=document.objects;if(operation.startsWith("align-"))objects=objects.map(item=>{if(!ids.includes(item.id))return item;const next={...item};if(operation==="align-left")next.x=bounds.x;if(operation==="align-center")next.x=bounds.x+(bounds.width-item.width)/2;if(operation==="align-right")next.x=bounds.x+bounds.width-item.width;if(operation==="align-top")next.y=bounds.y;if(operation==="align-middle")next.y=bounds.y+(bounds.height-item.height)/2;if(operation==="align-bottom")next.y=bounds.y+bounds.height-item.height;return next;});else{const horizontal=operation==="distribute-horizontal",sorted=[...selected].sort((a,b)=>horizontal?a.x-b.x:a.y-b.y),start=horizontal?sorted[0].x:sorted[0].y,end=horizontal?sorted.at(-1)!.x:sorted.at(-1)!.y;const step=(end-start)/(sorted.length-1);const positions=new Map(sorted.map((item,index)=>[item.id,start+step*index]));objects=objects.map(item=>positions.has(item.id)?{...item,[horizontal?"x":"y"]:positions.get(item.id)!}:item);}return{...document,objects};}
export function detectOverlaps(document:BlackboardDocument){const pairs:Array<[string,string]>=[];for(let i=0;i<document.objects.length;i++)for(let j=i+1;j<document.objects.length;j++){const a=objectBounds(document.objects[i]),b=objectBounds(document.objects[j]);if(a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y)pairs.push([document.objects[i].id,document.objects[j].id]);}return pairs;}
export function serializeBlackboard(document:BlackboardDocument){return JSON.stringify(document,null,2)}
export function parseBlackboard(value:unknown):BlackboardDocument{
  if(!value||typeof value!=="object")throw new Error("Invalid Blackboard document.");
  const candidate=value as Partial<BlackboardDocument>;
  if(candidate.version!==1||typeof candidate.id!=="string"||typeof candidate.title!=="string"||!Array.isArray(candidate.objects)||!Array.isArray(candidate.assets)||!candidate.settings)throw new Error("Unsupported Blackboard document.");
  const ids=candidate.objects.map(item=>item?.id);
  if(ids.some(id=>typeof id!=="string")||new Set(ids).size!==ids.length)throw new Error("Blackboard object identifiers must be unique.");
  if(candidate.objects.length>5000||candidate.assets.length>250)throw new Error("Blackboard document exceeds supported limits.");
  const assetIds=new Set<string>();
  for(const asset of candidate.assets){if(!asset||typeof asset.id!=="string"||assetIds.has(asset.id)||!["image/png","image/jpeg","image/svg+xml"].includes(asset.mimeType)||typeof asset.dataUrl!=="string"||!asset.dataUrl.startsWith(`data:${asset.mimeType}`)||!Number.isFinite(asset.width)||!Number.isFinite(asset.height)||asset.width<=0||asset.height<=0||asset.width>20000||asset.height>20000||asset.dataUrl.length>12_000_000)throw new Error("Blackboard contains an invalid asset.");assetIds.add(asset.id)}
  for(const object of candidate.objects){if(!object||typeof object!=="object"||typeof object.type!=="string"||!Number.isFinite(object.x)||!Number.isFinite(object.y)||!Number.isFinite(object.width)||!Number.isFinite(object.height)||object.width<0||object.height<0)throw new Error("Blackboard contains an invalid object.");if((object.type==="image"||object.type==="instrument")&&!assetIds.has(object.assetId))throw new Error("Blackboard object references a missing asset.");if(object.type==="instrument"&&!(["molecule","atom","reaction","graph"] as string[]).includes(object.toolType))throw new Error("Blackboard contains an unsupported instrument snapshot.")}
  return structuredClone(candidate as BlackboardDocument);
}

export type BlackboardCommand={operation:"createObject";object:BlackboardObject}|{operation:"updateObject";id:string;patch:Partial<BlackboardObject>}|{operation:"deleteObject";id:string}|{operation:"duplicateObject";id:string}|{operation:"groupObjects";ids:string[]}|{operation:"ungroupObjects";ids:string[]}|{operation:"arrange";ids:string[];layout:Parameters<typeof arrange>[2]};
export function executeCommand(document:BlackboardDocument,command:BlackboardCommand):{ok:true;document:BlackboardDocument;ids:string[]}|{ok:false;document:BlackboardDocument;error:string}{try{if(command.operation==="createObject"){if(document.objects.some(item=>item.id===command.object.id))throw new Error(`Object ${command.object.id} already exists.`);return{ok:true,document:addObject(document,command.object),ids:[command.object.id]};}if(command.operation==="updateObject"){if(!document.objects.some(item=>item.id===command.id))throw new Error(`Object ${command.id} was not found.`);return{ok:true,document:updateObject(document,command.id,command.patch),ids:[command.id]};}if(command.operation==="deleteObject")return{ok:true,document:deleteObjects(document,[command.id]),ids:[]};if(command.operation==="duplicateObject"){const result=duplicateObjects(document,[command.id]);return{ok:true,...result};}if(command.operation==="groupObjects")return{ok:true,document:groupObjects(document,command.ids),ids:command.ids};if(command.operation==="ungroupObjects")return{ok:true,document:ungroupObjects(document,command.ids),ids:command.ids};return{ok:true,document:arrange(document,command.ids,command.layout),ids:command.ids};}catch(error){return{ok:false,document,error:error instanceof Error?error.message:"Command failed."};}}
export function executeBatch(document:BlackboardDocument,commands:BlackboardCommand[]){let current=document,ids:string[]=[];for(const command of commands){const result=executeCommand(current,command);if(!result.ok)return{ok:false as const,document,error:result.error};current=result.document;ids.push(...result.ids);}return{ok:true as const,document:current,ids};}
