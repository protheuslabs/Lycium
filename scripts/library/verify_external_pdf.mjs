#!/usr/bin/env node

const DEFAULT_ORIGIN = "https://protheuslabs.github.io";
const MAX_REDIRECTS = 5;
const MAX_RETRIES = 2;
const RETRY_BASE_MS = 300;
const PROVIDER_COOLDOWN_MS = 150;
const providerLastRequest = new Map();

function isAuthorizedPublicHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      !["localhost", "127.0.0.1", "::1"].includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

async function waitForProvider(url) {
  const hostname = new URL(url).hostname;
  const elapsed = Date.now() - (providerLastRequest.get(hostname) ?? 0);
  if (elapsed < PROVIDER_COOLDOWN_MS) await new Promise((resolve) => setTimeout(resolve, PROVIDER_COOLDOWN_MS - elapsed));
  providerLastRequest.set(hostname, Date.now());
}

async function boundedRequest(url, { origin, timeoutMs, range, fetchImpl }) {
  let nextUrl = url;
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
    if (!isAuthorizedPublicHttpsUrl(nextUrl)) throw new Error("Redirect target must be a public HTTPS URL.");
    let response;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
      await waitForProvider(nextUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        // Match an ordinary browser PDF request: some public publishers reject
        // Node's default `undici` user-agent even though browser delivery works.
        const headers = {
          Origin: origin,
          Accept: "application/pdf,application/octet-stream;q=0.9,*/*;q=0.8",
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        };
        if (range) headers.Range = range;
        response = await fetchImpl(nextUrl, {
          redirect: "manual",
          headers,
          signal: controller.signal,
        });
      } catch (error) {
        if (attempt === MAX_RETRIES) throw error;
        await new Promise((resolve) => setTimeout(resolve, RETRY_BASE_MS * (2 ** attempt)));
        continue;
      } finally {
        clearTimeout(timer);
      }
      if ([429, 500, 502, 503, 504].includes(response.status) && attempt < MAX_RETRIES) {
        response.body?.cancel().catch(() => {});
        const retryAfter = Number(response.headers.get("retry-after"));
        await new Promise((resolve) => setTimeout(resolve, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : RETRY_BASE_MS * (2 ** attempt)));
        continue;
      }
      break;
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      response.body?.cancel().catch(() => {});
      if (!location) throw new Error("Redirect response did not include Location.");
      nextUrl = new URL(location, nextUrl).href;
      continue;
    }
    return response;
  }
  throw new Error("PDF endpoint exceeded the redirect limit.");
}

function parseContentRange(value) {
  const match = /^bytes (\d+)-(\d+)\/(\d+|\*)$/i.exec(value ?? "");
  if (!match) return null;
  return { start: Number(match[1]), end: Number(match[2]), total: match[3] === "*" ? null : Number(match[3]) };
}

async function readAtMost(response, maxBytes) {
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (size < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      const remaining = maxBytes - size;
      const chunk = value.subarray(0, remaining);
      chunks.push(chunk);
      size += chunk.byteLength;
      if (chunk.byteLength !== value.byteLength || size >= maxBytes) {
        await reader.cancel();
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

export async function verifyExternalPdfUrl(url, {
  origin = DEFAULT_ORIGIN,
  timeoutMs = 12000,
  requestedStart = 0,
  requestedEnd = 1023,
  requestRange = true,
  fetchImpl = fetch,
} = {}) {
  if (!isAuthorizedPublicHttpsUrl(url)) {
    return { url, classification: "incompatible", reason: "URL must be a public HTTPS endpoint." };
  }
  if (!isAuthorizedPublicHttpsUrl(origin)) {
    return { url, classification: "incompatible", reason: "Verification origin must be a public HTTPS origin." };
  }

  const range = requestRange ? `bytes=${requestedStart}-${requestedEnd}` : null;
  try {
    const response = await boundedRequest(url, { origin: new URL(origin).origin, timeoutMs, range, fetchImpl });
    const status = response.status;
    const finalUrl = response.url || url;
    const contentType = response.headers.get("content-type") || "";
    const allowOrigin = response.headers.get("access-control-allow-origin") || "";
    const exposeHeaders = (response.headers.get("access-control-expose-headers") || "").toLowerCase().split(",").map((item) => item.trim());
    const acceptRanges = response.headers.get("accept-ranges") || "";
    const contentRangeHeader = response.headers.get("content-range");
    const contentLength = Number(response.headers.get("content-length")) || null;
    const corsAllowed = allowOrigin === "*" || allowOrigin.toLowerCase() === new URL(origin).origin.toLowerCase();
    const contentRangeExposed = exposeHeaders.includes("*") || exposeHeaders.includes("content-range");
    const bytes = await readAtMost(response, requestedEnd - requestedStart + 1);
    const validPdf = new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-";
    const parsedRange = parseContentRange(contentRangeHeader);
    const exactRange = requestRange && status === 206 && parsedRange?.start === requestedStart &&
      parsedRange.end === requestedStart + bytes.byteLength - 1 && bytes.byteLength > 0;
    const validPartial = exactRange && bytes.byteLength <= requestedEnd - requestedStart + 1;

    if (status === 429 || status >= 500) return { url, finalUrl, status, classification: "temporarily_unavailable", reason: `HTTP ${status}` };
    if (status !== 200 && status !== 206) return { url, finalUrl, status, classification: "incompatible", reason: `HTTP ${status}` };
    if (!requestRange && status !== 200) return { url, finalUrl, status, classification: "incompatible", reason: "A request without Range did not return a complete HTTP 200 response." };
    if (!validPdf) return { url, finalUrl, status, contentType, classification: "incompatible", reason: "The requested bytes do not begin with a PDF signature." };
    if (!corsAllowed) return {
      url, finalUrl, status, contentType, requestedRange: range, returnedBytes: bytes.byteLength,
      totalBytes: parsedRange?.total ?? contentLength, allowOrigin, acceptRangesAdvertised: /\bbytes\b/i.test(acceptRanges),
      contentRange: contentRangeHeader, contentRangeExposed, corsExposedResponseHeaders: exposeHeaders,
      rangeObserved: Boolean(validPartial), browserRenderingVerified: false,
      classification: "external_link_only", reason: "CORS does not permit the deployed Lycium origin.",
    };
    if (status === 206 && !validPartial) return { url, finalUrl, status, contentRange: contentRangeHeader, returnedBytes: bytes.byteLength, classification: "incompatible", reason: "Partial response does not match the requested byte range." };

    return {
      url,
      finalUrl,
      status,
      contentType,
      requestedRange: range,
      returnedBytes: bytes.byteLength,
      totalBytes: parsedRange?.total ?? (status === 200 ? contentLength : null),
      allowOrigin,
      acceptRangesAdvertised: /\bbytes\b/i.test(acceptRanges),
      contentRange: contentRangeHeader,
      contentRangeExposed,
      corsExposedResponseHeaders: exposeHeaders,
      rangeObserved: Boolean(validPartial),
      classification: validPartial ? "external_range" : "external_full",
      browserRenderingVerified: false,
    };
  } catch (error) {
    return {
      url,
      classification: error?.name === "AbortError" ? "temporarily_unavailable" : "incompatible",
      reason: error instanceof Error ? error.message : "Network error",
    };
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const target = process.argv[2];
  if (!target) { console.error("Usage: node scripts/library/verify_external_pdf.mjs <https-pdf-url>"); process.exit(1); }
  console.log(JSON.stringify(await verifyExternalPdfUrl(target), null, 2));
}
