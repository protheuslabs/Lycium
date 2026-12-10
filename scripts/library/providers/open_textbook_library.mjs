import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyExternalPdfUrl } from "../verify_external_pdf.mjs";

export const OTL_API = "https://open.umn.edu/opentextbooks";
const DEFAULT_ORIGIN = "https://protheuslabs.github.io";

export function classifyOtlLicense(value = "") {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return "missing_license";
  if (/no.?derivs|\bnd\b/.test(normalized)) return "excluded_no_derivatives";
  if (/non.?commercial|\bnc\b/.test(normalized)) return "manual_noncommercial_review";
  if (/^(attribution|attribution-sharealike|free documentation license \(gnu\))$/.test(normalized)) {
    return "license_details_required";
  }
  return "manual_license_review";
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function authorsOf(book) {
  return (book.contributors ?? []).map((person) => {
    if (typeof person === "string") return person;
    return [person.first_name, person.middle_name, person.last_name].filter(Boolean).join(" ");
  }).filter(Boolean);
}

export function normalizeOtlBook(book) {
  const formats = (book.formats ?? []).map((format) => {
    const url = safeHttpsUrl(format.url);
    const isPdf = String(format.type ?? "").toLowerCase() === "pdf";
    let directPdf = false;
    if (url && isPdf) directPdf = new URL(url).pathname.toLowerCase().endsWith(".pdf");
    return { type: format.type ?? "unknown", url, delivery: isPdf ? (directPdf ? "probe_required" : "landing_page") : "not_pdf" };
  }).filter((format) => format.url);
  const subjectNames = (book.subjects ?? []).map((subject) => subject.name).filter(Boolean);
  return {
    provider: "open_textbook_library",
    providerId: String(book.id),
    stablePublicationId: `otl-${book.id}`,
    title: book.title,
    description: book.description ?? "",
    authors: authorsOf(book),
    publisher: (book.publishers ?? []).map((publisher) => publisher.name).filter(Boolean).join("; "),
    year: book.copyright_year ?? null,
    isbn: book.isbn13 ?? book.isbn10 ?? null,
    language: book.language ?? null,
    subjects: subjectNames,
    catalogUrl: `${OTL_API}/textbooks/${book.id}`,
    license: { name: book.license ?? null, evidenceUrl: `${OTL_API}/textbooks/${book.id}` },
    licenseReview: classifyOtlLicense(book.license),
    formats,
    externalDelivery: formats.some((format) => format.delivery === "probe_required") ? "probe_required" : "no_direct_pdf",
    importEligible: false,
    importBlockers: ["Exact license terms/version must be verified", "Direct PDF must pass the deployed-origin range and CORS probe"],
  };
}

async function getPage(page, { fetchImpl, retries, delayMs }) {
  const url = `${OTL_API}/textbooks.json?page=${page}`;
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetchImpl(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
      if (response.ok) {
        const body = await response.json();
        if (!Array.isArray(body.data)) throw new Error(`OTL page ${page} returned no data array.`);
        return body.data;
      }
      if (![429, 500, 502, 503, 504].includes(response.status) || attempt >= retries) {
        throw new Error(`OTL page ${page} failed with HTTP ${response.status}.`);
      }
    } catch (error) {
      if (attempt >= retries) throw error;
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, delayMs * (2 ** attempt)));
  }
}

export async function collectOtlCandidates({ limit = 100, fetchImpl = fetch, retries = 2, delayMs = 250 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 5000) throw new Error("limit must be an integer from 1 to 5000.");
  const records = [];
  for (let page = 1; records.length < limit; page += 1) {
    const items = await getPage(page, { fetchImpl, retries, delayMs });
    if (!items.length) break;
    records.push(...items);
    if (records.length < limit) await new Promise((resolveDelay) => setTimeout(resolveDelay, delayMs));
  }
  const candidates = records.slice(0, limit).map(normalizeOtlBook);
  return {
    schemaVersion: "lycium.otl-candidate-batch.v1",
    provider: OTL_API,
    fetchedAt: new Date().toISOString(),
    requestedCount: limit,
    receivedCount: candidates.length,
    candidates,
  };
}

export async function probeOtlCandidates(batch, { origin = DEFAULT_ORIGIN, verify = verifyExternalPdfUrl } = {}) {
  const results = [];
  for (const candidate of batch.candidates) {
    const direct = candidate.formats.filter((format) => format.delivery === "probe_required");
    const probes = [];
    for (const format of direct) {
      const rangeResult = await verify(format.url, { origin, requestRange: true });
      probes.push({ mode: "range", url: format.url, ...rangeResult, browserRenderingVerified: false });
      if (rangeResult.classification !== "external_range" || !rangeResult.contentRangeExposed) {
        const fullResult = await verify(format.url, { origin, requestRange: false });
        probes.push({ mode: "full", url: format.url, ...fullResult, browserRenderingVerified: false });
      }
    }
    const licenseClear = candidate.licenseVerified === true;
    const deliveryClear = probes.some((probe) =>
      (probe.classification === "external_range" && probe.contentRangeExposed) ||
      probe.classification === "external_full"
    );
    const blockers = [];
    if (!licenseClear) blockers.push(candidate.licenseReview === "license_details_required"
      ? "Exact license URL/version has not been independently verified"
      : candidate.licenseReview);
    if (!deliveryClear) blockers.push(probes.length ? "no direct PDF passed range plus CORS-exposure checks" : "no direct PDF URL listed");
    results.push({ ...candidate, probes, importEligible: licenseClear && deliveryClear, importBlockers: blockers });
  }
  return { ...batch, candidates: results, deliveryEvaluatedAt: new Date().toISOString(), importEligibleCount: results.filter((item) => item.importEligible).length };
}

async function main() {
  const args = process.argv.slice(2);
  const limit = Number(args.find((arg) => arg.startsWith("--limit="))?.split("=")[1] ?? 100);
  const output = args.find((arg) => arg.startsWith("--out="))?.split("=").slice(1).join("=") ?? "scripts/library/candidate-batches/otl-100.json";
  let batch = await collectOtlCandidates({ limit });
  if (args.includes("--verify")) batch = await probeOtlCandidates(batch);
  const outputPath = resolve(output);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(batch, null, 2)}\n`);
  const summary = batch.candidates.reduce((counts, item) => {
    counts[item.licenseReview] = (counts[item.licenseReview] ?? 0) + 1;
    counts.direct_pdf_records += item.formats.some((format) => format.delivery === "probe_required") ? 1 : 0;
    if (item.importEligible) counts.import_eligible += 1;
    return counts;
  }, { direct_pdf_records: 0, import_eligible: 0 });
  console.log(JSON.stringify({ output: outputPath, received: batch.receivedCount, summary }, null, 2));
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
