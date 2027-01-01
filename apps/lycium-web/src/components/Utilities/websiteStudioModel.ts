import { strToU8, zipSync } from "fflate";

export const WEBSITE_PROJECT_FORMAT = "lycium-website-studio" as const;
export const WEBSITE_PROJECT_VERSION = 1 as const;

export type NodeKind =
  | "section"
  | "container"
  | "grid"
  | "heading"
  | "paragraph"
  | "button"
  | "image"
  | "divider";

export interface NodeStyle {
  fontSize?: string;
  fontWeight?: string;
  color?: string;
  background?: string;
  padding?: string;
  textAlign?: "left" | "center" | "right";
  borderRadius?: string;
  columns?: number;
  width?: string;
  minHeight?: string;
}

export interface SiteNode {
  id: string;
  kind: NodeKind;
  text?: string;
  src?: string;
  href?: string;
  style: NodeStyle;
  mobileStyle?: Partial<NodeStyle>;
  children?: SiteNode[];
}

export interface SitePage {
  id: string;
  name: string;
  slug: string;
  nodes: SiteNode[];
}

export interface WebsiteProject {
  id: string;
  name: string;
  template: "acme" | "blank" | "saas";
  aiInstructions: string;
  tokens: {
    primary: string;
    bg: string;
    text: string;
    font: string;
  };
  pages: SitePage[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function safeCssValue(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length > 200 || /[;{}<>\\]/.test(value)) throw new Error(`Website project has an invalid ${label}.`);
  return value;
}

function parseStyle(value: unknown): NodeStyle {
  if (!isRecord(value)) return {};
  const style: NodeStyle = {};
  const stringKeys = ["fontSize", "fontWeight", "color", "background", "padding", "borderRadius", "width", "minHeight"] as const;
  for (const key of stringKeys) if (value[key] !== undefined) style[key] = safeCssValue(value[key], key);
  if (value.columns !== undefined) {
    if (typeof value.columns !== "number" || !Number.isInteger(value.columns) || value.columns < 1 || value.columns > 6) throw new Error("Website project has an invalid grid column count.");
    style.columns = value.columns;
  }
  if (value.textAlign !== undefined) {
    if (value.textAlign !== "left" && value.textAlign !== "center" && value.textAlign !== "right") throw new Error("Website project has an invalid text alignment.");
    style.textAlign = value.textAlign;
  }
  return style;
}

function parseNodes(input: unknown, depth = 0, budget = { remaining: 2000 }, ids = new Set<string>()): SiteNode[] {
  if (!Array.isArray(input) || depth > 20) throw new Error("Website project has an invalid or overly nested page structure.");
  return input.map((item) => {
    budget.remaining -= 1;
    if (budget.remaining < 0 || !isRecord(item) || typeof item.id !== "string" || !item.id || item.id.length > 128) throw new Error("Website project contains an invalid or oversized element tree.");
    if (ids.has(item.id)) throw new Error("Website project element IDs must be unique.");
    ids.add(item.id);
    const kinds: NodeKind[] = ["section", "container", "grid", "heading", "paragraph", "button", "image", "divider"];
    if (!kinds.includes(item.kind as NodeKind)) throw new Error("Website project contains an unsupported element type.");
    const node: SiteNode = { id: item.id, kind: item.kind as NodeKind, style: parseStyle(item.style) };
    if (item.text !== undefined) {
      if (typeof item.text !== "string" || item.text.length > 20_000) throw new Error("Website project contains oversized element text.");
      node.text = item.text;
    }
    for (const key of ["src", "href"] as const) if (item[key] !== undefined) {
      if (typeof item[key] !== "string" || item[key].length > 4_000) throw new Error(`Website project contains an invalid ${key}.`);
      node[key] = item[key];
    }
    if (item.mobileStyle !== undefined) node.mobileStyle = parseStyle(item.mobileStyle);
    if (item.children !== undefined) node.children = parseNodes(item.children, depth + 1, budget, ids);
    return node;
  });
}

export function parseWebsiteProject(input: unknown): WebsiteProject {
  let candidate = input;
  if (isRecord(input) && input.format === WEBSITE_PROJECT_FORMAT) {
    if (input.version !== WEBSITE_PROJECT_VERSION) throw new Error("This Website Studio project version is not supported.");
    candidate = input.project;
  }
  if (!isRecord(candidate) || typeof candidate.id !== "string" || !candidate.id || typeof candidate.name !== "string" || !candidate.name.trim() || candidate.name.length > 120) throw new Error("This file is not a valid Website Studio project.");
  if (candidate.template !== "acme" && candidate.template !== "blank" && candidate.template !== "saas") throw new Error("Website project is missing a supported template identifier.");
  if (!isRecord(candidate.tokens)) throw new Error("Website project is missing its design tokens.");
  const tokens = candidate.tokens;
  const color = (name: "primary" | "bg" | "text") => {
    const value = tokens[name];
    if (typeof value !== "string" || !/^#[\da-f]{6}$/i.test(value)) throw new Error(`Website project has an invalid ${name} color token.`);
    return value;
  };
  const font = tokens.font;
  if (typeof font !== "string" || !font.trim() || font.length > 160 || !/^[\da-z\s,'"_-]+$/i.test(font)) throw new Error("Website project has an invalid font stack.");
  if (!Array.isArray(candidate.pages) || candidate.pages.length < 1 || candidate.pages.length > 50) throw new Error("Website project must contain between 1 and 50 pages.");
  const pageIds = new Set<string>();
  const slugs = new Set<string>();
  const nodesBudget = { remaining: 50_000 };
  const nodeIds = new Set<string>();
  const pages = candidate.pages.map((value) => {
    if (!isRecord(value) || typeof value.id !== "string" || !value.id || typeof value.name !== "string" || !value.name.trim() || value.name.length > 120 || typeof value.slug !== "string" || !/^[\da-z_-]+(?:\/[\da-z_-]+)*\.html$/i.test(value.slug)) throw new Error("Website project contains an invalid page or unsafe export path.");
    const normalizedSlug = value.slug.toLowerCase();
    if (pageIds.has(value.id) || slugs.has(normalizedSlug)) throw new Error("Website project page IDs and export paths must be unique.");
    pageIds.add(value.id); slugs.add(normalizedSlug);
    return { id: value.id, name: value.name, slug: value.slug, nodes: parseNodes(value.nodes, 0, nodesBudget, nodeIds) };
  });
  const aiInstructions = typeof candidate.aiInstructions === "string" ? candidate.aiInstructions.slice(0, 5_000) : "";
  return {
    id: candidate.id,
    name: candidate.name.trim(),
    template: candidate.template,
    aiInstructions,
    tokens: { primary: color("primary"), bg: color("bg"), text: color("text"), font },
    pages,
  };
}

export function serializeWebsiteProject(project: WebsiteProject): string {
  const validated = parseWebsiteProject(project);
  return JSON.stringify({ format: WEBSITE_PROJECT_FORMAT, version: WEBSITE_PROJECT_VERSION, project: validated }, null, 2);
}

export function createUniquePageSlug(name: string, pages: SitePage[]): string {
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";
  const used = new Set(pages.map((page) => page.slug.toLowerCase()));
  let slug = `${base}.html`;
  let suffix = 2;
  while (used.has(slug.toLowerCase())) slug = `${base}-${suffix++}.html`;
  return slug;
}

export function duplicateWebsiteNode(node: SiteNode): SiteNode {
  return { ...structuredClone(node), id: crypto.randomUUID(), children: node.children?.map(duplicateWebsiteNode) };
}

export function duplicateWebsitePage(project: WebsiteProject, pageId: string): WebsiteProject {
  if (project.pages.length >= 50) throw new Error("A site can contain up to 50 pages.");
  const original = project.pages.find(page => page.id === pageId);
  if (!original) throw new Error("Page not found.");
  const name = `${original.name.slice(0, 115)} copy`;
  const page = { id: crypto.randomUUID(), name, slug: createUniquePageSlug(name, project.pages), nodes: original.nodes.map(duplicateWebsiteNode) };
  return parseWebsiteProject({ ...project, pages: [...project.pages, page] });
}

// Empty mobile values mean inherit, and an absent grid override defaults to one column,
// matching the generated mobile media rule. An explicit equal column count is valid.
export function resolveWebsiteNodeStyle(node: SiteNode, mobile: boolean): NodeStyle {
  if (!mobile) return node.style;
  const overrides = Object.fromEntries(Object.entries(node.mobileStyle ?? {}).filter(([, value]) => value !== "" && value !== undefined));
  return { ...node.style, ...overrides, ...(node.kind === "grid" ? { columns: node.mobileStyle?.columns ?? 1 } : {}) };
}

export function compileWebsiteArchive(project: WebsiteProject): Uint8Array {
  const validated = parseWebsiteProject(project);
  const entries: Record<string, Uint8Array> = { "lycium-project.json": strToU8(serializeWebsiteProject(validated)) };
  for (const page of validated.pages) entries[page.slug] = strToU8(compilePageHtml(validated, page));
  return zipSync(entries, { level: 6 });
}

export function makeNode(kind: NodeKind, overrides?: Partial<SiteNode>): SiteNode {
  const id = crypto.randomUUID();
  const defaults: Record<NodeKind, Omit<SiteNode, "id">> = {
    section: { kind: "section", style: { padding: "48px 24px", background: "transparent" }, children: [] },
    container: { kind: "container", style: { padding: "16px", background: "transparent" }, children: [] },
    grid: { kind: "grid", style: { columns: 2, padding: "16px 0" }, mobileStyle: { columns: 1 }, children: [] },
    heading: { kind: "heading", text: "New Heading", style: { fontSize: "36px", fontWeight: "700", color: "#171717", textAlign: "left" } },
    paragraph: { kind: "paragraph", text: "Add your paragraph text here.", style: { fontSize: "16px", fontWeight: "400", color: "#525252", textAlign: "left" } },
    button: { kind: "button", text: "Get Started", href: "#contact", style: { fontSize: "14px", fontWeight: "600", color: "#ffffff", background: "#2563eb", padding: "10px 20px", borderRadius: "8px" } },
    image: { kind: "image", src: "https://placehold.co/600x360/e5e7eb/525252?text=Image", style: { borderRadius: "8px" } },
    divider: { kind: "divider", style: { padding: "16px 0" } },
  };
  return { id, ...defaults[kind], ...overrides, style: { ...defaults[kind].style, ...overrides?.style } };
}

export function createStarterProject(template: "acme" | "blank" | "saas"): WebsiteProject {
  if (template === "blank") {
    return {
      id: crypto.randomUUID(),
      name: "Blank Site",
      template: "blank",
      aiInstructions: "Keep the layout clean and accessible.",
      tokens: { primary: "#2563eb", bg: "#ffffff", text: "#171717", font: "Inter, system-ui, sans-serif" },
      pages: [{ id: "home", name: "Home", slug: "index.html", nodes: [makeNode("section", { children: [makeNode("heading", { text: "Untitled Page" })] })] }],
    };
  }
  if (template === "saas") {
    return {
      id: crypto.randomUUID(),
      name: "SaaS Launch",
      template: "saas",
      aiInstructions: "Modern SaaS aesthetic with clear CTAs.",
      tokens: { primary: "#2563eb", bg: "#ffffff", text: "#171717", font: "Inter, system-ui, sans-serif" },
      pages: [
        {
          id: "home",
          name: "Home",
          slug: "index.html",
          nodes: [
            makeNode("section", {
              style: { padding: "64px 24px", background: "#f7f7f8", textAlign: "center" },
              children: [
                makeNode("heading", { text: "Ship software faster.", style: { fontSize: "48px", textAlign: "center" } }),
                makeNode("paragraph", { text: "An integrated workspace for modern teams.", style: { textAlign: "center" } }),
                makeNode("button", { text: "Start Free Trial" }),
              ],
            }),
          ],
        },
      ],
    };
  }
  return {
    id: crypto.randomUUID(),
    name: "Acme Studio",
    template: "acme",
    aiInstructions: "Minimalist architecture studio aesthetic.",
    tokens: { primary: "#171717", bg: "#f5f4f0", text: "#171717", font: "Inter, system-ui, sans-serif" },
    pages: [
      {
        id: "home",
        name: "Home",
        slug: "index.html",
        nodes: [
          makeNode("section", {
            style: { padding: "48px 32px", background: "#e6e8e3" },
            children: [
              makeNode("heading", { text: "Spaces that inspire.", style: { fontSize: "48px", fontWeight: "600" } }),
              makeNode("paragraph", { text: "Architecture for modern living." }),
              makeNode("button", { text: "Explore projects", style: { background: "#171717" } }),
            ],
          }),
          makeNode("section", {
            style: { padding: "40px 32px", background: "#ffffff" },
            children: [
              makeNode("heading", { text: "Selected projects", style: { fontSize: "24px" } }),
              makeNode("grid", {
                style: { columns: 3, padding: "16px 0" },
                mobileStyle: { columns: 1 },
                children: [
                  makeNode("container", { style: { background: "#f0f0f1", padding: "24px", borderRadius: "8px" }, children: [makeNode("paragraph", { text: "The Courtyard" })] }),
                  makeNode("container", { style: { background: "#f0f0f1", padding: "24px", borderRadius: "8px" }, children: [makeNode("paragraph", { text: "North House" })] }),
                  makeNode("container", { style: { background: "#f0f0f1", padding: "24px", borderRadius: "8px" }, children: [makeNode("paragraph", { text: "Studio No. 4" })] }),
                ],
              }),
            ],
          }),
        ],
      },
      {
        id: "about",
        name: "About",
        slug: "about.html",
        nodes: [
          makeNode("section", {
            children: [
              makeNode("heading", { text: "About Acme Studio" }),
              makeNode("paragraph", { text: "Founded in 2020 to design timeless, sustainable spaces." }),
            ],
          }),
        ],
      },
    ],
  };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function sanitizeUrl(url?: string): string {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return "#";
  if (/^(https?:\/\/|#|\/)/i.test(trimmed) || /^(?:\.\.\/)*[\da-z_-]+(?:\/[\da-z_-]+)*\.html(?:[?#][\da-z%_=?&-]*)?$/i.test(trimmed)) return escapeHtml(trimmed);
  return "#";
}

function nodeClass(id: string) { return "ws-node-" + Array.from(id, c => c.codePointAt(0)!.toString(16)).join("-"); }
function mobileRule(node: SiteNode): string {
  const s = node.mobileStyle ?? {};
  const properties: Array<[string, string | undefined]> = [
    ["font-size", s.fontSize], ["font-weight", s.fontWeight], ["color", s.color], ["background", s.background],
    ["padding", s.padding], ["text-align", s.textAlign], ["border-radius", s.borderRadius],
    ["width", s.width], ["min-height", s.minHeight],
    ["grid-template-columns", node.kind === "grid" ? `repeat(${s.columns ?? 1},minmax(0,1fr))` : undefined],
  ];
  const rules = properties.filter(([,v]) => v && !/[;{}<>\\]/.test(v)).map(([k,v]) => `${k}:${v}!important`).join(";");
  return (rules ? `.${nodeClass(node.id)}{${rules}}
` : "") + (node.children ?? []).map(mobileRule).join("");
}
function renderNodeHtml(node: SiteNode): string {
  const s = node.style;
  const css = [
    s.fontSize ? `font-size:${s.fontSize}` : "",
    s.fontWeight ? `font-weight:${s.fontWeight}` : "",
    s.color ? `color:${s.color}` : "",
    s.background ? `background:${node.kind === "button" && s.background === "#2563eb" ? "var(--site-primary)" : s.background}` : "",
    s.padding ? `padding:${s.padding}` : "",
    s.textAlign ? `text-align:${s.textAlign}` : "",
    s.borderRadius ? `border-radius:${s.borderRadius}` : "",
    s.width ? `width:${s.width}` : "",
    s.minHeight ? `min-height:${s.minHeight}` : "",
  ]
    .filter(Boolean)
    .join(";");

  const kids = (node.children ?? []).map(renderNodeHtml).join("\n");
  if (node.kind === "section") return `<section class="${nodeClass(node.id)}" style="${css}">${kids}</section>`;
  if (node.kind === "container") return `<div class="${nodeClass(node.id)}" style="${css}">${kids}</div>`;
  if (node.kind === "grid") {
    return `<div class="ws-grid ${nodeClass(node.id)}" style="display:grid;grid-template-columns:repeat(${s.columns ?? 2},minmax(0,1fr));gap:16px;${css}">${kids}</div>`;
  }
  if (node.kind === "heading") return `<h1 class="${nodeClass(node.id)}" style="margin:0 0 12px;${css}">${escapeHtml(node.text ?? "")}</h1>`;
  if (node.kind === "paragraph") return `<p class="${nodeClass(node.id)}" style="margin:0 0 12px;line-height:1.6;${css}">${escapeHtml(node.text ?? "")}</p>`;
  if (node.kind === "button") return `<a class="${nodeClass(node.id)}" href="${sanitizeUrl(node.href)}" style="display:inline-block;text-decoration:none;${css}">${escapeHtml(node.text ?? "Button")}</a>`;
  if (node.kind === "image") return `<img class="${nodeClass(node.id)}" src="${sanitizeUrl(node.src)}" alt="" style="max-width:100%;height:auto;${css}" />`;
  return `<hr style="border:none;border-top:1px solid #e2e2e5;margin:16px 0" />`;
}

export function compilePageHtml(project: WebsiteProject, page: SitePage): string {
  const currentDirectories = page.slug.split("/").slice(0, -1);
  const navLinks = project.pages
    .map((p) => {
      const targetParts = p.slug.split("/");
      let common = 0;
      while (common < currentDirectories.length && common < targetParts.length - 1 && currentDirectories[common] === targetParts[common]) common += 1;
      const href = `${"../".repeat(currentDirectories.length - common)}${targetParts.slice(common).join("/")}`;
      return `<a href="${sanitizeUrl(href)}" style="color:inherit;text-decoration:none;font-size:14px">${escapeHtml(p.name)}</a>`;
    })
    .join("");
  const body = page.nodes.map(renderNodeHtml).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(page.name)} — ${escapeHtml(project.name)}</title>
<style>
  body { --site-primary: ${project.tokens.primary}; margin: 0; font-family: ${project.tokens.font}; background: ${project.tokens.bg}; color: ${project.tokens.text}; }
  .ws-site-header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px 20px; padding:16px 32px; border-bottom:1px solid #e2e2e5; background:#ffffff; }
  .ws-site-header nav { display:flex; flex-wrap:wrap; gap:8px 16px; }
  @media (max-width: 768px) { ${page.nodes.map(mobileRule).join("\n")} }
</style>
</head>
<body>
  <header class="ws-site-header">
    <strong>${escapeHtml(project.name)}</strong>
    <nav>${navLinks}</nav>
  </header>
  ${body}
</body>
</html>`;
}

export type WebsiteDropPosition = "before" | "inside" | "after" | "root";

export function moveWebsiteNode(nodes: SiteNode[], sourceId: string, targetId: string | null, position: WebsiteDropPosition): SiteNode[] {
  const find = (items: SiteNode[], id: string): SiteNode | undefined => {
    for (const item of items) {
      if (item.id === id) return item;
      const child = find(item.children ?? [], id);
      if (child) return child;
    }
  };
  const source = find(nodes, sourceId);
  if (!source || (position !== "root" && (!targetId || targetId === sourceId || find(source.children ?? [], targetId)))) return nodes;
  const target = targetId ? find(nodes, targetId) : undefined;
  if (position !== "root" && (!target || (position === "inside" && !["section", "container", "grid"].includes(target.kind)))) return nodes;
  const remove = (items: SiteNode[]): SiteNode[] => items.filter(item => item.id !== sourceId).map(item => item.children ? { ...item, children: remove(item.children) } : item);
  const remaining = remove(nodes);
  if (position === "root") return [...remaining, source];
  const insert = (items: SiteNode[]): SiteNode[] => items.flatMap(item => {
    if (item.id === targetId) {
      if (position === "inside") return [{ ...item, children: [...(item.children ?? []), source] }];
      return position === "before" ? [source, item] : [item, source];
    }
    return [item.children ? { ...item, children: insert(item.children) } : item];
  });
  return insert(remaining);
}
