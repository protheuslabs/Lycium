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
  aiInstructions: string;
  tokens: {
    primary: string;
    bg: string;
    text: string;
    font: string;
  };
  pages: SitePage[];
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
      aiInstructions: "Keep the layout clean and accessible.",
      tokens: { primary: "#2563eb", bg: "#ffffff", text: "#171717", font: "Inter, system-ui, sans-serif" },
      pages: [{ id: "home", name: "Home", slug: "index.html", nodes: [makeNode("section", { children: [makeNode("heading", { text: "Untitled Page" })] })] }],
    };
  }
  if (template === "saas") {
    return {
      id: crypto.randomUUID(),
      name: "SaaS Launch",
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
  if (/^(https?:\/\/|#|\/|[a-z0-9-]+\.html)/i.test(trimmed)) return escapeHtml(trimmed);
  return "#";
}

function renderNodeHtml(node: SiteNode): string {
  const s = node.style;
  const css = [
    s.fontSize ? `font-size:${s.fontSize}` : "",
    s.fontWeight ? `font-weight:${s.fontWeight}` : "",
    s.color ? `color:${s.color}` : "",
    s.background ? `background:${s.background}` : "",
    s.padding ? `padding:${s.padding}` : "",
    s.textAlign ? `text-align:${s.textAlign}` : "",
    s.borderRadius ? `border-radius:${s.borderRadius}` : "",
    s.width ? `width:${s.width}` : "",
    s.minHeight ? `min-height:${s.minHeight}` : "",
  ]
    .filter(Boolean)
    .join(";");

  const kids = (node.children ?? []).map(renderNodeHtml).join("\n");
  if (node.kind === "section") return `<section style="${css}">${kids}</section>`;
  if (node.kind === "container") return `<div style="${css}">${kids}</div>`;
  if (node.kind === "grid") {
    return `<div class="ws-grid" style="display:grid;grid-template-columns:repeat(${s.columns ?? 2},minmax(0,1fr));gap:16px;${css}">${kids}</div>`;
  }
  if (node.kind === "heading") return `<h1 style="margin:0 0 12px;${css}">${escapeHtml(node.text ?? "")}</h1>`;
  if (node.kind === "paragraph") return `<p style="margin:0 0 12px;line-height:1.6;${css}">${escapeHtml(node.text ?? "")}</p>`;
  if (node.kind === "button") return `<a href="${sanitizeUrl(node.href)}" style="display:inline-block;text-decoration:none;${css}">${escapeHtml(node.text ?? "Button")}</a>`;
  if (node.kind === "image") return `<img src="${sanitizeUrl(node.src)}" alt="" style="max-width:100%;height:auto;${css}" />`;
  return `<hr style="border:none;border-top:1px solid #e2e2e5;margin:16px 0" />`;
}

export function compilePageHtml(project: WebsiteProject, page: SitePage): string {
  const navLinks = project.pages
    .map((p) => `<a href="${sanitizeUrl(p.slug)}" style="color:inherit;text-decoration:none;margin-left:16px;font-size:14px">${escapeHtml(p.name)}</a>`)
    .join("");
  const body = page.nodes.map(renderNodeHtml).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(page.name)} — ${escapeHtml(project.name)}</title>
<style>
  body { margin: 0; font-family: ${project.tokens.font}; background: ${project.tokens.bg}; color: ${project.tokens.text}; }
  @media (max-width: 768px) { .ws-grid { grid-template-columns: 1fr !important; } }
</style>
</head>
<body>
  <header style="display:flex;align-items:center;justify-content:space-between;padding:16px 32px;border-bottom:1px solid #e2e2e5;background:#ffffff">
    <strong>${escapeHtml(project.name)}</strong>
    <nav>${navLinks}</nav>
  </header>
  ${body}
</body>
</html>`;
}
