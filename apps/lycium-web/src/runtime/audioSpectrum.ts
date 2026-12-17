export function audioSpectrum(samples: Float32Array, sampleRate: number, offsetSeconds: number, size = 1024) {
  const start = Math.max(0, Math.floor(offsetSeconds * sampleRate));
  const windowed = Float64Array.from({ length: size }, (_, i) =>
    (samples[start + i] ?? 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / (size - 1))));
  return Array.from({ length: 64 }, (_, band) => {
    // Logarithmically spaced bins make low-frequency detail visible.
    const bin = Math.max(1, Math.round(Math.exp(band / 63 * Math.log(size / 2 - 1))));
    let real=0, imaginary=0;
    for (let i=0; i<size; i++) {
      const phase=2*Math.PI*bin*i/size;
      real += windowed[i]! * Math.cos(phase);
      imaginary -= windowed[i]! * Math.sin(phase);
    }
    const magnitude = Math.hypot(real, imaginary) / (size / 4);
    return { hz: bin * sampleRate / size, db: Math.max(-90, Math.min(0, 20 * Math.log10(Math.max(magnitude, 1e-9)))) };
  });
}
