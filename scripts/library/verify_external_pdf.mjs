#!/usr/bin/env node

/**
 * Verifies an external HTTPS PDF URL for Lycium Library delivery.
 * Classifies as: external_range | external_full | external_link_only | temporarily_unavailable | incompatible
 */
export async function verifyExternalPdfUrl(url, { origin = "https://lycium.org", timeoutMs = 12000 } = {}) {
  if (typeof url !== "string" || !/^https:\/\//i.test(url)) {
    return { url, classification: "incompatible", reason: "URL must use https://" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        Origin: origin,
        Range: "bytes=0-1023",
      },
      signal: controller.signal,
    });

    const status = res.status;
    const finalUrl = res.url || url;
    const contentType = res.headers.get("content-type") || "";
    const acao = res.headers.get("access-control-allow-origin") || "";
    const acceptRanges = res.headers.get("accept-ranges") || "";
    const contentRange = res.headers.get("content-range") || "";
    const contentLength = Number(res.headers.get("content-length") || 0) || null;

    if (status >= 500 || status === 429) {
      return { url, finalUrl, status, classification: "temporarily_unavailable", reason: `HTTP ${status}` };
    }
    if (status !== 200 && status !== 206) {
      return { url, finalUrl, status, classification: "incompatible", reason: `HTTP ${status}` };
    }

    const buf = new Uint8Array(await res.arrayBuffer());
    const headerStr = new TextDecoder().decode(buf.slice(0, 5));
    const isPdf = headerStr === "%PDF-";
    if (!isPdf) {
      return { url, finalUrl, status, contentType, classification: "incompatible", reason: "Missing %PDF- signature" };
    }

    const corsOk = acao === "*" || acao.toLowerCase() === origin.toLowerCase();
    if (!corsOk) {
      return { url, finalUrl, status, contentType, acao, classification: "external_link_only", reason: "Missing CORS Access-Control-Allow-Origin" };
    }

    const rangeSupported = status === 206 || acceptRanges.toLowerCase() === "bytes" || Boolean(contentRange);
    const totalBytes = contentRange.includes("/") ? Number(contentRange.split("/")[1]) || contentLength : contentLength;

    return {
      url,
      finalUrl,
      status,
      contentType,
      totalBytes,
      acao,
      acceptRanges,
      contentRange,
      classification: rangeSupported ? "external_range" : "external_full",
    };
  } catch (err) {
    return {
      url,
      classification: "temporarily_unavailable",
      reason: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: node scripts/library/verify_external_pdf.mjs <https-pdf-url>");
    process.exit(1);
  }
  const result = await verifyExternalPdfUrl(target);
  console.log(JSON.stringify(result, null, 2));
}
