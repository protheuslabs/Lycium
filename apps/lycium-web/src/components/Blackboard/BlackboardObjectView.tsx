import type { BlackboardAsset, BlackboardObject } from "./blackboardModel";
import { strokePath } from "../Canvas/canvasGeometry";
import MathField from "../Math/MathField";

type Props={object:BlackboardObject;asset?:BlackboardAsset;reveal?:boolean};

export default function BlackboardObjectView({object,asset,reveal=false}:Props){
  const style=object.style,common={stroke:style.stroke,strokeWidth:style.strokeWidth,opacity:style.opacity,strokeDasharray:style.dash==="dashed"?"10 7":undefined,fill:style.fill} as const;
  if(object.type==="stroke")return <path d={strokePath(object.points)} fill="none" stroke={style.stroke} strokeWidth={style.strokeWidth} opacity={style.opacity} strokeLinecap="round" strokeLinejoin="round" pathLength={reveal?1:undefined}/>;
  if(object.type==="line"||object.type==="arrow")return <line x1={object.points[0].x} y1={object.points[0].y} x2={object.points[1].x} y2={object.points[1].y} {...common} fill="none" markerEnd={object.type==="arrow"?"url(#bb-arrow)":undefined} markerStart={object.doubleHeaded?"url(#bb-arrow-start)":undefined}/>;
  if(object.type==="rectangle")return <rect width={object.width} height={object.height} rx={object.rounded?16:0} {...common}/>;
  if(object.type==="ellipse")return <ellipse cx={object.width/2} cy={object.height/2} rx={object.width/2} ry={object.height/2} {...common}/>;
  if(object.type==="text")return <g><rect width={object.width} height={object.height} fill="transparent" pointerEvents="all"/><foreignObject width={object.width} height={object.height} opacity={style.opacity}><div className="blackboard-text-render" style={{color:style.stroke,fontFamily:style.fontFamily==="serif"?"Georgia, 'Times New Roman', serif":"Manrope, Arial, sans-serif",fontSize:style.fontSize,fontWeight:style.fontWeight,fontSynthesis:"none",textAlign:"left"}}>{object.text}</div></foreignObject></g>;
  if(object.type==="equation"){
    return <foreignObject width={object.width} height={object.height} opacity={style.opacity}>
      <div className="blackboard-equation-render" style={{color:style.stroke,fontSize:style.fontSize,fontFamily:style.fontFamily==="serif"?"Georgia, 'Times New Roman', serif":"Manrope, Arial, sans-serif"}}><MathField value={object.latex} label="Equation" onChange={()=>{}} variant="blackboard-equation" readOnly/></div>
    </foreignObject>;
  }
  return asset?<image href={asset.dataUrl} width={object.width} height={object.height} preserveAspectRatio="xMidYMid meet"/>:<rect width={object.width} height={object.height} fill="#e2e8f0"/>;
}
