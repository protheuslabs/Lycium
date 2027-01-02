import { describe, expect, it } from "vitest";
import { buildQrPayload, generateQrArtifacts, qrPngDimensions } from "./qrGeneratorModel";

describe("qr generator model", () => {
  it("formats direct URLs, escaped Wi-Fi credentials, and email payloads", () => {
    expect(buildQrPayload({ mode: "url", text: " https://lycium.org " })).toBe("https://lycium.org");
    expect(buildQrPayload({ mode: "wifi", text: "", ssid: "Dorm;Net", password: "a:b", wifiSecurity: "WPA" })).toBe(
      "WIFI:T:WPA;S:Dorm\\;Net;P:a\\:b;H:false;;",
    );
    expect(buildQrPayload({ mode: "email", text: "", emailAddress: "a@b.edu", emailSubject: "Hi there" })).toBe(
      "mailto:a@b.edu?subject=Hi%20there",
    );
  });

  it("renders valid vector SVG and square boolean module matrix via uqr", () => {
    const res = generateQrArtifacts("https://lycium.org", { ecc: "M" });
    expect(res.svg).toContain("<svg");
    expect(res.matrix.length).toBe(res.size);
    expect(res.matrix[0]?.length).toBe(res.size);
  });
  it("keeps significant SSID spaces and hidden network metadata", () => {
    expect(buildQrPayload({ mode: "wifi", text: "", ssid: " Lab ", hiddenWifi: true, wifiSecurity: "nopass" })).toBe("WIFI:T:nopass;S: Lab ;P:;H:true;;");
  });
  it("defaults to four clear modules around the entire symbol", () => {
    const qr = generateQrArtifacts("test");
    expect(qr.size).toBe(generateQrArtifacts("test", { border: 2 }).size + 4);
    expect(qr.matrix.slice(0, 4).every(row => row.every(cell => !cell))).toBe(true);
    expect(qr.matrix.every(row => row.slice(0, 4).every(cell => !cell) && row.slice(-4).every(cell => !cell))).toBe(true);
  });
});

it("encodes email body with CRLF and avoids injecting mailto query fields through recipient", () => {
  expect(buildQrPayload({ mode: "email", text: "", emailAddress: "a+tag@b.edu", emailSubject: "A&B", emailBody: "Hello\nWorld?" })).toBe("mailto:a+tag@b.edu?subject=A%26B&body=Hello%0D%0AWorld%3F");
  expect(() => buildQrPayload({ mode: "email", text: "", emailAddress: "a@b.edu?bcc=c@d.edu" })).toThrow(/recipient/);
});

it("keeps exact multiline text when explicitly requested without changing URL defaults", () => {
  expect(buildQrPayload({ mode: "url", text: "  First\nSecond  ", preserveTextWhitespace: true })).toBe("  First\nSecond  ");
  expect(buildQrPayload({ mode: "url", text: "  First\nSecond  " })).toBe("First\nSecond");
  expect(() => buildQrPayload({ mode: "url", text: "   ", preserveTextWhitespace: true })).toThrow(/Enter/);
});
it("keeps PNG pixels aligned with modules and rejects unbounded/nonintegral scales", () => {
  expect(qrPngDimensions(29, 8)).toBe(232);
  expect(qrPngDimensions(185, 20)).toBe(3700);
  expect(() => qrPngDimensions(185, 24)).toThrow(/4096/);
  expect(() => qrPngDimensions(29, 7.5)).toThrow(/4096/);
});
