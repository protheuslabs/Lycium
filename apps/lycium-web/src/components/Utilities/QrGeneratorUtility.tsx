"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { computeContrast, normalizeHex } from "./colorContrastModel";
import { buildQrPayload, generateQrArtifacts, type QrEccLevel, type QrMode, type WifiSecurity } from "./qrGeneratorModel";
import "./studentUtilities.css";
import "./qrGeneratorRefinements.css";

export function QrGeneratorUtility() {
  const [mode, setMode] = useState<QrMode>("url");
  const [text, setText] = useState("https://lycium.org");
  const [ssid, setSsid] = useState("Campus-Study");
  const [password, setPassword] = useState("");
  const [hiddenWifi, setHiddenWifi] = useState(false);
  const [wifiSecurity, setWifiSecurity] = useState<WifiSecurity>("WPA");
  const [emailAddress, setEmailAddress] = useState("club@campus.edu");
  const [emailSubject, setEmailSubject] = useState("Club Sign-Up");
  const [emailBody, setEmailBody] = useState("");
  const [ecc, setEcc] = useState<QrEccLevel>("M");
  const [fgColor, setFgColor] = useState("#0f172a");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [status, setStatus] = useState("");

  const safeFg = normalizeHex(fgColor) ?? "#0f172a";
  const safeBg = normalizeHex(bgColor) ?? "#ffffff";
  const contrast = useMemo(() => computeContrast(safeFg, safeBg), [safeFg, safeBg]);

  let qr: ReturnType<typeof generateQrArtifacts> | null = null;
  let error = "";
  try {
    const payload = buildQrPayload({ mode, text, ssid, password, wifiSecurity, hiddenWifi, emailAddress, emailSubject, emailBody });
    qr = generateQrArtifacts(payload, { ecc, fgColor: safeFg, bgColor: safeBg });
  } catch (err) {
    error = err instanceof Error ? err.message : "Could not encode QR data.";
  }

  const downloadSvg = () => {
    if (!qr) return;
    const blob = new Blob([qr.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lycium-qr.svg";
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Downloaded SVG QR code.");
  };

  const downloadPng = () => {
    if (!qr) return;
    const scale = 16;
    const canvas = document.createElement("canvas");
    canvas.width = qr.size * scale;
    canvas.height = qr.size * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = safeBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = safeFg;
    qr.matrix.forEach((row, y) => {
      row.forEach((dark, x) => {
        if (dark) ctx.fillRect(x * scale, y * scale, scale, scale);
      });
    });
    canvas.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "lycium-qr.png";
      a.click();
      URL.revokeObjectURL(url);
      setStatus(`Downloaded PNG QR code (${canvas.width}×${canvas.height}).`);
    }, "image/png");
  };

  return (
    <div className="utility-qr-studio">
      <div className="utility-qr-settings">
        <div className="utility-chip-row" role="group" aria-label="QR code payload type">
          <button type="button" className="utility-chip" aria-pressed={mode === "url"} onClick={() => setMode("url")}>URL / Text</button>
          <button type="button" className="utility-chip" aria-pressed={mode === "wifi"} onClick={() => setMode("wifi")}>Wi-Fi Card</button>
          <button type="button" className="utility-chip" aria-pressed={mode === "email"} onClick={() => setMode("email")}>Email</button>
        </div>

        {mode === "url" && (
          <label className="utility-chem-field"><span>Website URL or plain text</span><input aria-label="QR link or text" value={text} onChange={e => setText(e.target.value)} /></label>
        )}

        {mode === "wifi" && (
          <div className="utility-subgrid">
            <label className="utility-chem-field"><span>Network SSID</span><input value={ssid} onChange={e => setSsid(e.target.value)} /></label>
            <label className="utility-chem-field"><span>Security</span><select value={wifiSecurity} onChange={e => setWifiSecurity(e.target.value as WifiSecurity)}><option value="WPA">WPA / WPA2</option><option value="WEP">WEP</option><option value="nopass">Open (no password)</option></select></label>
            {wifiSecurity !== "nopass" && <label className="utility-chem-field"><span>Password</span><input type="password" value={password} onChange={e => setPassword(e.target.value)} /></label>}
            <label className="utility-inline-check"><input type="checkbox" checked={hiddenWifi} onChange={e => setHiddenWifi(e.target.checked)}/> Hidden network</label>
          </div>
        )}

        {mode === "email" && (
          <div className="utility-subgrid">
            <label className="utility-chem-field"><span>Email address</span><input value={emailAddress} onChange={e => setEmailAddress(e.target.value)} /></label>
            <label className="utility-chem-field"><span>Subject</span><input value={emailSubject} onChange={e => setEmailSubject(e.target.value)} /></label>
            <label className="utility-chem-field"><span>Message (optional)</span><textarea value={emailBody} onChange={e => setEmailBody(e.target.value)} rows={3}/></label>
          </div>
        )}

        <div className="utility-subgrid">
          <label className="utility-chem-field">
            <span>Error correction</span>
            <select value={ecc} onChange={e => setEcc(e.target.value as QrEccLevel)}>
              <option value="L">L (7% recovery)</option>
              <option value="M">M (15% recovery)</option>
              <option value="Q">Q (25% recovery)</option>
              <option value="H">H (30% recovery)</option>
            </select>
          </label>
          <div className="utility-row-actions">
            <label className="utility-chem-field"><span>Dark</span><input type="color" value={safeFg} onChange={e => setFgColor(e.target.value)} /></label>
            <label className="utility-chem-field"><span>Light</span><input type="color" value={safeBg} onChange={e => setBgColor(e.target.value)} /></label>
          </div>
        </div>

        {!contrast.aaNormal && (
          <div className="utility-verdict is-fail">Low color contrast ({contrast.ratio.toFixed(1)}:1). Keep ≥ 4.5:1 so phone cameras scan reliably.</div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>

      <div className="utility-qr-preview-pane">
        {qr && (
          <>
            <div className="utility-qr-card">
              <div role="img" aria-label="Generated QR code" dangerouslySetInnerHTML={{ __html: qr.svg }} />
            </div>
            <small style={{ color: "var(--lycium-color-text-muted)", textAlign: "center" }}>
              Version {qr.version} · {qr.size}×{qr.size} modules · Local processing
            </small>
            <div className="utility-qr-downloads">
              <button type="button" className="utility-primary-button" style={{ width: "100%" }} onClick={downloadPng}><Download size={15} /> Download PNG</button>
              <button type="button" className="utility-chem-action" style={{ width: "100%" }} onClick={downloadSvg}><Download size={15} /> Download SVG</button>
            </div>
          </>
        )}
        {status && <p role="status">{status}</p>}
      </div>
    </div>
  );
}
