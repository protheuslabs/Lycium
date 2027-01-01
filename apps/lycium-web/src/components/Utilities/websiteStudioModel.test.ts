import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { moveWebsiteNode, compilePageHtml, compileWebsiteArchive, createStarterProject, createUniquePageSlug, duplicateWebsitePage, resolveWebsiteNodeStyle, makeNode, parseWebsiteProject, serializeWebsiteProject } from "./websiteStudioModel";

describe("Website Studio project model and export", () => {
  it("creates distinct starter templates with stable page structure", () => {
    const blank = createStarterProject("blank");
    const saas = createStarterProject("saas");
    expect(blank.pages).toHaveLength(1);
    expect(blank.template).toBe("blank");
    expect(saas.template).toBe("saas");
    expect(saas.pages[0]?.nodes[0]?.children?.map((node) => node.kind)).toEqual(["heading", "paragraph", "button"]);
    expect(new Set([blank.id, saas.id]).size).toBe(2);
  });

  it("exports nested sections, site token colors, and escaped user content", () => {
    const project = createStarterProject("saas");
    project.name = "A & B <Studio>";
    project.tokens.primary = "#a21caf";
    const page = project.pages[0]!;
    page.nodes.push(makeNode("section", { children: [makeNode("heading", { text: "Nested <heading>" })] }));
    const output = compilePageHtml(project, page);
    expect(output).toContain("--site-primary: #a21caf");
    expect(output).toContain("background:var(--site-primary)");
    expect(output).toContain("A &amp; B &lt;Studio&gt;");
    expect(output).toContain("Nested &lt;heading&gt;");
    expect(output).toContain("href=\"#contact\"");
  });

  it("exports every page and an editable project in a portable site archive", () => {
    const project = createStarterProject("acme");
    const files = unzipSync(compileWebsiteArchive(project));
    expect(Object.keys(files).sort()).toEqual(["about.html", "index.html", "lycium-project.json"]);
    expect(strFromU8(files["about.html"]!)).toContain("About Acme Studio");
    expect(parseWebsiteProject(JSON.parse(strFromU8(files["lycium-project.json"]!))).pages).toHaveLength(2);
  });

  it("round-trips project JSON and rejects unsafe export paths", () => {
    const project = createStarterProject("acme");
    expect(parseWebsiteProject(JSON.parse(serializeWebsiteProject(project)))).toEqual(project);
    const unsafe = structuredClone(project);
    unsafe.pages[0]!.slug = "../outside.html";
    expect(() => parseWebsiteProject(unsafe)).toThrow("unsafe export path");
  });

  it("keeps nested page navigation relative to each exported page", () => {
    const project = createStarterProject("blank");
    project.pages[0]!.slug = "courses/chemistry/index.html";
    project.pages.push({ id: "catalog", name: "Catalog", slug: "catalog.html", nodes: [] });
    const html = compilePageHtml(project, project.pages[0]!);
    expect(html).toContain('href="../../catalog.html"');
  });

  it("creates unique safe slugs for repeated page names", () => {
    const project = createStarterProject("blank");
    expect(createUniquePageSlug("Course Catalog", project.pages)).toBe("course-catalog.html");
    project.pages.push({ id: "catalog", name: "Course Catalog", slug: "course-catalog.html", nodes: [] });
    expect(createUniquePageSlug("Course Catalog", project.pages)).toBe("course-catalog-2.html");
    expect(createUniquePageSlug("🔥", project.pages)).toBe("page.html");
  });
});

it("moves nested nodes between containers without allowing cycles", () => {
  const a = makeNode("section", { id: "a", children: [makeNode("paragraph", { id: "p" })] });
  const b = makeNode("container", { id: "b", children: [] });
  const nodes = [a, b];
  const moved = moveWebsiteNode(nodes, "p", "b", "inside");
  expect(moved[0]?.children).toEqual([]);
  expect(moved[1]?.children?.map(n => n.id)).toEqual(["p"]);
  expect(moveWebsiteNode(nodes, "a", "p", "after")).toBe(nodes);
  expect(moveWebsiteNode(nodes, "a", "p", "inside")).toBe(nodes);
  expect(moveWebsiteNode(moved, "p", null, "root").map(n => n.id)).toEqual(["a", "b", "p"]);
});

it("duplicates pages with unique paths and fresh recursive IDs", () => {
  const source = createStarterProject("acme");
  const original = source.pages[0]!;
  const once = duplicateWebsitePage(source, original.id);
  const twice = duplicateWebsitePage(once, original.id);
  const copy = twice.pages.at(-1)!;
  expect(copy.slug).toBe("home-copy-2.html");
  expect(copy.id).not.toBe(original.id);
  expect(copy.nodes[0]?.children?.[0]?.id).not.toBe(original.nodes[0]?.children?.[0]?.id);
  expect(copy.nodes[0]?.children?.[0]?.text).toBe(original.nodes[0]?.children?.[0]?.text);
  expect(parseWebsiteProject(twice)).toEqual(twice);
});
it("keeps explicit equal mobile grid columns and inherits cleared width/padding", () => {
  const grid = makeNode("grid", { style: { columns: 2, width: "280px", padding: "8px" }, mobileStyle: { columns: 2, width: "", padding: "" } });
  expect(resolveWebsiteNodeStyle(grid, true)).toEqual({ columns: 2, width: "280px", padding: "8px" });
  expect(resolveWebsiteNodeStyle({ ...grid, mobileStyle: undefined }, true).columns).toBe(1);
});
