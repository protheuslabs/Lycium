type WaveChunk = { blob: Blob; dataOffset: number; dataLength: number; format: number; channels: number; sampleRate: number; bitsPerSample: number; blockAlign: number };

async function inspectWaveBlob(blob: Blob): Promise<WaveChunk> {
  const firstBytes = await blob.slice(0, 12).arrayBuffer();
  const firstView = new DataView(firstBytes);
  const readTag = (view: DataView, offset: number) => String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (blob.size < 44 || readTag(firstView, 0) !== "RIFF" || readTag(firstView, 8) !== "WAVE") throw new Error("A generated segment is not a valid WAV file.");
  const riffLength = firstView.getUint32(4, true);
  if (riffLength + 8 > blob.size) throw new Error("A generated WAV segment has incomplete data.");
  let format: number | undefined;
  let channels: number | undefined;
  let sampleRate: number | undefined;
  let bitsPerSample: number | undefined;
  let blockAlign: number | undefined;
  let dataOffset = -1;
  let dataLength = 0;
  for (let offset = 12; offset + 8 <= blob.size;) {
    const chunkHeader = await blob.slice(offset, offset + 8).arrayBuffer();
    const chunkView = new DataView(chunkHeader);
    const tag = readTag(chunkView, 0);
    const length = chunkView.getUint32(4, true);
    const body = offset + 8;
    if (body + length > blob.size) throw new Error("A generated WAV segment has incomplete audio data.");
    if (tag === "fmt ") {
      if (length < 16) throw new Error("A generated WAV segment has an invalid format header.");
      const formatBytes = await blob.slice(body, body + 16).arrayBuffer();
      const view = new DataView(formatBytes);
      format = view.getUint16(0, true);
      channels = view.getUint16(2, true);
      sampleRate = view.getUint32(4, true);
      blockAlign = view.getUint16(12, true);
      bitsPerSample = view.getUint16(14, true);
    } else if (tag === "data") { dataOffset = body; dataLength = length; }
    offset = body + length + (length & 1);
  }
  if (format === undefined || channels === undefined || sampleRate === undefined || bitsPerSample === undefined || blockAlign === undefined || dataOffset < 0) throw new Error("A generated WAV segment is missing required audio metadata.");
  if (![1, 3].includes(format) || !channels || !sampleRate || !bitsPerSample || dataLength % blockAlign !== 0) throw new Error("A generated WAV segment uses an unsupported audio format.");
  return { blob, dataOffset, dataLength, format, channels, sampleRate, bitsPerSample, blockAlign };
}

/** Rebuilds one WAV container from PCM payload slices without copying long-form audio into JS memory. */
export async function assembleWav(segments: readonly Blob[]): Promise<Blob> {
  if (!segments.length) throw new Error("Generate speech before exporting audio.");
  const waves = await Promise.all(segments.map(inspectWaveBlob));
  const first = waves[0];
  if (waves.some(wave => wave.format !== first.format || wave.channels !== first.channels || wave.sampleRate !== first.sampleRate || wave.bitsPerSample !== first.bitsPerSample || wave.blockAlign !== first.blockAlign)) {
    throw new Error("Generated segments use different WAV formats and cannot be assembled without resampling.");
  }
  const dataLength = waves.reduce((total, wave) => total + wave.dataLength, 0);
  if (dataLength > 0xffff_ffff - 36) throw new Error("This WAV export exceeds the 4 GiB WAV format limit.");
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeTag = (offset: number, value: string) => { for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index)); };
  writeTag(0, "RIFF"); view.setUint32(4, 36 + dataLength, true); writeTag(8, "WAVE");
  writeTag(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, first.format, true);
  view.setUint16(22, first.channels, true); view.setUint32(24, first.sampleRate, true);
  view.setUint32(28, first.sampleRate * first.blockAlign, true); view.setUint16(32, first.blockAlign, true);
  view.setUint16(34, first.bitsPerSample, true); writeTag(36, "data"); view.setUint32(40, dataLength, true);
  const payloads = waves.map(wave => wave.blob.slice(wave.dataOffset, wave.dataOffset + wave.dataLength));
  return new Blob([header, ...payloads], { type: "audio/wav" });
}
