import { expect, it } from "vitest";
import { audioSpectrum } from "./audioSpectrum";
it("locates a sinusoid in the measured spectrum", () => {
  const rate=48000, samples=Float32Array.from({length:1024}, (_, i) => Math.sin(2*Math.PI*32*i/1024));
  const bins=audioSpectrum(samples,rate,0);
  const peak=bins.reduce((a,b)=>a.db>b.db?a:b);
  expect(Math.abs(peak.hz-1500)).toBeLessThan(rate/1024*3);
  expect(peak.db).toBeGreaterThan(-3);
});
