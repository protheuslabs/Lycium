import { describe, expect, it } from "vitest";
import { buildQrPayload, generateQrArtifacts } from "./qrGeneratorModel";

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
});
