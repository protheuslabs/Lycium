"use client";

import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, BringToFront, Copy, Group, Lock, SendToBack, Trash2, Ungroup, WandSparkles } from "lucide-react";
import type { SlideLayout, SlideshowDocument, SlideshowObject, SlideshowSlide } from "./slideshowModel";

export type SlideshowArrangeOp =
  | "align-left"
  | "align-center"
  | "align-right"
  | "align-top"
  | "align-middle"
  | "align-bottom"
  | "distribute-horizontal"
  | "distribute-vertical";

export default function SlideshowInspector({
  tab,
  setTab,
  doc,
  active,
  selected,
  object,
  canDeleteSlide,
  commandText,
  setCommandText,
  message,
  onCommitSlide,
  onUpdateSelectedStyle,
  onApplyLayout,
  onApplyTheme,
  onAddBullets,
  onEditInstrument,
  onRefreshInstrument,
  onUnlockObject,
  onDuplicateSelected,
  onDeleteSelected,
  onGroupSelection,
  onUngroupSelection,
  onArrange,
  onChangeLayer,
  onDeleteSlide,
  onUpdateCourseAssociation,
  onRunAgent,
  onValidateActiveSlide,
}: {
  tab: "properties" | "course" | "agent";
  setTab: (tab: "properties" | "course" | "agent") => void;
  doc: SlideshowDocument;
  active: SlideshowSlide | undefined;
  selected: string[];
  object: SlideshowObject | undefined;
  canDeleteSlide: boolean;
  commandText: string;
  setCommandText: (value: string) => void;
  message: string;
  onCommitSlide: (next: SlideshowSlide, unlockIds?: string[]) => void;
  onUpdateSelectedStyle: (patch: Partial<SlideshowObject["style"]>) => void;
  onApplyLayout: (layout: SlideLayout) => void;
  onApplyTheme: (theme: SlideshowDocument["theme"]) => void;
  onAddBullets: () => void;
  onEditInstrument: (item: SlideshowObject) => void;
  onRefreshInstrument: (item: SlideshowObject) => void;
  onUnlockObject: (item: SlideshowObject) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onGroupSelection: () => void;
  onUngroupSelection: () => void;
  onArrange: (layout: SlideshowArrangeOp) => void;
  onChangeLayer: (direction: -1 | 1) => void;
  onDeleteSlide: () => void;
  onUpdateCourseAssociation: (patch: Partial<SlideshowDocument["courseAssociation"]>) => void;
  onRunAgent: () => void;
  onValidateActiveSlide: () => void;
}) {
  const multiSelected = selected.length > 1;
  const anyGrouped = Boolean(active && selected.some(id => active.objects.find(item => item.id === id)?.groupId));

  return (
    <aside className="slideshow-inspector" aria-label="Contextual inspector">
      <div className="slideshow-tabs">
        {(["properties", "course", "agent"] as const).map(value => (
          <button key={value} className={tab === value ? "active" : ""} onClick={() => setTab(value)}>
            {value === "agent" ? "Agent" : value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>
      {tab === "properties" && (
        <div className="slideshow-inspector-body">
          <h3>{multiSelected ? `${selected.length} objects selected` : object ? "Selected object" : "Slide"}</h3>
          {multiSelected ? (
            <>
              <div className="slideshow-inspector-group">
                <span className="slideshow-group-label">Align</span>
                <div className="slideshow-align-grid">
                  <button type="button" title="Align left" aria-label="Align left" onClick={() => onArrange("align-left")}><AlignStartVertical size={15}/></button>
                  <button type="button" title="Align center" aria-label="Align center" onClick={() => onArrange("align-center")}><AlignCenterVertical size={15}/></button>
                  <button type="button" title="Align right" aria-label="Align right" onClick={() => onArrange("align-right")}><AlignEndVertical size={15}/></button>
                  <button type="button" title="Align top" aria-label="Align top" onClick={() => onArrange("align-top")}><AlignStartHorizontal size={15}/></button>
                  <button type="button" title="Align middle" aria-label="Align middle" onClick={() => onArrange("align-middle")}><AlignCenterHorizontal size={15}/></button>
                  <button type="button" title="Align bottom" aria-label="Align bottom" onClick={() => onArrange("align-bottom")}><AlignEndHorizontal size={15}/></button>
                </div>
                <div className="slideshow-action-pair">
                  <button type="button" onClick={() => onArrange("distribute-horizontal")}>Distribute H</button>
                  <button type="button" onClick={() => onArrange("distribute-vertical")}>Distribute V</button>
                </div>
              </div>
              <div className="slideshow-inspector-group">
                <span className="slideshow-group-label">Selection actions</span>
                <div className="slideshow-action-pair">
                  <button type="button" onClick={onGroupSelection}><Group size={14}/> Group</button>
                  {anyGrouped && <button type="button" onClick={onUngroupSelection}><Ungroup size={14}/> Ungroup</button>}
                </div>
                <div className="slideshow-action-pair">
                  <button type="button" onClick={onDuplicateSelected}><Copy size={14}/> Duplicate</button>
                  <button type="button" className="slideshow-danger" onClick={onDeleteSelected}><Trash2 size={14}/> Delete</button>
                </div>
              </div>
            </>
          ) : object ? (
            object.locked ? (
              <div className="slideshow-locked-notice">
                <p>This object is locked. Unlock it to edit or remove it.</p>
                <button type="button" onClick={() => onUnlockObject(object)}>Unlock object</button>
              </div>
            ) : (
              <>
                <span className="slideshow-group-label">Transform &amp; geometry</span>
                <label>Position X<input type="number" value={Math.round(object.x)} onChange={event => active && onCommitSlide({ ...active, objects: active.objects.map(item => item.id === object.id ? { ...item, x: Number(event.target.value) } : item) })}/></label>
                <label>Position Y<input type="number" value={Math.round(object.y)} onChange={event => active && onCommitSlide({ ...active, objects: active.objects.map(item => item.id === object.id ? { ...item, y: Number(event.target.value) } : item) })}/></label>
                <label>Width<input type="number" min="1" value={Math.round(object.width)} onChange={event => active && onCommitSlide({ ...active, objects: active.objects.map(item => item.id === object.id ? { ...item, width: Math.max(1, Number(event.target.value) || 1) } as SlideshowObject : item) })}/></label>
                <label>Height<input type="number" min="1" value={Math.round(object.height)} onChange={event => active && onCommitSlide({ ...active, objects: active.objects.map(item => item.id === object.id ? { ...item, height: Math.max(1, Number(event.target.value) || 1) } as SlideshowObject : item) })}/></label>
                <label>Rotation<input type="number" value={Math.round(object.rotation)} onChange={event => active && onCommitSlide({ ...active, objects: active.objects.map(item => item.id === object.id ? { ...item, rotation: Number(event.target.value) || 0 } as SlideshowObject : item) })}/></label>
                {object.type === "text" && (
                  <>
                    <span className="slideshow-group-label">Typography</span>
                    <label>Text<textarea value={object.text} onChange={event => active && onCommitSlide({ ...active, objects: active.objects.map(item => item.id === object.id && item.type === "text" ? { ...item, text: event.target.value } : item) })}/></label>
                    <label>Font size<input type="number" min="8" max="160" value={object.style.fontSize} onChange={event => onUpdateSelectedStyle({ fontSize: Math.max(8, Math.min(160, Number(event.target.value) || 8)) })}/></label>
                    <label>Typeface<select value={object.style.fontFamily} onChange={event => onUpdateSelectedStyle({ fontFamily: event.target.value as "sans-serif" | "serif" })}><option value="sans-serif">Sans serif</option><option value="serif">Serif</option></select></label>
                    <label>Weight<select value={object.style.fontWeight} onChange={event => onUpdateSelectedStyle({ fontWeight: Number(event.target.value) as 400 | 600 | 700 })}><option value="400">Regular</option><option value="600">Semibold</option><option value="700">Bold</option></select></label>
                    <label>Alignment<select value={object.style.textAlign} onChange={event => onUpdateSelectedStyle({ textAlign: event.target.value as "left" | "center" | "right" })}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
                    <label>Text color<input type="color" value={object.style.stroke} onChange={event => onUpdateSelectedStyle({ stroke: event.target.value })}/></label>
                    <button type="button" onClick={onAddBullets}>Add bullets</button>
                  </>
                )}
                {object.type === "equation" && (
                  <>
                    <span className="slideshow-group-label">Equation style</span>
                    <label>Font size<input type="number" min="8" max="160" value={object.style.fontSize} onChange={event => onUpdateSelectedStyle({ fontSize: Math.max(8, Math.min(160, Number(event.target.value) || 8)) })}/></label>
                    <label>Typeface<select value={object.style.fontFamily} onChange={event => onUpdateSelectedStyle({ fontFamily: event.target.value as "sans-serif" | "serif" })}><option value="sans-serif">Sans serif</option><option value="serif">Serif</option></select></label>
                    <label>Text color<input type="color" value={object.style.stroke} onChange={event => onUpdateSelectedStyle({ stroke: event.target.value })}/></label>
                  </>
                )}
                {(object.type === "rectangle" || object.type === "ellipse") && (
                  <label>Fill color<input type="color" value={object.style.fill.startsWith("#") ? object.style.fill : "#ffffff"} onChange={event => onUpdateSelectedStyle({ fill: event.target.value })}/></label>
                )}
                {object.type === "instrument" && (
                  <>
                    <p>Scientific source: {object.toolType}</p>
                    <button type="button" onClick={() => onEditInstrument(object)}>Edit in {object.toolType}</button>
                    <button type="button" onClick={() => onRefreshInstrument(object)}>Refresh from source</button>
                  </>
                )}
                <span className="slideshow-group-label">Arrange</span>
                <div className="slideshow-action-pair">
                  <button type="button" onClick={() => onChangeLayer(1)}><BringToFront size={14}/> Forward</button>
                  <button type="button" onClick={() => onChangeLayer(-1)}><SendToBack size={14}/> Backward</button>
                </div>
                <div className="slideshow-action-pair">
                  <button type="button" onClick={onDuplicateSelected}><Copy size={14}/> Duplicate</button>
                  <button type="button" onClick={() => active && onCommitSlide({ ...active, objects: active.objects.map(item => item.id === object.id ? { ...item, locked: true } as SlideshowObject : item) })}><Lock size={14}/> Lock</button>
                </div>
                <button type="button" className="slideshow-danger" onClick={() => active && onDeleteSelected()}><Trash2 size={15}/> Delete object</button>
              </>
            )
          ) : (
            <>
              <span className="slideshow-group-label">Layout &amp; transition</span>
              <label>Slide title<input value={active?.title ?? ""} onChange={event => active && onCommitSlide({ ...active, title: event.target.value })}/></label>
              <label>Layout<select value={active?.layout ?? "blank"} onChange={event => onApplyLayout(event.target.value as SlideLayout)}>{["title", "title-content", "two-column", "blank"].map(layout => <option key={layout} value={layout}>{layout.replaceAll("-", " ")}</option>)}</select></label>
              <label>Transition<select aria-label="Slide transition" value={active?.transition ?? "instant"} onChange={event => active && onCommitSlide({ ...active, transition: event.target.value as "instant" | "fade" })}><option value="instant">Instant</option><option value="fade">Fade</option></select></label>
              <span className="slideshow-group-label">Theme &amp; background</span>
              <label>Background<input type="color" value={active?.background ?? "#ffffff"} onChange={event => active && onCommitSlide({ ...active, background: event.target.value })}/></label>
              <label>Theme<select value={doc.theme} onChange={event => onApplyTheme(event.target.value as SlideshowDocument["theme"])}><option value="scientific-blue">Scientific blue</option><option value="midnight">Midnight</option><option value="paper">Paper</option></select></label>
              <button type="button" className="slideshow-danger" onClick={onDeleteSlide} disabled={!canDeleteSlide}><Trash2 size={15}/> Delete slide</button>
            </>
          )}
        </div>
      )}
      {tab === "course" && (
        <div className="slideshow-inspector-body">
          <h3>Course link</h3>
          <label>Course ID<input value={doc.courseAssociation.courseId} onChange={event => onUpdateCourseAssociation({ courseId: event.target.value })}/></label>
          <label>Lesson ID<input value={doc.courseAssociation.lessonId} onChange={event => onUpdateCourseAssociation({ lessonId: event.target.value })}/></label>
          <p>Course association IDs are stored with the presentation for authoring workflows.</p>
        </div>
      )}
      {tab === "agent" && (
        <div className="slideshow-inspector-body">
          <h3>Agent commands</h3>
          <p>Structured JSON commands are validated before applying. API: <code>window.lyciumSlideshow</code></p>
          <textarea className="slideshow-agent-input" value={commandText} onChange={event => setCommandText(event.target.value)} placeholder={'{"operation":"createSlide","layout":"title-content","title":"New slide"}'}/>
          <button type="button" className="slideshow-primary" onClick={onRunAgent}><WandSparkles size={15}/> Validate and apply</button>
          <button type="button" onClick={onValidateActiveSlide}>Validate active slide</button>
          {message && <pre className="slideshow-message">{message}</pre>}
        </div>
      )}
    </aside>
  );
}
