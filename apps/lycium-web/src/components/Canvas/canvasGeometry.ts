export type CanvasPoint={x:number;y:number};
export type CanvasRect={x:number;y:number;width:number;height:number};

export function rectFromPoints(start:CanvasPoint,end:CanvasPoint):CanvasRect{return{x:Math.min(start.x,end.x),y:Math.min(start.y,end.y),width:Math.abs(end.x-start.x),height:Math.abs(end.y-start.y)};}
export function rectContains(outer:CanvasRect,inner:CanvasRect){return inner.x>=outer.x&&inner.y>=outer.y&&inner.x+inner.width<=outer.x+outer.width&&inner.y+inner.height<=outer.y+outer.height;}
export function rectIntersects(a:CanvasRect,b:CanvasRect){return a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;}
export function constrainPoint(start:CanvasPoint,end:CanvasPoint,step=Math.PI/4){const dx=end.x-start.x,dy=end.y-start.y,angle=Math.round(Math.atan2(dy,dx)/step)*step,distance=Math.hypot(dx,dy);return{x:start.x+Math.cos(angle)*distance,y:start.y+Math.sin(angle)*distance};}
export function snapValue(value:number,spacing:number,enabled=true){return enabled?Math.round(value/spacing)*spacing:value;}

export function smoothStroke(points:CanvasPoint[]){if(points.length<3)return points;const smoothed=[points[0]];for(let index=1;index<points.length-1;index++)smoothed.push({x:(points[index-1].x+2*points[index].x+points[index+1].x)/4,y:(points[index-1].y+2*points[index].y+points[index+1].y)/4});smoothed.push(points.at(-1)!);return smoothed;}
export function strokePath(points:CanvasPoint[]){const values=smoothStroke(points);if(!values.length)return"";if(values.length===1)return`M ${values[0].x} ${values[0].y}`;let path=`M ${values[0].x} ${values[0].y}`;for(let index=1;index<values.length-1;index++){const next=values[index+1],mid={x:(values[index].x+next.x)/2,y:(values[index].y+next.y)/2};path+=` Q ${values[index].x} ${values[index].y} ${mid.x} ${mid.y}`;}const last=values.at(-1)!;return`${path} L ${last.x} ${last.y}`;}
