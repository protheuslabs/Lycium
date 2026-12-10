import { renderSVG, encode } from "uqr";

export type QrMode = "url" | "wifi" | "email";
export type QrEccLevel = "L" | "M" | "Q" | "H";
export type WifiSecurity = "WPA" | "WEP" | "nopass";

export type QrInput = {
  mode: QrMode;
  text: string;
  ssid?: string;
  password?: string;
  wifiSecurity?: WifiSecurity;
  hiddenWifi?: boolean;
  emailAddress?: string;
  emailSubject?: string;
};

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function buildQrPayload(input: QrInput): string {
  if (input.mode === "wifi") {
    const ssid = (input.ssid ?? "").trim();
    if (!ssid) throw new Error("Enter a Wi-Fi network name (SSID).");
    const sec = input.wifiSecurity ?? "WPA";
    const pass = sec === "nopass" ? "" : input.password ?? "";
    return `WIFI:T:${sec};S:${escapeWifiField(ssid)};P:${escapeWifiField(pass)};H:${input.hiddenWifi ? "true" : "false"};;`;
  }
  if (input.mode === "email") {
    const addr = (input.emailAddress ?? "").trim();
    if (!addr) throw new Error("Enter a recipient email address.");
    const subj = (input.emailSubject ?? "").trim();
    return subj ? `mailto:${addr}?subject=${encodeURIComponent(subj)}` : `mailto:${addr}`;
  }
  const clean = input.text.trim();
  if (!clean) throw new Error("Enter a URL or text to encode.");
  return clean;
}

export function generateQrArtifacts(
  payload: string,
  options: { ecc?: QrEccLevel; fgColor?: string; bgColor?: string; border?: number } = {},
) {
  const ecc = options.ecc ?? "M";
  const blackColor = options.fgColor ?? "#0f172a";
  const whiteColor = options.bgColor ?? "#ffffff";
  const border = options.border ?? 2;
  const encoded = encode(payload, { ecc, border });
  const svg = renderSVG(payload, { ecc, border, pixelSize: 10, blackColor, whiteColor });
  return { payload, size: encoded.size, version: encoded.version, svg, matrix: encoded.data };
}
