import { describe, expect, it } from "vitest";
import { canvasWheelAction, clientPointToCanvas, fitViewport, screenToWorld, worldToScreen, zoomAtPoint, zoomViewportFromWheel } from "./sandboxViewport";
import { commitHistory, createHistory, redoHistory, undoHistory } from "./documentHistory";
import { workspaceKeyHandler } from "./useWorkspaceKeyboard";

describe("sandbox viewport", () => {
  it("round-trips world and screen coordinates", () => {
    const viewport = { zoom: 1.75, panX: 31, panY: -18 }, size = { width: 800, height: 520 }, point = { x: -42, y: 96 };
    expect(screenToWorld(worldToScreen(point, viewport, size), viewport, size)).toEqual(point);
  });
  it("keeps a pointer anchor fixed while zooming", () => {
    const viewport = { zoom: 1, panX: 20, panY: 10 }, size = { width: 600, height: 400 }, anchor = { x: 180, y: 140 };
    const world = screenToWorld(anchor, viewport, size), next = zoomAtPoint(viewport, 2, anchor, size);
    expect(worldToScreen(world, next, size)).toEqual(anchor);
  });
  it("fits bounded content with padding", () => {
    const viewport = fitViewport({ minX: -100, minY: -50, maxX: 100, maxY: 50 }, { width: 600, height: 400 }, 50);
    expect(viewport.zoom).toBeCloseTo(2.5);
    expect(viewport.panX).toBeCloseTo(0);
  });
  it("maps pointer coordinates through letterboxed canvas space",()=>{
    expect(clientPointToCanvas({x:400,y:300},{left:0,top:0,width:800,height:600},{width:800,height:520})).toEqual({x:400,y:260});
  });
  it("keeps the cursor world point fixed during smooth wheel zoom",()=>{
    const viewport={zoom:1,panX:0,panY:0},size={width:800,height:520},bounds={left:10,top:20,width:800,height:600};
    const client={x:310,y:240},anchor=clientPointToCanvas(client,bounds,size),world=screenToWorld(anchor,viewport,size);
    const next=zoomViewportFromWheel(viewport,-80,client,bounds,size);
    expect(worldToScreen(world,next,size).x).toBeCloseTo(anchor.x);
    expect(worldToScreen(world,next,size).y).toBeCloseTo(anchor.y);
  });
  it("leaves normal scrolling and browser zoom alone while reserving Alt for canvas gestures",()=>{
    expect(canvasWheelAction({altKey:false,shiftKey:false,ctrlKey:false,metaKey:false})).toBe("none");
    expect(canvasWheelAction({altKey:false,shiftKey:false,ctrlKey:true,metaKey:false})).toBe("none");
    expect(canvasWheelAction({altKey:true,shiftKey:false,ctrlKey:false,metaKey:false})).toBe("zoom");
    expect(canvasWheelAction({altKey:true,shiftKey:true,ctrlKey:false,metaKey:false})).toBe("pan-horizontal");
  });
});

describe("sandbox document history and keyboard scope", () => {
  it("commits one atomic gesture and supports undo and redo", () => {
    const initial = createHistory({ x:0 });
    const committed = commitHistory(initial,{x:50});
    expect(committed.past).toHaveLength(1);
    expect(undoHistory(committed).present).toEqual({x:0});
    expect(redoHistory(undoHistory(committed)).present).toEqual({x:50});
  });
  it("routes commands only when the focused target is not editable", () => {
    let undo=0,cancel=0;
    const handler=workspaceKeyHandler({undo:()=>undo++,cancel:()=>cancel++});
    const event=(key:string,target:string,ctrlKey=false)=>({key,ctrlKey,metaKey:false,shiftKey:false,target:{matches:(selector:string)=>selector.includes(target)},preventDefault:()=>{}}) as never;
    handler(event("z","button",true));
    handler(event("z","input",true));
    handler(event("Escape","button"));
    expect({undo,cancel}).toEqual({undo:1,cancel:1});
  });
});
