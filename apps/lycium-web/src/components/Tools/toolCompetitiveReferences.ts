export interface CompetitiveReference {
  name: string;
  url: string;
  category: "benchmark" | "visual" | "workflow" | "technical";
  relevance: string;
}

export const TOOL_COMPETITIVE_REFERENCES: Record<string, CompetitiveReference[]> = {
  "code-playground": [
    { name: "CodePen", url: "https://codepen.io/", category: "benchmark", relevance: "Split HTML/CSS/JS editor with instant live preview" },
    { name: "StackBlitz", url: "https://stackblitz.com/", category: "workflow", relevance: "Browser-local IDE with Explorer, tabs, and console" },
    { name: "CodeSandbox", url: "https://codesandbox.io/", category: "visual", relevance: "Multi-file project workspace and dependency management" },
    { name: "Replit", url: "https://replit.com/", category: "workflow", relevance: "Interactive console REPL and instant run workflow" },
    { name: "CodeMirror 6", url: "https://codemirror.net/", category: "technical", relevance: "Extensible browser code editor engine" },
  ],
  "api-studio": [
    { name: "Postman", url: "https://www.postman.com/", category: "benchmark", relevance: "HTTP method, headers, body, and response inspection" },
    { name: "Hoppscotch", url: "https://hoppscotch.io/", category: "visual", relevance: "Lightweight browser-first API request workspace" },
    { name: "Bruno", url: "https://www.usebruno.com/", category: "workflow", relevance: "Local-first API collection and environment workflow" },
  ],
  "database-designer": [
    { name: "dbdiagram.io", url: "https://dbdiagram.io/", category: "benchmark", relevance: "Table schema definition and SQL DDL export" },
    { name: "DrawSQL", url: "https://drawsql.app/", category: "visual", relevance: "Visual relational table and column layout" },
  ],
  "database-studio": [
    { name: "DuckDB UI", url: "https://duckdb.org/", category: "benchmark", relevance: "Browser-local SQL query editor and schema explorer" },
    { name: "DBeaver", url: "https://dbeaver.io/", category: "workflow", relevance: "Schema browser + SQL execution results grid" },
  ],
  "algorithm-visualizer": [
    { name: "VisuAlgo", url: "https://visualgo.net/", category: "benchmark", relevance: "Step-by-step sorting and data structure animation" },
    { name: "Algorithm Visualizer", url: "https://algorithm-visualizer.org/", category: "visual", relevance: "Interactive bar-chart sorting comparison" },
  ],
  "terminal-trainer": [
    { name: "OverTheWire", url: "https://overthewire.org/", category: "benchmark", relevance: "Interactive shell command practice" },
    { name: "explainshell", url: "https://explainshell.com/", category: "workflow", relevance: "Command syntax and flag learning" },
  ],
  "personal-wiki": [
    { name: "Obsidian", url: "https://obsidian.md/", category: "benchmark", relevance: "Local-first Markdown notes with [[wikilinks]]" },
    { name: "TiddlyWiki", url: "https://tiddlywiki.com/", category: "workflow", relevance: "Single-browser-session interlinked personal wiki" },
  ],
  "memory-palace": [
    { name: "MemoryOS", url: "https://memoryos.com/", category: "benchmark", relevance: "Spatial loci and visual cue association" },
    { name: "Anki", url: "https://apps.ankiweb.net/", category: "workflow", relevance: "Active recall quiz workflow" },
  ],
  "idea-incubator": [
    { name: "Milanote", url: "https://milanote.com/", category: "visual", relevance: "Structured idea capture and staging" },
    { name: "Productboard", url: "https://www.productboard.com/", category: "benchmark", relevance: "Impact vs Effort prioritization scoring" },
  ],
  "scenario-planner": [
    { name: "Causal", url: "https://causal.app/", category: "benchmark", relevance: "Best/Base/Worst case probability modeling" },
    { name: "Kumu", url: "https://kumu.io/", category: "visual", relevance: "Scenario mapping and assumptions" },
  ],
  "pricing-simulator": [
    { name: "Baremetrics", url: "https://baremetrics.com/", category: "benchmark", relevance: "MRR, LTV, and churn modeling" },
    { name: "ChartMogul", url: "https://chartmogul.com/", category: "workflow", relevance: "SaaS unit economics simulation" },
  ],
  "kpi-dashboard": [
    { name: "Geckoboard", url: "https://www.geckoboard.com/", category: "visual", relevance: "Target vs current KPI progress cards" },
    { name: "Metabase", url: "https://www.metabase.com/", category: "benchmark", relevance: "Lightweight metric tracking" },
  ],
  "sop-builder": [
    { name: "Process Street", url: "https://www.process.st/", category: "benchmark", relevance: "Checklist-driven SOP workflows" },
    { name: "Scribe", url: "https://scribehow.com/", category: "workflow", relevance: "Step-by-step procedure documentation" },
  ],
  "proposal-builder": [
    { name: "PandaDoc", url: "https://www.pandadoc.com/", category: "benchmark", relevance: "Executive summary and line-item pricing" },
    { name: "Bonsai", url: "https://www.hellobonsai.com/", category: "workflow", relevance: "Freelance proposal & scope export" },
  ],
  "form-builder": [
    { name: "Tally", url: "https://tally.so/", category: "benchmark", relevance: "Clean block-based form creation and preview" },
    { name: "Typeform", url: "https://www.typeform.com/", category: "visual", relevance: "Interactive form presentation" },
  ],
  "subtitle-editor": [
    { name: "Subtitle Edit", url: "https://www.nikse.dk/subtitleedit", category: "benchmark", relevance: "Timestamp cue editing and .SRT export" },
    { name: "Kapwing", url: "https://www.kapwing.com/", category: "workflow", relevance: "Browser-based subtitle authoring" },
  ],
  "diagram-studio": [
    { name: "Excalidraw", url: "https://excalidraw.com/", category: "visual", relevance: "Draggable node-and-connector diagramming" },
    { name: "Draw.io", url: "https://app.diagrams.net/", category: "benchmark", relevance: "Flowchart and architecture diagramming" },
  ],
  "audio-editor": [
    { name: "Audacity", url: "https://www.audacityteam.org/features/", category: "benchmark", relevance: "Waveform editing, selections, effects, recording, and export" },
    { name: "Adobe Audition", url: "https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/multitrack-editor-overview.html", category: "workflow", relevance: "Multitrack session organization and track-based mixing" },
    { name: "REAPER", url: "https://reaper.fm/userguide/ReaperUserGuide662e.pdf", category: "workflow", relevance: "Non-destructive clip editing, routing, and transport conventions" },
    { name: "Soundtrap", url: "https://www.soundtrap.com/", category: "visual", relevance: "Accessible browser-based multitrack recording and production" },
    { name: "BandLab Studio", url: "https://help.bandlab.com/hc/en-us/articles/115002945153-Getting-Started-with-the-BandLab-Studio", category: "workflow", relevance: "Browser multitrack creation and recording workflow" },
    { name: "TwistedWave", url: "https://twistedwave.com/online", category: "workflow", relevance: "Direct browser waveform editing and export" },
    { name: "ocenaudio", url: "https://www.ocenaudio.com/en/features", category: "benchmark", relevance: "Accessible waveform editing and effect-preview patterns" },
    { name: "WaveSurfer.js", url: "https://github.com/katspaugh/wavesurfer.js", category: "technical", relevance: "BSD-3-Clause waveform visualization and region plugins; evaluated but not adopted as the authoritative multitrack project/editing model" },
    { name: "Web Audio API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API", category: "technical", relevance: "Browser-native decoding, synchronized real-time playback, filtering, metering, and local rendering" },
    { name: "OfflineAudioContext", url: "https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext", category: "technical", relevance: "Reference for browser-local offline rendering; current WAV export uses a bounded deterministic PCM renderer" },
    { name: "Tone.js", url: "https://github.com/Tonejs/Tone.js", category: "technical", relevance: "MIT-licensed scheduling and synthesis reference; not required for the current file-editing workflow" },
    { name: "FFmpeg", url: "https://ffmpeg.org/legal.html", category: "technical", relevance: "Codec licensing is build-configuration dependent; no FFmpeg or FFmpeg.wasm runtime is loaded" },
    { name: "FFmpeg.wasm", url: "https://github.com/ffmpegwasm/ffmpeg.wasm", category: "technical", relevance: "Considered for broader codec coverage; deferred because current WAV requirements are met with smaller browser-native/local code and wasm adds substantial download/memory cost" },
  ],
  "financial-modeling": [
    { name: "Causal / Lucanet xP&A", url: "https://www.lucanet.com/en/solutions/financial-forecasting-and-scenario-planning/", category: "benchmark", relevance: "Driver-based financial planning and scenario comparison; Causal is now part of Lucanet rather than an independent startup product" },
    { name: "Microsoft Excel Scenario Manager", url: "https://support.microsoft.com/en-us/excel/switch-between-various-sets-of-values-by-using-scenarios", category: "workflow", relevance: "Named assumption sets and summary comparison" },
    { name: "TheFinmark", url: "https://www.thefinmark.com/financial-modelling-forecasting/", category: "workflow", relevance: "Visible assumptions, cash-flow projections, and scenario discussions in financial modeling engagements" },
    { name: "Xero Pry marketplace listing", url: "https://apps.xero.com/us/app/pry", category: "workflow", relevance: "Historical startup planning workflow reference; verify current product availability before future adoption" },
  ],
  "spreadsheet-studio": [
    { name: "Google Sheets", url: "https://sheets.google.com/", category: "benchmark", relevance: "Multi-sheet grid with =SUM/=AVG formulas and CSV export" },
    { name: "EtherCalc", url: "https://ethercalc.net/", category: "technical", relevance: "Lightweight browser spreadsheet" },
  ],
  "vector-studio": [
    { name: "Figma", url: "https://www.figma.com/design/", category: "benchmark", relevance: "Direct manipulation, multi-selection, contextual properties, and vector design workflow" },
    { name: "Inkscape", url: "https://inkscape.org/learn/", category: "workflow", relevance: "Vector paths, layers, SVG import/export, and desktop illustration workflow" },
    { name: "Penpot", url: "https://help.penpot.app/user-guide/", category: "benchmark", relevance: "Open-source vector design, layers, components, and inspectable design files" },
    { name: "Fabric.js", url: "https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src", category: "technical", relevance: "Object-based canvas selection/transforms, serialization, and SVG import/export; pinned at 7.4.0 (MIT)" },
    { name: "SVG 2", url: "https://www.w3.org/TR/SVG2/", category: "technical", relevance: "Interoperable vector document and export semantics" },
  ],
  "notebook-studio": [
    { name: "Jupyter Notebook", url: "https://jupyter-notebook.readthedocs.io/en/stable/", category: "benchmark", relevance: "Canonical .ipynb cells, execution counts, outputs, shortcuts, and kernel workflow" },
    { name: "JupyterLab", url: "https://jupyterlab.readthedocs.io/en/stable/", category: "workflow", relevance: "Full-window tabs, file browser, command toolbar, kernel controls, and extensible workspace" },
    { name: "JupyterLite", url: "https://jupyterlite.readthedocs.io/en/stable/", category: "technical", relevance: "Static-hosted Jupyter applications with browser kernels and local browser storage; evaluated as a full sub-app" },
    { name: "Google Colab", url: "https://colab.research.google.com/notebooks/basic_features_overview.ipynb", category: "workflow", relevance: "Low-friction notebook creation, cell shortcuts, rich output, and guided starter notebooks" },
    { name: "Deepnote", url: "https://deepnote.com/docs/notebooks", category: "workflow", relevance: "Notebook blocks, project files, data workflows, and collaborative execution affordances" },
    { name: "Observable", url: "https://observablehq.com/documentation/", category: "visual", relevance: "Readable prose-and-code flow and interactive computational explanations" },
    { name: "Kaggle Notebooks", url: "https://www.kaggle.com/docs/notebooks", category: "workflow", relevance: "Notebook and dataset workflows; hosted GPU/container execution is outside Lycium's local runtime scope" },
    { name: "marimo", url: "https://docs.marimo.io/", category: "visual", relevance: "Reactive computational documents and reproducible Python files; distinct execution semantics from Jupyter" },
    { name: "Pyodide", url: "https://pyodide.org/en/stable/", category: "technical", relevance: "WebAssembly CPython runtime and curated scientific packages in a browser" },
    { name: "CodeMirror 6", url: "https://codemirror.net/", category: "technical", relevance: "Composable browser editor with language support, search, history, indentation, and keyboard maps" },
  ],
  "ui-designer": [
    { name: "Figma", url: "https://www.figma.com/", category: "benchmark", relevance: "Component frames and properties inspector" },
    { name: "Framer", url: "https://www.framer.com/", category: "visual", relevance: "Interactive UI layout prototyping" },
  ],
  "3d-studio": [
    { name: "Three.js Editor", url: "https://threejs.org/editor/", category: "benchmark", relevance: "Browser 3D primitive and scene inspection" },
    { name: "Spline", url: "https://spline.design/", category: "visual", relevance: "Lightweight web 3D design" },
  ],
  "website-builder": [
    { name: "Base44", url: "https://base44.com/", category: "benchmark", relevance: "Conversational AI website creation, visual edits, and version history" },
    { name: "Lovable", url: "https://lovable.dev/", category: "workflow", relevance: "Prompt-first full-stack web app generation and iteration" },
    { name: "Bolt", url: "https://bolt.new/", category: "workflow", relevance: "Browser-native AI + code sandbox development" },
    { name: "v0", url: "https://v0.app/", category: "visual", relevance: "AI-generated UI components and clean visual composition" },
    { name: "Webflow", url: "https://webflow.com/", category: "benchmark", relevance: "Element-level visual editing, box model, and responsive breakpoints" },
    { name: "Framer", url: "https://www.framer.com/", category: "visual", relevance: "Interactive canvas, typography, and modern design system tokens" },
    { name: "Wix Studio", url: "https://www.wix.com/studio", category: "workflow", relevance: "Responsive grid layouts and breakpoint overrides" },
    { name: "GrapesJS", url: "https://grapesjs.com/", category: "technical", relevance: "Open-source visual web builder engine reference" },
  ],
  "floor-plan-designer": [
    { name: "Floorplanner", url: "https://cdn.floorplanner.com/static/brochures/FloorplannerManualEN.pdf", category: "benchmark", relevance: "Exact room dimensions, room-by-room or wall-by-wall drawing, and plan dimensions" },
    { name: "RoomSketcher", url: "https://help.roomsketcher.com/hc/en-us/articles/40244952177437-How-Do-I-Draw-My-Floor-Plan-in-the-Browser", category: "visual", relevance: "Browser room drawing, dimensions, doors, windows, and furniture workflows" },
    { name: "Sweet Home 3D", url: "https://www.sweethome3d.com/users-guide/", category: "workflow", relevance: "Connected wall drawing, wall openings, furniture footprints, and printable dimensions; project is GPL and no code is copied" },
    { name: "Fabric.js", url: "https://github.com/fabricjs/fabric.js/tree/ce64f450bad811750cb5a75aa749fc1502c644be/src", category: "technical", relevance: "Already installed MIT canvas selection and export reference; Floor Plan currently keeps a typed metric plan and simple SVG projection instead of adopting Fabric object geometry" },
  ],
  "architecture-designer": [
    { name: "Eraser.io", url: "https://www.eraser.io/", category: "benchmark", relevance: "Cloud/system architecture node diagrams" },
    { name: "Lucidchart", url: "https://www.lucidchart.com/", category: "workflow", relevance: "Client/API/Service/DB topology" },
  ],
  "ocr-scanner": [
    { name: "OCR.space", url: "https://ocr.space/", category: "benchmark", relevance: "Image-to-text extraction" },
    { name: "Tesseract.js", url: "https://tesseract.projectnaptha.com/", category: "technical", relevance: "Browser-local WASM OCR engine" },
  ],
  "pdf-to-image": [
    { name: "PDF24", url: "https://tools.pdf24.org/", category: "benchmark", relevance: "Render PDF pages to PNG images" },
    { name: "iLovePDF", url: "https://www.ilovepdf.com/", category: "workflow", relevance: "Page-by-page image export" },
  ],
  "qr-scanner": [
    { name: "ZXing", url: "https://github.com/zxing-js/library", category: "technical", relevance: "Browser QR code decoding" },
    { name: "QRCode Monkey", url: "https://www.qrcode-monkey.com/", category: "visual", relevance: "QR code workflow" },
  ],
  "svg-optimizer": [
    { name: "SVGOMG", url: "https://jakearchibald.github.io/svgomg/", category: "benchmark", relevance: "Strip metadata and whitespace with byte savings" },
  ],
  "favicon-generator": [
    { name: "RealFaviconGenerator", url: "https://realfavicongenerator.net/", category: "benchmark", relevance: "Multi-size favicon PNG export" },
    { name: "favicon.io", url: "https://favicon.io/", category: "workflow", relevance: "Text/emoji-to-favicon generation" },
  ],
  "duplicate-file-finder": [
    { name: "Czkawka", url: "https://github.com/qarmin/czkawka", category: "benchmark", relevance: "Hash-based duplicate file detection" },
    { name: "dupeGuru", url: "https://dupeguru.voltaicideas.net/", category: "workflow", relevance: "Duplicate file grouping" },
  ],
};
