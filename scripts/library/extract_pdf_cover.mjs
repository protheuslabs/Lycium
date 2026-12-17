#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile, rename, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const USAGE = `Usage:
  node scripts/library/extract_pdf_cover.mjs \\
    --manifest <Lycium import manifest.json> --publication <id> --edition <id> \\
    --pdf <original edition PDF> --rights-evidence <URL> --rights-note <review note> \\
    --license <name> --attribution <credit> [--license-url <URL>] [--page <1-based page>] [--output <path>]

Renders a bounded JPEG cover from an exact-edition PDF page using Poppler's pdftoppm,
adds the cover asset to the selected import manifest, and sets publication.coverAssetId.
The caller is responsible for reviewing cover-specific rights before running this command.
`;

export function parseArgs(argv) {
  const options = { page: "1" };
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (key === "--help" || key === "-h") return { help: true };
    if (!key.startsWith("--")) throw new Error(`Unexpected argument: ${key}`);
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`Missing value for ${key}`);
    options[key.slice(2)] = value;
    index += 1;
  }
  for (const key of ["manifest", "publication", "edition", "pdf", "rights-evidence", "rights-note", "license", "attribution"]) {
    if (!options[key]?.trim()) throw new Error(`Missing required option --${key}`);
  }
  options.page = Number(options.page);
  if (!Number.isSafeInteger(options.page) || options.page < 1) throw new Error("--page must be a positive 1-based integer.");
  return options;
}

export function createCoverAsset({ publication, edition, page, coverPath, coverSha256, sourcePdfSha256, rightsEvidence, rightsNote, licenseName, licenseUrl, attribution }) {
  const assetId = `cover-${edition.id}`;
  const license = {
    identifier: licenseName.trim(),
    name: licenseName.trim(),
    ...(licenseUrl ? { url: licenseUrl.trim() } : {}),
    attribution: attribution.trim(),
    evidenceUrl: rightsEvidence.trim(),
    evidenceType: "Cover-specific rights review",
  };
  return {
    assetId,
    asset: {
      id: assetId,
      path: path.relative(ROOT, coverPath),
      mediaType: "image/jpeg",
      sha256: coverSha256,
      alt: `Cover of ${publication.title}`,
      caption: `Authentic cover rendered from page ${page} of edition ${edition.version}; source PDF SHA-256 ${sourcePdfSha256}. ${rightsNote.trim()}`,
      attribution: attribution.trim(),
      license,
    },
  };
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "ignore" });
    child.once("error", reject);
    child.once("close", (code) => code === 0 ? resolve() : reject(new Error(`${command} exited with status ${code}.`)));
  });
}

async function sha256(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

async function enrich(options) {
  const manifestPath = path.resolve(options.manifest);
  const pdfPath = path.resolve(options.pdf);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const publication = manifest.publications?.find((item) => item.id === options.publication);
  const edition = manifest.editions?.find((item) => item.id === options.edition && item.publicationId === options.publication);
  if (!publication || !edition) throw new Error("The manifest must contain the exact publication and its edition.");
  if (publication.coverAssetId && publication.coverAssetId !== `cover-${edition.id}`) throw new Error(`Publication already references cover asset ${publication.coverAssetId}; refusing to replace it implicitly.`);
  const assetId = `cover-${edition.id}`;
  if ((edition.assets ?? []).some((asset) => asset.id !== assetId && asset.id === publication.coverAssetId)) throw new Error("The target cover asset ID conflicts with an existing edition asset.");
  const pdfBytes = await readFile(pdfPath);
  if (pdfBytes.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error("Input is not a PDF document.");
  const sourcePdfSha256 = createHash("sha256").update(pdfBytes).digest("hex");

    const outputPath = options.output
      ? path.resolve(options.output)
      : path.join(ROOT, "apps/lycium-web/public/library-covers", `${assetId}.jpg`);
    const outputDirectory = path.dirname(outputPath);
  await mkdir(outputDirectory, { recursive: true });
  const temporaryPrefix = path.join(outputDirectory, `.${assetId}-${process.pid}`);
  const temporaryPath = `${temporaryPrefix}.jpg`;
  try {
    await run("pdftoppm", ["-f", String(options.page), "-l", String(options.page), "-singlefile", "-jpeg", "-jpegopt", "quality=86,optimize=y,progressive=y", "-scale-to", "1800", pdfPath, temporaryPrefix]);
    const imageBytes = await readFile(temporaryPath);
    if (imageBytes.subarray(0, 3).toString("hex") !== "ffd8ff") throw new Error("Poppler did not produce a valid JPEG image.");
    const coverSha256 = createHash("sha256").update(imageBytes).digest("hex");
    const { asset } = createCoverAsset({
      publication, edition, page: options.page, coverPath: outputPath, coverSha256, sourcePdfSha256,
      rightsEvidence: options["rights-evidence"], rightsNote: options["rights-note"],
      licenseName: options.license, licenseUrl: options["license-url"], attribution: options.attribution,
    });
    await rename(temporaryPath, outputPath);
    const assets = edition.assets ??= [];
    const existing = assets.findIndex((item) => item.id === asset.id);
    if (existing >= 0) assets.splice(existing, 1, asset);
    else assets.push(asset);
    publication.coverAssetId = asset.id;
    const tempManifest = `${manifestPath}.${process.pid}.tmp`;
    try {
      await writeFile(tempManifest, `${JSON.stringify(manifest, null, 2)}\n`, { flag: "wx" });
      await rename(tempManifest, manifestPath);
    } catch (error) {
      await rm(tempManifest, { force: true });
      throw error;
    }
    return { publicationId: publication.id, editionId: edition.id, assetId: asset.id, outputPath, coverSha256, sourcePdfSha256, sizeBytes: imageBytes.length };
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) process.stdout.write(USAGE);
    else process.stdout.write(`${JSON.stringify(await enrich(options), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n\n${USAGE}`);
    process.exitCode = 1;
  }
}
