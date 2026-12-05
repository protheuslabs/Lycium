import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

const repoRoot = process.cwd();
const outDir = path.resolve(repoRoot, process.argv[2] ?? "apps/lycium-web/out");
const basePath = normalizeBasePath(process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium");
const publicSchemaRoot = "https://protheuslabs.github.io/Lycium/schemas/";
const toolsAppRoot = path.join(repoRoot, "apps/lycium-web/src/app/tools");
const toolsDirectorySource = path.join(repoRoot, "apps/lycium-web/src/components/Tools/ToolsPage.tsx");
const utilityRegistrySource = path.join(repoRoot, "apps/lycium-web/src/components/Utilities/utilityRegistry.tsx");
const embedRegistrySource = path.join(repoRoot, "apps/lycium-web/src/components/Embedding/embedProtocol.ts");
const requiredSchemas = [
  "lycium-course.schema.json",
  "lycium-program.schema.json",
  "lycium-curriculum-benchmark.schema.json",
  "lycium-assessment-v1.schema.json",
];

const siteRoots = uniquePaths([
  basePath ? path.join(outDir, basePath.slice(1)) : outDir,
  outDir,
]).filter((candidate) => existsSync(candidate));

const failures = [];

if (!existsSync(outDir)) {
  failures.push(`Static export directory is missing: ${relative(outDir)}`);
}

if (siteRoots.length === 0) {
  failures.push(`No static site root found for base path ${basePath || "/"}.`);
}

const matchingRoot = siteRoots.find((siteRoot) => routeExists(siteRoot, "catalog"));

if (!matchingRoot) {
  failures.push(`Catalog route is missing: ${basePath}/catalog`);
}
if (matchingRoot && !routeExists(matchingRoot, "catalog/institutions")) {
  failures.push(`Academic Directory route is missing: ${basePath}/catalog/institutions`);
}
if (matchingRoot && !routeExists(matchingRoot, "courses/hosted")) {
  failures.push(`Hosted course reader route is missing: ${basePath}/courses/hosted`);
}

const routeRoot = matchingRoot ?? siteRoots[0] ?? outDir;
verifyLocalLibraryData(routeRoot, failures);
if (!routeExists(routeRoot, "library")) failures.push(`Library route is missing: ${basePath}/library`);
else if (!readRouteHtml(routeRoot, "library").includes(`href="${basePath}/library/"`)) failures.push(`Primary navigation does not link to the exported Library route: ${basePath}/library/`);
const htmlRoutes = existsSync(routeRoot) ? collectHtmlRoutes(routeRoot) : [];
const courseRoute = htmlRoutes.find(isCourseRoute);
const unitRoute = htmlRoutes.find(isCourseUnitRoute);
const expectedBuildSha = process.env.NEXT_PUBLIC_LYCIUM_BUILD_SHA?.trim();

if (!courseRoute) {
  failures.push("No exported course route found under /courses/[courseSlug].");
}

if (!unitRoute) {
  failures.push("No exported course unit route found under /courses/[courseSlug]/units/[unitSlug].");
}

const toolRoutes = existsSync(toolsAppRoot) ? collectToolPageRoutes(toolsAppRoot) : [];
for (const route of toolRoutes) {
  if (!routeExists(routeRoot, route)) failures.push(`Tool route is missing from the static export: ${basePath}/${route}`);
}

const utilityIds = existsSync(utilityRegistrySource) ? collectUtilityIds(readFileSync(utilityRegistrySource, "utf8")) : [];
if (utilityIds.length === 0) failures.push("No standalone utilities were found in the shared utility registry.");
for (const utilityId of utilityIds) {
  const route = `utilities/${utilityId}`;
  if (!routeExists(routeRoot, route)) failures.push(`Standalone utility route is missing from the static export: ${basePath}/${route}`);
}

const embedApplicationIds = existsSync(embedRegistrySource) ? collectEmbedApplicationIds(readFileSync(embedRegistrySource, "utf8")) : [];
if (embedApplicationIds.length === 0) failures.push("No embeddable native applications were found in the shared embedding registry.");
for (const applicationId of embedApplicationIds) {
  const route = `embed/${applicationId}`;
  if (!routeExists(routeRoot, route)) failures.push(`Native embed route is missing from the static export: ${basePath}/${route}`);
}

if (!routeExists(routeRoot, "tools")) {
  failures.push(`Tools directory is missing: ${basePath}/tools`);
} else if (existsSync(toolsDirectorySource)) {
  const toolsHtml = readRouteHtml(routeRoot, "tools");
  const directoryRoutes = collectToolsDirectoryLinks(readFileSync(toolsDirectorySource, "utf8"));
  for (const route of directoryRoutes) {
    const expectedHref = `${basePath}/${route}/`;
    if (!toolsHtml.includes(`href="${expectedHref}"`)) failures.push(`Tools directory does not link to exported route: ${expectedHref}`);
    if (!routeExists(routeRoot, route)) failures.push(`Tools directory links to a missing export: ${expectedHref}`);
  }
  for (const utilityId of utilityIds) {
    const expectedHref = `${basePath}/utilities/${utilityId}/`;
    if (!toolsHtml.includes(`href="${expectedHref}"`)) failures.push(`Tools directory does not link to standalone utility: ${expectedHref}`);
  }
}
if (!routeExists(routeRoot, "assessments")) failures.push(`Standalone Assessments route is missing: ${basePath}/assessments`);

if (expectedBuildSha) {
  const homeHtml = readRouteHtml(routeRoot, "");
  if (!homeHtml.includes(`name="lycium-build-sha" content="${expectedBuildSha}"`)) failures.push(`Build identifier does not match expected commit SHA ${expectedBuildSha}.`);
}

for (const schemaFile of requiredSchemas) {
  const schemaPath = path.join(routeRoot, "schemas", schemaFile);
  if (!existsSync(schemaPath)) {
    failures.push(`Public schema is missing: ${basePath}/schemas/${schemaFile}`);
    continue;
  }

  const schema = JSON.parse(readFileSync(schemaPath, "utf8"));
  if (schema.$id !== `${publicSchemaRoot}${schemaFile}`) {
    failures.push(`Public schema $id is not rooted at GitHub Pages: ${schemaFile}`);
  }
}

if (process.env.LYCIUM_REQUIRE_404 === "1" && !existsSync(path.join(outDir, "404.html"))) {
  failures.push("GitHub Pages fallback 404.html is missing.");
}

if (failures.length > 0) {
  console.error("GitHub Pages export verification failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("GitHub Pages export verification passed:");
console.log(`- catalog: ${basePath}/catalog`);
console.log(`- Academic Directory: ${basePath}/catalog/institutions`);
console.log(`- hosted course reader: ${basePath}/courses/hosted (courseId query routing)`);
console.log(`- library: ${basePath}/library`);
console.log(`- standalone Assessments: ${basePath}/assessments`);
console.log("- library content: Lycium-hosted manifest, full-text index, and section shards");
console.log(`- course: ${basePath}/${courseRoute}`);
console.log(`- unit: ${basePath}/${unitRoute}`);
for (const route of toolRoutes) console.log(`- tool: ${basePath}/${route}`);
for (const utilityId of utilityIds) console.log(`- utility: ${basePath}/utilities/${utilityId}`);
for (const applicationId of embedApplicationIds) console.log(`- native embed: ${basePath}/embed/${applicationId}`);
if (expectedBuildSha) console.log(`- build: ${expectedBuildSha}`);
for (const schemaFile of requiredSchemas) {
  console.log(`- schema: ${basePath}/schemas/${schemaFile}`);
}

function normalizeBasePath(value) {
  if (!value || value === "/") {
    return "";
  }
  return `/${value.replace(/^\/+|\/+$/g, "")}`;
}

function verifyLocalLibraryData(siteRoot, errors) {
  const dataRoot = path.join(siteRoot, "library-data");
  const manifestPath = path.join(dataRoot, "manifest.json");
  if (!existsSync(manifestPath)) {
    errors.push(`Lycium-hosted Library manifest is missing: ${basePath}/library-data/manifest.json`);
    return;
  }
  let manifest;
  try { manifest = JSON.parse(readFileSync(manifestPath, "utf8")); }
  catch { errors.push("Lycium-hosted Library manifest is not valid JSON."); return; }
  if (!Array.isArray(manifest.publications) || manifest.publications.length === 0 || !Array.isArray(manifest.editions) || manifest.editions.length === 0) {
    errors.push("Lycium-hosted Library manifest has no publications or editions.");
    return;
  }
  for (const publication of manifest.publications) {
    for (const editionId of publication.editionIds ?? []) {
      const edition = manifest.editions.find(item => item.id === editionId);
      if (!edition || edition.publicationId !== publication.id) errors.push(`Library publication ${publication.id} references a missing or mismatched edition: ${editionId}`);
    }
  }
  for (const edition of manifest.editions) {
    if (!manifest.publications.some(publication => publication.id === edition.publicationId)) errors.push(`Library edition ${edition.id} references a missing publication: ${edition.publicationId}`);
  }
  let verifiedSections = 0;
  let verifiedAssets = 0;
  for (const edition of manifest.editions) {
    const assetMap = new Map((edition.assets ?? []).map(asset => [asset.path, asset]));
    const paths = [edition.path, edition.searchIndexPath, edition.originalDocumentPath, ...flattenNodes(edition.content).map(node => node.contentPath), ...assetMap.keys()].filter(Boolean);
    for (const relativePath of paths) {
      const safePath = path.resolve(dataRoot, relativePath);
      if (!safePath.startsWith(`${path.resolve(dataRoot)}${path.sep}`) || !existsSync(safePath)) {
        errors.push(`Library edition ${edition.id} references missing or unsafe local data: ${relativePath}`);
        continue;
      }
      if (relativePath === edition.path) {
        try {
          const editionFile = JSON.parse(readFileSync(safePath, "utf8"));
          if (editionFile.id !== edition.id || !Array.isArray(editionFile.content)) errors.push(`Library edition file is invalid: ${edition.id}`);
        } catch { errors.push(`Library edition file is not valid JSON: ${edition.id}`); }
      } else if (relativePath === edition.searchIndexPath) {
        try {
          const index = JSON.parse(readFileSync(safePath, "utf8"));
          if (!Array.isArray(index.passages) || index.passages.length !== edition.importReport.passageCount) errors.push(`Library search index does not match the edition report: ${edition.id}`);
          if (!index.passages.some(passage => typeof passage.text === "string" && passage.text.trim().length > 0)) errors.push(`Library search index has no nonempty text passages: ${edition.id}`);
          if (index.passages.some(passage => !passage.contentNodeId || !passage.stableAnchor || !passage.license?.identifier)) errors.push(`Library search index has passages without node, anchor, or license provenance: ${edition.id}`);
        } catch { errors.push(`Library search index is not valid JSON: ${edition.id}`); }
      } else if (assetMap.has(relativePath)) {
        const asset = assetMap.get(relativePath);
        const actualSha = createHash("sha256").update(readFileSync(safePath)).digest("hex");
        if (actualSha !== asset.sha256) errors.push(`Library asset checksum does not match the manifest: ${relativePath}`);
        verifiedAssets++;
      } else if (relativePath === edition.originalDocumentPath) {
        if (edition.sourceArtifactSha256) {
          const actualSha = createHash("sha256").update(readFileSync(safePath)).digest("hex");
          if (actualSha !== edition.sourceArtifactSha256) errors.push(`Library original document checksum does not match the source artifact: ${relativePath}`);
        }
      } else {
        try {
          const shard = JSON.parse(readFileSync(safePath, "utf8"));
          if (!Array.isArray(shard.blocks) || shard.blocks.length === 0) errors.push(`Library section shard is empty or invalid: ${relativePath}`);
          else verifiedSections++;
        } catch { errors.push(`Library section shard is not valid JSON: ${relativePath}`); }
      }
    }
  }
  if (verifiedSections === 0) errors.push("No locally hosted Library section shards were verified.");
  if (manifest.editions.some(edition => edition.assets?.length) && verifiedAssets === 0) errors.push("No Lycium-hosted Library assets were verified.");
  console.log(`- library assets: ${verifiedAssets} locally hosted and checksum-verified`);
}

function flattenNodes(nodes = []) {
  return nodes.flatMap(node => [node, ...flattenNodes(node.children ?? [])]);
}

function routeExists(siteRoot, route) {
  return existsSync(path.join(siteRoot, route, "index.html")) || existsSync(path.join(siteRoot, `${route}.html`));
}

function readRouteHtml(siteRoot, route) {
  const directoryIndex = path.join(siteRoot, route, "index.html");
  const flatHtml = path.join(siteRoot, `${route}.html`);
  return readFileSync(existsSync(directoryIndex) ? directoryIndex : flatHtml, "utf8");
}

function collectToolPageRoutes(root) {
  const routes = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const entryPath = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(entryPath);
      else if (entry.isFile() && entry.name === "page.tsx") {
        const relativeDirectory = path.relative(root, current).split(path.sep).filter(Boolean);
        routes.push(["tools", ...relativeDirectory].join("/"));
      }
    }
  }
  return routes.sort();
}

function collectToolsDirectoryLinks(source) {
  return [...source.matchAll(/href=["']\/(tools\/[^"'#?]+)["']/g)].map(match => match[1].replace(/\/$/, "")).sort();
}

function collectUtilityIds(source) {
  return [...new Set([...source.matchAll(/\{\s*id:\s*["']([^"']+)["']/g)].map(match => match[1]))].sort();
}

function collectEmbedApplicationIds(source) {
  const start = source.indexOf("export const EMBED_APPLICATIONS");
  const end = source.indexOf("};", start);
  if (start < 0 || end < 0) return [];
  return [...source.slice(start, end).matchAll(/^\s*["']?([a-z][a-z0-9-]*)["']?\s*:\s*\{\s*title:/gm)].map(match => match[1]);
}

function collectHtmlRoutes(siteRoot) {
  const routes = [];
  const stack = [siteRoot];

  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const entryPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(entryPath);
        continue;
      }
      if (entry.isFile() && entry.name === "index.html") {
        routes.push(toRoute(path.relative(siteRoot, entryPath)));
      }
    }
  }

  return routes.sort();
}

function isCourseRoute(route) {
  const parts = route.split("/");
  return parts.length === 3 && parts[0] === "courses" && parts[2] === "index.html";
}

function isCourseUnitRoute(route) {
  const parts = route.split("/");
  return parts.length === 5 && parts[0] === "courses" && parts[2] === "units" && parts[4] === "index.html";
}

function toRoute(filePath) {
  return filePath.split(path.sep).join("/");
}

function uniquePaths(paths) {
  return [...new Set(paths)];
}

function relative(filePath) {
  return path.relative(repoRoot, filePath) || ".";
}
