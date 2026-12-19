import { escapeAttribute, playgroundConfig, resourceTags, type PlaygroundConfig } from "./playgroundPipeline";
import { studioCdnUrl } from "../../runtime/codeStudioCdnUrl";
export interface ConsoleEntry {
  level: "log" | "info" | "warn" | "error";
  text: string;
  line?: number;
  column?: number;
  fileName?: string;
  frames?: import("../../runtime/codeStudioStack").StudioStackFrame[];
  time: string;
}

export interface IdeFile {
  id: string;
  name: string;
  lang: "html" | "css" | "js";
  content: string;
}

export interface SandboxProject {
  id: string;
  name: string;
  files: IdeFile[];
  folders?: string[];
  packages: string[];
  /** Exact browser CDN resolutions, not installed packages. */
  browserPackageLock?: Record<string, { requested: string; version: string; license?: string; integrity?: string; dependencies?: Record<string, string>; peerDependencies?: Record<string, string>; resolvedDependencies?: Record<string, string> }>;
  /** Read-only declaration snapshots, separate from editable project files. */
  browserTypeFiles?: Record<string, string>;
  tailwind?: boolean;
  playground?: PlaygroundConfig;
  entryFile?: string;
  previewDocument?: string;
  /** Present only on an ephemeral compiled preview project. */
  sourceMapBase64?: string;
  compiledDocumentModules?: boolean;
}

export const PRESETS: Record<string, { label: string; description?: string; html: string; css: string; js: string; packages?: string[]; files?: IdeFile[]; entryFile?: string; playground?: Partial<PlaygroundConfig> }> = {
  scss: {
    label: "SCSS mixins", html: '<div class="tile">SCSS is working</div>',
    css: '$accent: #385caa;\n@mixin card { padding: 2rem; border-radius: 12px; }\n.tile { @include card; background: $accent; color: white; }',
    js: '', playground: { css: "scss" },
  },
  less: {
    label: "Less variables", html: '<div class="tile">Less is working</div>',
    css: '@accent: #286c66; .tile { padding: 2rem; background: @accent; color: white; }',
    js: '', playground: { css: "less" },
  },
  markdown: {
    label: "Markdown document", html: '# Markdown preview\n\nWrite **formatted text** here.',
    css: 'body { font: 18px system-ui; padding: 2rem; }', js: '', playground: { html: "markdown" },
  },
  bootstrap: {
    label: "Bootstrap layout", html: '<main class="container py-5"><h1>Bootstrap layout</h1><button class="btn btn-primary">Continue</button></main>',
    css: '', js: '', playground: { resources: [{ id: "bootstrap", kind: "css", enabled: true, url: "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" }] },
  },
  blank: {
    label: "Blank HTML / CSS / JavaScript", html: "", css: "", js: "",
  },
  landing: {
    label: "Responsive landing page",
    html: '<main class="hero"><p>Field Notes</p><h1>Ideas worth exploring</h1><p>A responsive home for your next project.</p><a href="#details">Explore</a></main><section id="details">Made for curious minds.</section>',
    css: 'body{margin:0;font:18px system-ui;background:#eff5ff;color:#172b4d}.hero{padding:clamp(2rem,8vw,8rem);max-width:70rem;margin:auto}.hero h1{font-size:clamp(2.5rem,7vw,6rem);line-height:1}a{color:#235fc2}section{padding:2rem}',
    js: 'console.log("Landing page ready");',
  },
  animation: {
    label: "CSS animation",
    html: '<div class="orbit"><div class="dot"></div></div>',
    css: 'body{margin:0;min-height:100vh;display:grid;place-items:center;background:#17233b}.orbit{width:160px;height:160px;border:1px solid #7791b7;border-radius:50%;animation:spin 3s linear infinite}.dot{width:24px;height:24px;background:#72c7ff;border-radius:50%}@keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.orbit{animation:none}}',
    js: '',
  },
  svg: {
    label: "SVG drawing",
    html: '<svg viewBox="0 0 200 140" width="300" role="img" aria-label="Mountain landscape"><rect width="200" height="140" fill="#cbe9ff"/><circle cx="155" cy="32" r="17" fill="#ffd477"/><path d="M0 120 L65 35 130 120 165 72 200 120 V140 H0Z" fill="#5176a5"/></svg>',
    css: 'body{display:grid;place-items:center;min-height:100vh;margin:0;background:#f4f7fb}',
    js: '',
  },
  form: {
    label: "Form interaction",
    html: '<form><label>Your name <input required name="name"></label><button>Greet</button></form><p role="status"></p>',
    css: 'body{font:18px system-ui;padding:2rem}form{display:flex;gap:12px;align-items:end}label{display:grid;gap:5px}input,button{font:inherit;padding:8px}',
    js: 'document.querySelector("form").addEventListener("submit", event => { event.preventDefault(); document.querySelector("[role=status]").textContent = "Hello, " + new FormData(event.target).get("name") + "!"; });',
  },
  typescript: {
    label: "TypeScript greeting", html: '<main id="app"></main>', css: 'body{font:20px system-ui;padding:2rem}',
    js: 'function greet(name: string): string { return `Hello, \${name}!`; }\ndocument.getElementById("app")!.textContent = greet("TypeScript");',
  },
  chart: {
    label: "Chart.js chart", html: '<canvas id="chart" width="400" height="200"></canvas>',
    css: 'body{font:16px system-ui;padding:20px}canvas{max-width:100%}',
    js: 'new Chart(document.getElementById("chart"), {type:"bar",data:{labels:["Mon","Tue","Wed"],datasets:[{label:"Study hours",data:[2,4,3],backgroundColor:"#4986d8"}]}});',
  },
  jquery: {
    label: "jQuery interaction", html: '<button id="toggle">Toggle message</button><p id="message">Hello from jQuery.</p>',
    css: 'body{font:18px system-ui;padding:2rem}button{padding:8px 16px}',
    js: '$("#toggle").on("click", () => $("#message").slideToggle());',
  },
  gsap: {
    label: "GSAP animation", html: '<button id="animate">Animate</button><div id="box"></div>',
    css: '#box{width:48px;height:48px;margin:24px;background:#3878d8;border-radius:8px}',
    js: 'document.querySelector("#animate").onclick = () => gsap.to("#box", { x: 120, duration: 0.5 });',
    playground: { resources: [{ id: "gsap", kind: "script", enabled: true, url: "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js" }] },
  },
  three: {
    label: "Three.js scene", html: '<div id="scene"></div>', css: 'body{margin:0}canvas{display:block}',
    js: 'import * as THREE from "three";\nconst scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(60, 1, .1, 100);\nconst renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setSize(300,300); document.querySelector("#scene").append(renderer.domElement);\nconst cube=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshNormalMaterial()); scene.add(cube); camera.position.z=3;\nrenderer.setAnimationLoop(()=>{cube.rotation.y+=.01;cube.rotation.x+=.005;renderer.render(scene,camera)});',
    packages: ["three@0.180.0"],
  },
  counter: {
    label: "Interactive Counter",
    html: `<div class="card">\n  <h2>Counter</h2>\n  <p id="count">0</p>\n  <div class="row">\n    <button id="dec">-</button>\n    <button id="inc">+</button>\n  </div>\n</div>`,
    css: `body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #f7f7f8; color: #171717; }\n.card { background: #fff; border: 1px solid #e2e2e5; border-radius: 10px; padding: 24px 32px; text-align: center; }\n#count { font-size: 2.5rem; font-weight: 700; margin: 12px 0; }\n.row { display: flex; gap: 8px; justify-content: center; }\nbutton { padding: 8px 16px; border-radius: 6px; border: 1px solid #e2e2e5; background: #2563eb; color: #fff; font-weight: 600; cursor: pointer; }`,
    js: `let n = 0;\nconst el = document.getElementById("count");\ndocument.getElementById("inc").onclick = () => { n++; el.textContent = n; console.log("Incremented:", { count: n }); };\ndocument.getElementById("dec").onclick = () => { n--; el.textContent = n; console.log("Decremented:", { count: n }); };\nconsole.log("Counter initialized");`,
  },
  canvas: {
    label: "Canvas Wave",
    html: `<canvas id="c" width="420" height="220"></canvas>`,
    css: `body { margin: 0; display: grid; place-items: center; min-height: 100vh; background: #101010; }\ncanvas { border: 1px solid #303030; border-radius: 8px; }`,
    js: `const c = document.getElementById("c");\nconst ctx = c.getContext("2d");\nlet t = 0;\nfunction draw() {\n  ctx.fillStyle = "#101010";\n  ctx.fillRect(0, 0, c.width, c.height);\n  ctx.strokeStyle = "#3b82f6";\n  ctx.lineWidth = 2;\n  ctx.beginPath();\n  for (let x = 0; x < c.width; x++) {\n    const y = c.height / 2 + Math.sin(x * 0.03 + t) * 40;\n    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);\n  }\n  ctx.stroke();\n  t += 0.05;\n  requestAnimationFrame(draw);\n}\ndraw();\nconsole.log("Wave animation started");`,
  },
  fetchDemo: {
    label: "Fetch API Demo",
    html: `<div class="wrap">\n  <button id="load">Load Todo</button>\n  <pre id="out">Click to fetch...</pre>\n</div>`,
    css: `body { font-family: system-ui, sans-serif; padding: 24px; background: #f7f7f8; color: #171717; }\nbutton { padding: 8px 14px; border-radius: 6px; border: none; background: #2563eb; color: #fff; cursor: pointer; }\npre { background: #fff; border: 1px solid #e2e2e5; padding: 12px; border-radius: 8px; margin-top: 12px; }`,
    js: `document.getElementById("load").onclick = async () => {\n  const res = await fetch("https://jsonplaceholder.typicode.com/todos/1");\n  const data = await res.json();\n  document.getElementById("out").textContent = JSON.stringify(data, null, 2);\n  console.log("Fetched todo:", data);\n};`,
  },
  gridCard: {
    label: "CSS Grid Layout",
    html: `<div class="grid">\n  <div class="tile">1</div>\n  <div class="tile">2</div>\n  <div class="tile">3</div>\n  <div class="tile">4</div>\n</div>`,
    css: `body { font-family: system-ui, sans-serif; padding: 24px; background: #101010; color: #f5f5f5; }\n.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }\n.tile { background: #181818; border: 1px solid #303030; border-radius: 8px; padding: 28px; text-align: center; font-weight: 700; }`,
    js: `console.log("Grid rendered");`,
  },
  preactCounter: {
    label: "Preact component counter",
    description: "Nested components and hooks with a lightweight browser runtime",
    html: '<div id="app"></div>', css: "", js: "",
    packages: ["preact@10.27.2"], entryFile: "src/main.js",
    files: [
      { id: "html", name: "index.html", lang: "html", content: '<div id="app"></div>' },
      { id: "main", name: "src/main.js", lang: "js", content: 'import { h, render } from "preact";\nimport Counter from "./Counter.js";\nrender(h(Counter, {}), document.getElementById("app"));' },
      { id: "counter", name: "src/Counter.js", lang: "js", content: 'import { h } from "preact";\nimport { useState } from "preact/hooks";\nexport default function Counter() {\n  const [count, setCount] = useState(0);\n  return h("button", { onClick: () => setCount(count + 1), style: "padding: 12px; font: 18px system-ui" }, "Count: " + count);\n}' },
    ],
  },
  svelteCounter: {
    label: "Svelte component counter",
    description: "Svelte components with reactive state and event handling",
    html: '<div id="app"></div>', css: "", js: "",
    packages: ["svelte@5.39.6"], entryFile: "src/main.js",
    files: [
      { id: "html", name: "index.html", lang: "html", content: '<div id="app"></div>' },
      { id: "main", name: "src/main.js", lang: "js", content: 'import { mount } from "svelte";\nimport Counter from "./Counter.svelte";\nmount(Counter, { target: document.getElementById("app") });' },
      { id: "counter", name: "src/Counter.svelte", lang: "js", content: '<script>\nlet count = $state(0);\n</script>\n<button onclick={() => count++}>Count: {count}</button>\n<style>button { padding: 12px; font: 18px system-ui; }</style>' },
    ],
  },
  vueCounter: {
    label: "Vue component counter",
    description: "Vue single-file components with reactive state and scoped styles",
    html: '<div id="app"></div>', css: "", js: "",
    packages: ["vue@3.5.22"], entryFile: "src/main.js",
    files: [
      { id: "html", name: "index.html", lang: "html", content: '<div id="app"></div>' },
      { id: "main", name: "src/main.js", lang: "js", content: 'import { createApp } from "vue";\nimport Counter from "./Counter.vue";\ncreateApp(Counter).mount("#app");' },
      { id: "counter", name: "src/Counter.vue", lang: "js", content: '<script setup>\nimport { ref } from "vue";\nconst count = ref(0);\n</script>\n<template><button @click="count++">Count: {{ count }}</button></template>\n<style scoped>button { padding: 12px; font: 18px system-ui; }</style>' },
    ],
  },
  reactTypescript: {
    label: "React + TypeScript",
    description: "React, JSX, hooks, and TypeScript compiled in-browser",
    html: `<div id="root"></div>`,
    css: "",
    js: "",
    packages: ["react", "react-dom"],
    entryFile: "App.tsx",
    files: [
      { id: "html", name: "index.html", lang: "html", content: `<div id="root"></div>` },
      { id: "css", name: "styles.css", lang: "css", content: `body { margin: 0; font-family: system-ui, sans-serif; background: #f7f8fb; color: #18212f; }\nmain { max-width: 560px; margin: 15vh auto; padding: 28px; background: white; border: 1px solid #dbe1ea; border-radius: 12px; box-shadow: 0 12px 35px #16203912; }\nbutton { padding: 8px 12px; border: 0; border-radius: 6px; background: #2563eb; color: white; cursor: pointer; }` },
      { id: "app", name: "App.tsx", lang: "js", content: `import { useState } from "react";\nimport { createRoot } from "react-dom/client";\n\nfunction App() {\n  const [count, setCount] = useState(0);\n  return (\n    <main>\n      <h1>React + TypeScript</h1>\n      <p>React is running in the isolated browser preview.</p>\n      <button onClick={() => setCount((value) => value + 1)}>Count: {count}</button>\n    </main>\n  );\n}\n\ncreateRoot(document.getElementById("root")!).render(<App />);` },
    ],
  },
};

export function makeProject(name: string, presetKey = "counter"): SandboxProject {
  const p = PRESETS[presetKey] ?? PRESETS.counter;
  return {
    id: crypto.randomUUID(),
    name,
    packages: p.packages ?? [],
    tailwind: false,
    entryFile: p.entryFile,
    playground: p.playground ? { html: "html", css: "css", javascript: "javascript", title: "", language: "en", htmlClass: "", bodyClass: "", head: "", viewport: true, resources: [], ...p.playground } : presetKey === "typescript" ? { html: "html", css: "css", javascript: "typescript", title: "", language: "en", htmlClass: "", bodyClass: "", head: "", viewport: true, resources: [] }
      : presetKey === "chart" || presetKey === "jquery" ? { html: "html", css: "css", javascript: "javascript", title: "", language: "en", htmlClass: "", bodyClass: "", head: "", viewport: true, resources: [{ id: "library", kind: "script", enabled: true, url: presetKey === "chart" ? "https://cdn.jsdelivr.net/npm/chart.js@4.4.9/dist/chart.umd.js" : "https://code.jquery.com/jquery-3.7.1.min.js" }] } : undefined,
    files: p.files ? p.files.map((file) => ({ ...file, id: file.id === "html" ? file.id : crypto.randomUUID() })) : [
      { id: "html", name: "index.html", lang: "html", content: p.html },
      { id: "css", name: "styles.css", lang: "css", content: p.css },
      { id: "js", name: "script.js", lang: "js", content: p.js },
    ],
  };
}

export function inferLang(name: string): "html" | "css" | "js" {
  const lower = name.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (lower.endsWith(".css")) return "css";
  return "js";
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function highlightCode(code: string, lang: "html" | "css" | "js"): string {
  let out = escapeHtml(code);
  if (lang === "html") {
    out = out
      .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span style="color:#6a9955">$1</span>')
      .replace(/(&lt;\/?[a-zA-Z0-9-]+)([\s\S]*?)(\/?&gt;)/g, (_, open, attrs, close) => {
        const coloredAttrs = attrs.replace(
          /([a-zA-Z-:]+)(=)("[^"]*"|'[^']*')/g,
          '<span style="color:#9cdcfe">$1</span>$2<span style="color:#ce9178">$3</span>'
        );
        return `<span style="color:#569cd6">${open}</span>${coloredAttrs}<span style="color:#569cd6">${close}</span>`;
      });
  } else if (lang === "css") {
    out = out
      .replace(/(\/\*[\s\S]*?\*\/)/g, '<span style="color:#6a9955">$1</span>')
      .replace(/([a-zA-Z-]+)(\s*:)/g, '<span style="color:#9cdcfe">$1</span>$2')
      .replace(/(#[0-9a-fA-F]{3,8}\b)/g, '<span style="color:#ce9178">$1</span>')
      .replace(/\b(\d+(?:px|rem|em|vh|vw|%|s|ms)?)\b/g, '<span style="color:#b5cea8">$1</span>');
  } else {
    out = out
      .replace(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, '<span style="color:#6a9955">$1</span>')
      .replace(/("[^"\n]*"|'[^'\n]*'|`[^`]*`)/g, '<span style="color:#ce9178">$1</span>')
      .replace(/\b(const|let|var|function|return|if|else|for|while|switch|case|break|new|class|import|export|from|async|await|true|false|null|undefined)\b/g, '<span style="color:#569cd6">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span style="color:#b5cea8">$1</span>');
  }
  return out + "\n";
}

export function buildSandboxedSrcDoc(project: SandboxProject, sessionToken: string): { srcDoc: string; blobUrls: string[] } {
  const config = playgroundConfig(project);
  const lyciumOrigin = typeof window === "undefined" ? "" : window.location.origin;
  const previewBaseUrl = typeof window === "undefined" ? "" : window.location.href;
  const assets = new Map(project.files.filter(file => file.content.startsWith("data:")).map(file => [file.name.replace(/^\/+/, ""), file.content]));
  const resolveAssets = (content: string, source: string) => {
    const resolve = (reference: string) => {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) return reference;
      try {
        const url = new URL(reference, "https://project.invalid/" + source.replace(/^\/+/, ""));
        if (url.origin !== "https://project.invalid") return reference;
        const path = decodeURIComponent(url.pathname.slice(1));
        const asset = (reference.startsWith("/") ? assets.get("public/" + path) : undefined) ?? assets.get(path);
        return asset ? asset + url.hash : reference;
      } catch { return reference; }
    };
    return content.replace(/(\bsrcset\s*=\s*)(["'])([^"']*)\2/gi, (original, prefix: string, quote: string, candidates: string) => {
      // Data URLs contain commas; leave an authored data-URL srcset intact.
      if (/\bdata:/i.test(candidates)) return original;
      return prefix + quote + candidates.split(",").map(candidate => candidate.replace(/^(\s*)(\S+)/, (_, space: string, url: string) => space + resolve(url))).join(",") + quote;
    }).replace(/(\b(?:src|href|poster)\s*=\s*)(["'])([^"']*)\2/gi, (_, prefix: string, quote: string, reference: string) => prefix + quote + resolve(reference) + quote)
      .replace(/(url\(\s*)(["']?)([^)'"\s]+)\2(\s*\))/gi, (_, prefix: string, quote: string, reference: string, suffix: string) => prefix + quote + resolve(reference) + quote + suffix);
  };
  const htmlFiles = project.files.filter((f) => f.lang === "html" && !f.content.startsWith("data:"));
  // A preview is one document, not a concatenation of every HTML page.
  // Prefer the page that references the compiled entry, then the root index.
  const entryPath = project.entryFile?.replace(/^\/+/, "");
  const htmlPage = htmlFiles.find(file => file.name === project.previewDocument) ?? htmlFiles.find(file => entryPath && [...file.content.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].some(match => {
    try {
      const url = new URL(match[1]!, "https://project.invalid/" + file.name);
      return url.origin === "https://project.invalid" && decodeURIComponent(url.pathname.slice(1)) === entryPath;
    } catch { return false; }
  })) ?? htmlFiles.find(file => file.name === "index.html") ?? htmlFiles[0];
  // The sandbox supplies its own import map, bridge and compiled entry. Preserve
  // document-specific head content without loading local scripts or CSS twice.
  const authoredHead = htmlPage?.content.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1] ?? "";
  const removeCompiledModules = (html: string) => project.compiledDocumentModules
    ? html.replace(/<script\b(?=[^>]*\btype\s*=\s*["']module["'])(?![^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script\s*>/gi, "") : html;
  const pageTitle = authoredHead.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1];
  const pageHead = htmlPage ? resolveAssets(removeCompiledModules(authoredHead)
    .replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>/gi, "")
    .replace(/<meta\b[^>]*\b(?:charset|name=["']viewport["'])[^>]*>/gi, "")
    .replace(/<script\b(?=[^>]*\bsrc=["'](?!https?:|\/\/))[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<link\b(?=[^>]*\brel=["']stylesheet["'])(?=[^>]*\bhref=["'](?!https?:|\/\/))[^>]*>/gi, "")
    .replace(/<script\b(?=[^>]*\btype=["']importmap["'])[^>]*>[\s\S]*?<\/script\s*>/gi, ""), htmlPage.name) : "";
  const htmlAll = (htmlPage ? [htmlPage] : []).map((f) => {
    const document = f.content;
    const body = document.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? document.replace(/<!doctype[^>]*>|<\/?(?:html|head|body)\b[^>]*>|<title\b[^>]*>[\s\S]*?<\/title\s*>/gi, "");
    return resolveAssets(removeCompiledModules(body).replace(/<script\b(?=[^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script\s*>/gi, ""), f.name);
  }).join("\n");
  const cssAll = project.files.filter((f) => f.lang === "css" && !f.content.startsWith("data:")).map(f => resolveAssets(f.content, f.name)).join("\n");
  const jsFiles = project.files.filter((f) => f.lang === "js" && /\.[cm]?[jt]sx?$/i.test(f.name) && !f.content.startsWith("data:"));

  const imports: Record<string, string> = {};
  const blobUrls: string[] = [];
  for (const pkg of project.packages) {
    const packageName = pkg.startsWith("@") ? pkg.replace(/^(@[^/]+\/[^@]+)@.*$/, "$1") : pkg.split("@")[0];
    const packageUrl = studioCdnUrl(packageName, project) ?? `https://esm.sh/${pkg}`;
    imports[packageName] = packageUrl;
    imports[`${packageName}/`] = `${packageUrl.split("?")[0]}/`;
  }
  const entryFile = jsFiles.find((file) => file.name === project.entryFile) ?? jsFiles[0];
  const sourceLabel = project.sourceMapBase64 ? "__lycium_bundle.js" : entryFile?.name ? `lycium-sandbox/${encodeURIComponent(entryFile.name)}` : "";
  const entryUsesModules = Boolean(entryFile && /^\s*(?:import|export)\b/m.test(entryFile.content));
  const hotEntry = Boolean(entryFile && /\bonStudioUpdate\b/.test(entryFile.content) && entryUsesModules);
  const entryScript = !entryFile?.name ? "" : hotEntry
    ? `<script type="module">import(${JSON.stringify("data:text/javascript;charset=utf-8," + encodeURIComponent(entryFile.content + "\n//# sourceURL=" + sourceLabel)).replace(/</g, "\\u003c")}).then(module => { window.__lyciumStudioHotUpdate = module.onStudioUpdate; });</script>`
    : entryUsesModules
    ? `<script type="module">${entryFile.content.replace(/<\/script/gi, "<\\/script")}\n//# sourceURL=${sourceLabel}</script>`
    : `<script>${entryFile.content.replace(/<\/script/gi, "<\\/script")}\n//# sourceURL=${sourceLabel}</script>`;
  const tailwindTag = project.tailwind ? `<script src="https://cdn.tailwindcss.com"></script>` : "";
  const consoleBridge = `<script>
    (function(){
      const token = ${JSON.stringify(sessionToken)};
      const hotEnabled = ${JSON.stringify(hotEntry)};
      let hotRevision = 0;
      const lyciumOrigin = ${JSON.stringify(lyciumOrigin)};
      const previewBaseUrl = ${JSON.stringify(previewBaseUrl)};
      const fmt = a => { if (a instanceof Error) return a.stack || a.message; if (typeof a === "string") return a; const seen = new WeakSet(); try { return JSON.stringify(a, (_key, value) => { if (typeof value === "bigint") return value.toString() + "n"; if (value && typeof value === "object") { if (seen.has(value)) return "[Circular]"; seen.add(value); } return value; }, 2) ?? String(a); } catch { return String(a); } };
      let logWindow = performance.now(), logCount = 0, warned = false;
      if (typeof PerformanceObserver !== "undefined") {
        try {
          const observer = new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              parent.postMessage({ source: "lycium-playground", token, type: "performance", metric: entry.entryType, name: String(entry.name).slice(0, 300), durationMs: Math.round(entry.duration * 100) / 100, startMs: Math.round(entry.startTime) }, "*");
            }
          });
          for (const type of ["navigation", "longtask", "paint"]) {
            if (PerformanceObserver.supportedEntryTypes?.includes(type)) observer.observe({ type, buffered: true });
          }
        } catch { /* Performance entry support varies by browser. */ }
      }
      const send = (level, args, line, fileName) => {
        const now = performance.now();
        if (now - logWindow >= 1000) { logWindow = now; logCount = 0; warned = false; }
        if (++logCount > 100) {
          if (!warned) { warned = true; parent.postMessage({ source: "lycium-playground", token, level: "warn", text: "Console output throttled (100 messages per second)." }, "*"); }
          return;
        }
        parent.postMessage({ source: "lycium-playground", token, level, text: args.slice(0, 30).map(fmt).join(" ").slice(0, 16000), line, fileName }, "*");
      };
      const sendNetwork = entry => parent.postMessage({ source: "lycium-playground", token, type: "network", ...entry }, "*");
      const safeUrl = input => { try { const value = new URL(typeof input === "string" ? input : input.url, previewBaseUrl); value.search = value.search ? "?…" : ""; value.hash = ""; return value.href; } catch { return String(input).slice(0, 500); } };
      const isLyciumAppUrl = input => { try { return Boolean(lyciumOrigin) && new URL(typeof input === "string" ? input : input.url, previewBaseUrl).origin === lyciumOrigin; } catch { return false; } };
      const reportNetwork = (method, url, started, status, contentType, error) => sendNetwork({ method, url: safeUrl(url), status, contentType, error: error ? String(error).slice(0, 240) : undefined, durationMs: Math.round(performance.now() - started) });
      const originalFetch = window.fetch.bind(window);
      window.fetch = async (input, init) => { const started = performance.now(); const method = (init && init.method) || (input && input.method) || "GET"; if (isLyciumAppUrl(input)) { reportNetwork(method.toUpperCase(), input, started, undefined, undefined, "Blocked access to Lycium application data"); throw new TypeError("Access to Lycium application data is blocked in the code preview."); } try { const response = await originalFetch(input, init); reportNetwork(method.toUpperCase(), input, started, response.status, response.headers.get("content-type")); return response; } catch (error) { reportNetwork(method.toUpperCase(), input, started, undefined, undefined, error && error.message || error); throw error; } };
      const originalXhrOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function(method, url, ...rest) { this.__lyciumRequest = { method: String(method).toUpperCase(), url, started: performance.now(), blocked: isLyciumAppUrl(url) }; return originalXhrOpen.call(this, method, url, ...rest); };
      const originalXhrSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.send = function(...args) { const request = this.__lyciumRequest; if (request && request.blocked) { reportNetwork(request.method, request.url, request.started, undefined, undefined, "Blocked access to Lycium application data"); queueMicrotask(() => { this.dispatchEvent(new ProgressEvent("error")); this.dispatchEvent(new ProgressEvent("loadend")); }); return; } if (request) this.addEventListener("loadend", () => reportNetwork(request.method, request.url, request.started, this.status || undefined, this.getResponseHeader("content-type") || undefined, this.status ? undefined : "Network request failed"), { once: true }); return originalXhrSend.apply(this, args); };
      const summarizeElement = element => { if (!(element instanceof Element)) return { error: "No element selected" }; const style = getComputedStyle(element); const rect = element.getBoundingClientRect(); const describe = node => ({ tag: node.tagName.toLowerCase(), id: node.id || undefined, classes: [...node.classList] }); return { tag: element.tagName.toLowerCase(), id: element.id || undefined, classes: [...element.classList], text: (element.textContent || "").trim().slice(0, 240), attributes: Object.fromEntries([...element.attributes].slice(0, 20).map(attribute => [attribute.name, attribute.value.slice(0, 240)])), parent: element.parentElement ? describe(element.parentElement) : null, children: [...element.children].slice(0, 30).map(describe), rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }, computed: { display: style.display, position: style.position, color: style.color, backgroundColor: style.backgroundColor, font: style.font, padding: style.padding, margin: style.margin, border: style.border, width: style.width, height: style.height } }; };
      ["load","error"].forEach(type => document.addEventListener(type, event => {
        const target = event.target;
        if (target && target.dataset && target.dataset.lyciumResource) parent.postMessage({ source: "lycium-playground", token, type: "resource-status", id: target.dataset.lyciumResource, state: type === "load" ? "loaded" : "failed" }, "*");
      }, true));
      let inspectMode = false;
      document.addEventListener("click", event => { if (!inspectMode) return; event.preventDefault(); event.stopImmediatePropagation(); parent.postMessage({ source: "lycium-playground", token, type: "inspection", result: summarizeElement(event.target) }, "*"); inspectMode = false; document.documentElement.style.cursor = ""; }, true);
      const documentPath = ${JSON.stringify(htmlPage?.name ?? "index.html").replace(/</g, "\\u003c")};
      const reportLocation = () => parent.postMessage({ source: "lycium-playground", token, type: "navigation", path: "/" + documentPath + location.search + location.hash }, "*");
      document.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
        const href = link?.getAttribute("href");
        if (!href || link.hasAttribute("download") || link.getAttribute("target") || /^(?:[a-z][a-z0-9+.-]*:|\\/\\/|#)/i.test(href)) return;
        try {
          const url = new URL(href, "https://project.invalid/" + documentPath);
          if (url.origin !== "https://project.invalid") return;
          event.preventDefault();
          parent.postMessage({ source: "lycium-playground", token, type: "document-navigation", path: decodeURIComponent(url.pathname.slice(1)), suffix: url.search + url.hash }, "*");
        } catch { /* Invalid link. */ }
      });
      addEventListener("popstate", reportLocation);
      addEventListener("hashchange", reportLocation);
      reportLocation();
      ["log","info","warn","error"].forEach(l => { const orig = console[l]; console[l] = (...a) => { send(l, a); orig.apply(console, a); }; });
      window.onerror = (msg, src, line, column, error) => parent.postMessage({ source: "lycium-playground", token, level: "error", text: String(error && error.stack || msg).slice(0, 16000), line, column, fileName: src }, "*");
      window.addEventListener("unhandledrejection", ev => { const stack = String(ev.reason && ev.reason.stack || ""); const location = stack.match(/lycium-sandbox\\/([^:]+):(\\d+):/); send("error", [stack || ev.reason || "Unhandled promise rejection"], location ? Number(location[2]) : undefined, location ? decodeURIComponent(location[1]) : undefined); });
      window.addEventListener("error", (ev) => { if (ev.target && ev.target !== window && (ev.target.src || ev.target.href)) send("error", ["Resource failed to load: " + (ev.target.src || ev.target.href)]); }, true);
      window.addEventListener("message", (ev) => {
        if (ev.source !== parent) return;
        if (ev.data && ev.data.token === token && ev.data.type === "lycium-preview-style") { const style = document.getElementById("lycium-project-style"); if (style) style.textContent = String(ev.data.css); }
        if (hotEnabled && ev.data && ev.data.token === token && ev.data.type === "lycium-preview-hot" && typeof ev.data.code === "string") {
          const revision = ++hotRevision;
          (async () => {
            try {
              if (typeof window.__lyciumStudioHotUpdate !== "function") throw new Error("Hot update handler is not ready.");
              const url = URL.createObjectURL(new Blob([ev.data.code], { type: "text/javascript" }));
              let module;
              try { module = await import(url); } finally { URL.revokeObjectURL(url); }
              if (revision !== hotRevision) return;
              if (typeof module.onStudioUpdate !== "function") throw new Error("Updated module has no hot handler.");
              const accepted = await window.__lyciumStudioHotUpdate(module);
              if (accepted === false) throw new Error("Hot update declined.");
              window.__lyciumStudioHotUpdate = module.onStudioUpdate;
              parent.postMessage({ source: "lycium-playground", token, type: "hot-result", id: ev.data.id, ok: true }, "*");
            } catch { parent.postMessage({ source: "lycium-playground", token, type: "hot-result", id: ev.data.id, ok: false }, "*"); }
          })();
        }
        if (ev.data && ev.data.token === token && ev.data.type === "lycium-inspect-mode") { inspectMode = Boolean(ev.data.enabled); document.documentElement.style.cursor = inspectMode ? "crosshair" : ""; }
        if (ev.data && ev.data.token === token && ev.data.type === "lycium-preview-inspect") { let element = null; try { element = ev.data.selector ? document.querySelector(ev.data.selector) : document.activeElement; } catch (error) { element = null; } parent.postMessage({ source: "lycium-playground", token, type: "inspection", requestId: ev.data.requestId, result: element ? summarizeElement(element) : { error: ev.data.selector ? "Selector did not match an element or was invalid." : "No active preview element. Use Inspect and click an element." } }, "*"); }
        if (ev.data && ev.data.type === "lycium-preview-navigate" && ev.data.token === token) {
          try { history.pushState({}, "", ev.data.path); reportLocation(); } catch (err) { send("error", [err.message]); }
        }
        if (ev.data && ev.data.type === "lycium-repl" && ev.data.token === token) {
          try {
            const result = eval(ev.data.code);
            if (result && typeof result.then === "function") {
              send("info", ["Promise pending"]);
              Promise.resolve(result).then(value => send("log", [value]), error => send("error", [error]));
            } else send("log", [result]);
          } catch (err) { send("error", [err]); }
        }
      });
    })();
  </script>`;

  const srcDoc = `<!doctype html><html lang="${escapeAttribute(config.language)}" class="${escapeAttribute(config.htmlClass)}"><head><meta charset="utf-8">${config.viewport ? '<meta name="viewport" content="width=device-width, initial-scale=1">' : ""}<title>${pageTitle ?? escapeAttribute(config.title || project.name)}</title><script type="importmap">${JSON.stringify({ imports }).replace(/</g, "\\u003c")}</script>${consoleBridge}${config.head}${tailwindTag}${resourceTags(config.resources)}${pageHead}<style id="lycium-project-style">${cssAll.replace(/<\/style/gi, "<\\/style")}</style></head><body class="${escapeAttribute(config.bodyClass)}">${htmlAll}${entryScript}</body></html>`;
  return { srcDoc, blobUrls };
}
