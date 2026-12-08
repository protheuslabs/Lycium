"use client";

type PlotSeries = { label: string; values: number[]; color?: string };

export function UtilityScatterPlot({ title, xLabel, yLabel, points, slope, intercept }: { title: string; xLabel: string; yLabel: string; points: Array<[number, number]>; slope: number; intercept: number }) {
  if (!points.length) return null;
  const xs=points.map(([x])=>x), ys=points.map(([,y])=>y), xmin=Math.min(...xs), xmax=Math.max(...xs), ymin=Math.min(...ys,slope*xmin+intercept,slope*xmax+intercept), ymax=Math.max(...ys,slope*xmin+intercept,slope*xmax+intercept), xspan=xmax-xmin||1, yspan=ymax-ymin||1;
  const px=(x:number)=>40+(x-xmin)/xspan*520, py=(y:number)=>180-(y-ymin)/yspan*145;
  return <figure className="utility-line-chart"><figcaption>{title}</figcaption><svg viewBox="0 0 600 220" role="img" aria-label={`${title}. ${points.length} data points, x from ${xmin} to ${xmax}, y from ${ymin} to ${ymax}; fitted line y = ${Number(slope.toPrecision(4))}x + ${Number(intercept.toPrecision(4))}.`}><path className="utility-chart-gridline" d="M40 35H560M40 108H560M40 180H560"/><path className="utility-chart-axis" d="M40 35V180H560"/><path d={`M${px(xmin)} ${py(slope*xmin+intercept)}L${px(xmax)} ${py(slope*xmax+intercept)}`} className="utility-scatter-fit"/>{points.map(([x,y],i)=><circle key={i} cx={px(x)} cy={py(y)} r="4" className="utility-chart-point"/>)}<text x="300" y="207" textAnchor="middle">{xLabel}</text><text x="10" y="22">{yLabel}</text></svg><div className="utility-chart-legend"><span><i className="utility-scatter-dot"/> Observed values</span><span><i className="utility-scatter-line"/> Least-squares fit</span></div></figure>;
}

/** Small responsive SVG plot for calculator output; values remain available in its caption. */
export function UtilityLineChart({ title, xLabel, yLabel, series, marker, point }: { title: string; xLabel: string; yLabel: string; series: PlotSeries[]; marker?: { fraction: number; label: string }; point?: { xFraction: number; yFraction: number; label: string } }) {
  const points = series.flatMap(item => item.values).filter(Number.isFinite);
  if (!points.length || series.some(item => item.values.length < 2)) return null;
  const min = Math.min(0, ...points), max = Math.max(...points), span = max - min || 1;
  const pathFor = (values: number[]) => values.map((value, index) => `${index ? "L" : "M"}${(32 + index / (values.length - 1) * 536).toFixed(1)},${(176 - (value - min) / span * 148).toFixed(1)}`).join(" ");
  return <figure className="utility-line-chart">
    <figcaption>{title}</figcaption>
    <svg viewBox="0 0 600 220" role="img" aria-label={`${title}. Horizontal axis: ${xLabel}. Vertical axis: ${yLabel}. ${series.map(item => `${item.label}: ${item.values.map(value => Number(value.toPrecision(4))).join(", ")}`).join(". ")}`}>
      <path className="utility-chart-gridline" d="M32 28H568M32 102H568M32 176H568"/>
      <path className="utility-chart-axis" d="M32 28V176H568"/>
      {marker && <g><path className="utility-chart-marker" d={`M${(32 + Math.max(0,Math.min(1,marker.fraction))*536).toFixed(1)} 28V176`}/><text className="utility-chart-marker-label" x={(32 + Math.max(0,Math.min(1,marker.fraction))*536).toFixed(1)} y="18" textAnchor="middle">{marker.label}</text></g>}
      {point && <g><circle className="utility-chart-point" cx={(32 + Math.max(0,Math.min(1,point.xFraction))*536).toFixed(1)} cy={(176-Math.max(0,Math.min(1,point.yFraction))*148).toFixed(1)} r="6"/><text className="utility-chart-marker-label" x={(32 + Math.max(0,Math.min(1,point.xFraction))*536).toFixed(1)} y="18" textAnchor="middle">{point.label}</text></g>}
      {series.map((item, index) => <path key={item.label} d={pathFor(item.values)} fill="none" stroke={item.color ?? `var(--lycium-color-chart-${index + 1}, var(--lycium-color-accent))`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>)}
      <text x="300" y="207" textAnchor="middle">{xLabel}</text><text x="10" y="22">{yLabel}</text>
    </svg>
    <div className="utility-chart-legend">{series.map((item, index) => <span key={item.label}><i style={{ background: item.color ?? `var(--lycium-color-chart-${index + 1}, var(--lycium-color-accent))` }}/>{item.label}</span>)}</div>
  </figure>;
}
