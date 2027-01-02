import { renderSVG, encode } from "uqr";

export type QrMode = "url" | "wifi" | "email";
export type QrEccLevel = "L" | "M" | "Q" | "H";
export type WifiSecurity = "WPA" | "WEP" | "nopass";

export type QrInput = {
  mode: QrMode;
  text: string;
  preserveTextWhitespace?: boolean;
  ssid?: string;
  password?: string;
  wifiSecurity?: WifiSecurity;
  hiddenWifi?: boolean;
  emailAddress?: string;
  emailSubject?: string;
  emailBody?: string;
};

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function buildQrPayload(input: QrInput): string {
  if (input.mode === "wifi") {
    const ssid = input.ssid ?? "";
    if (!ssid) throw new Error("Enter a Wi-Fi network name (SSID).");
    const sec = input.wifiSecurity ?? "WPA";
    const pass = sec === "nopass" ? "" : input.password ?? "";
    return `WIFI:T:${sec};S:${escapeWifiField(ssid)};P:${escapeWifiField(pass)};H:${input.hiddenWifi ? "true" : "false"};;`;
  }
  if (input.mode === "email") {
    const addr = (input.emailAddress ?? "").trim();
    if (!addr) throw new Error("Enter a recipient email address.");
    if (!/^[^\s@?,&#]+@[^\s@?,&#]+$/.test(addr)) throw new Error("Enter one valid recipient email address.");
    const [local, domain] = addr.split("@");
    const params = [];
    if (input.emailSubject?.trim()) params.push(`subject=${encodeURIComponent(input.emailSubject.trim())}`);
    if (input.emailBody) params.push(`body=${encodeURIComponent(input.emailBody.replace(/\r?\n/g, "\r\n"))}`);
    return `mailto:${encodeURIComponent(local!).replace(/%2B/gi, "+")}@${encodeURIComponent(domain!)}${params.length ? `?${params.join("&")}` : ""}`;
  }
  const clean = input.text.trim();
  if (!clean) throw new Error("Enter a URL or text to encode.");
  return input.preserveTextWhitespace ? input.text : clean;
}

export function generateQrArtifacts(
  payload: string,
  options: { ecc?: QrEccLevel; fgColor?: string; bgColor?: string; border?: number } = {},
) {
  const ecc = options.ecc ?? "M";
  const blackColor = options.fgColor ?? "#0f172a";
  const whiteColor = options.bgColor ?? "#ffffff";
  const border = options.border ?? 4;
  const encoded = encode(payload, { ecc, border });
  const svg = renderSVG(payload, { ecc, border, pixelSize: 10, blackColor, whiteColor });
  return { payload, size: encoded.size, version: encoded.version, svg, matrix: encoded.data };
}

/** Integer pixel modules preserve sharp edges and cap the export at 4096px. */
export function qrPngDimensions(modules: number, pixelsPerModule: number) {
  if (!Number.isSafeInteger(modules) || modules < 1 || !Number.isSafeInteger(pixelsPerModule) || pixelsPerModule < 1 || modules * pixelsPerModule > 4096) throw new Error("Choose a QR image size of at most 4096 pixels.");
  return modules * pixelsPerModule;
}
