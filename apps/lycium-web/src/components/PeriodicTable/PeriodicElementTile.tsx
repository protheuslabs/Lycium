import { forwardRef, type ButtonHTMLAttributes, type CSSProperties } from "react";
import type { ChemicalElement } from "../../chemistry-core";
import "./periodicElementTile.css";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  element: ChemicalElement;
  footer?: "name" | "weight" | "none";
  interactive?: boolean;
  tileStyle?: CSSProperties;
};

const PeriodicElementTile = forwardRef<HTMLButtonElement,Props>(function PeriodicElementTile({element,footer="name",interactive=false,className="",tileStyle,...buttonProps},ref){
  const content=<><small>{element.atomicNumber}</small><strong>{element.symbol}</strong>{footer!=="none"&&<span>{footer==="weight"?element.atomicWeight.display:element.name}</span>}</>;
  if(interactive)return <button {...buttonProps} ref={ref} className={`periodic-element-tile periodic-element-cell ${className}`.trim()} data-family={element.family} style={tileStyle}>{content}</button>;
  return <span className={`periodic-element-tile ${className}`.trim()} data-family={element.family} style={tileStyle}>{content}</span>;
});

export default PeriodicElementTile;
