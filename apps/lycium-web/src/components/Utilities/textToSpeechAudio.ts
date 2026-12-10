export type WaveChunk = {
  blob: Blob;
  dataOffset: number;
  dataLength: number;
  format: number;
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  blockAlign: number;
  durationSeconds: number;
};

export type Mp3QualityKbps = 96 | 128 | 192 | 256;
export const MP3_QUALITY_OPTIONS: readonly { kbps: Mp3QualityKbps; label: string }[] = [
  { kbps: 96, label: "96 kbps · Compact" },
  { kbps: 128, label: "128 kbps · Standard" },
  { kbps: 192, label: "192 kbps · High" },
  { kbps: 256, label: "256 kbps · Archival" },
];

export type SpeechExportMetadata = {
  title?: string;
  artist?: string;
  album?: string;
  encoder?: string;
  year?: string;
  durationSeconds?: number;
};

export async function inspectWaveBlob(blob: Blob): Promise<WaveChunk> {
  const firstBytes = await blob.slice(0, 12).arrayBuffer();
  const firstView = new DataView(firstBytes);
  const readTag = (view: DataView, offset: number) =>
    String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (blob.size < 44 || readTag(firstView, 0) !== "RIFF" || readTag(firstView, 8) !== "WAVE") {
    throw new Error("A generated segment is not a valid WAV file.");
  }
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
    } else if (tag === "data") {
      dataOffset = body;
      dataLength = length;
    }
    offset = body + length + (length & 1);
  }
  if (
    format === undefined ||
    channels === undefined ||
    sampleRate === undefined ||
    bitsPerSample === undefined ||
    blockAlign === undefined ||
    dataOffset < 0
  ) {
    throw new Error("A generated WAV segment is missing required audio metadata.");
  }
  if (![1, 3].includes(format) || !channels || !sampleRate || !bitsPerSample || dataLength % blockAlign !== 0) {
    throw new Error("A generated WAV segment uses an unsupported audio format.");
  }
  return {
    blob,
    dataOffset,
    dataLength,
    format,
    channels,
    sampleRate,
    bitsPerSample,
    blockAlign,
    durationSeconds: dataLength / (sampleRate * blockAlign),
  };
}

function validateConsistentWaves(segments: readonly Blob[]): Promise<WaveChunk[]> {
  if (!segments.length) throw new Error("Generate speech before exporting audio.");
  return Promise.all(segments.map(inspectWaveBlob)).then(waves => {
    const first = waves[0];
    if (
      waves.some(
        wave =>
          wave.format !== first.format ||
          wave.channels !== first.channels ||
          wave.sampleRate !== first.sampleRate ||
          wave.bitsPerSample !== first.bitsPerSample ||
          wave.blockAlign !== first.blockAlign,
      )
    ) {
      throw new Error("Generated segments use different WAV formats and cannot be assembled without resampling.");
    }
    return waves;
  });
}

/** Rebuilds one WAV container from PCM payload slices without copying long-form audio into JS memory. */
export async function assembleWav(segments: readonly Blob[]): Promise<Blob> {
  const waves = await validateConsistentWaves(segments);
  const first = waves[0];
  const dataLength = waves.reduce((total, wave) => total + wave.dataLength, 0);
  if (dataLength > 0xffff_ffff - 36) throw new Error("This WAV export exceeds the 4 GiB WAV format limit.");
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeTag = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  writeTag(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeTag(8, "WAVE");
  writeTag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, first.format, true);
  view.setUint16(22, first.channels, true);
  view.setUint32(24, first.sampleRate, true);
  view.setUint32(28, first.sampleRate * first.blockAlign, true);
  view.setUint16(32, first.blockAlign, true);
  view.setUint16(34, first.bitsPerSample, true);
  writeTag(36, "data");
  view.setUint32(40, dataLength, true);
  const payloads = waves.map(wave => wave.blob.slice(wave.dataOffset, wave.dataOffset + wave.dataLength));
  return new Blob([header, ...payloads], { type: "audio/wav" });
}

function encodeSynchsafe32(value: number): [number, number, number, number] {
  return [(value >>> 21) & 0x7f, (value >>> 14) & 0x7f, (value >>> 7) & 0x7f, value & 0x7f];
}

function encodeUtf16LeFrame(frameId: string, value: string): Uint8Array {
  const byteLength = 1 + 2 + value.length * 2;
  const out = new Uint8Array(10 + byteLength);
  for (let i = 0; i < 4; i += 1) out[i] = frameId.charCodeAt(i);
  const view = new DataView(out.buffer);
  view.setUint32(4, byteLength, false);
  out[10] = 0x01; // UTF-16 with BOM
  out[11] = 0xff;
  out[12] = 0xfe;
  for (let i = 0; i < value.length; i += 1) {
    view.setUint16(13 + i * 2, value.charCodeAt(i), true);
  }
  return out;
}

/** Builds an ID3v2.3 metadata header for generated speech MP3 files. */
export function buildId3v2Tag(metadata: SpeechExportMetadata): Uint8Array {
  const frames: Uint8Array[] = [];
  if (metadata.title?.trim()) frames.push(encodeUtf16LeFrame("TIT2", metadata.title.trim()));
  if (metadata.artist?.trim()) frames.push(encodeUtf16LeFrame("TPE1", metadata.artist.trim()));
  if (metadata.album?.trim()) frames.push(encodeUtf16LeFrame("TALB", metadata.album.trim()));
  if (metadata.encoder?.trim()) frames.push(encodeUtf16LeFrame("TENC", metadata.encoder.trim()));
  if (metadata.year?.trim()) frames.push(encodeUtf16LeFrame("TYER", metadata.year.trim()));
  if (typeof metadata.durationSeconds === "number" && Number.isFinite(metadata.durationSeconds) && metadata.durationSeconds > 0) {
    frames.push(encodeUtf16LeFrame("TLEN", String(Math.round(metadata.durationSeconds * 1000))));
  }
  const payloadSize = frames.reduce((sum, frame) => sum + frame.byteLength, 0);
  if (payloadSize === 0) return new Uint8Array(0);
  const tag = new Uint8Array(10 + payloadSize);
  tag[0] = 0x49; // I
  tag[1] = 0x44; // D
  tag[2] = 0x33; // 3
  tag[3] = 3; // ID3v2.3
  tag[4] = 0;
  tag[5] = 0;
  const [s0, s1, s2, s3] = encodeSynchsafe32(payloadSize);
  tag[6] = s0;
  tag[7] = s1;
  tag[8] = s2;
  tag[9] = s3;
  let cursor = 10;
  for (const frame of frames) {
    tag.set(frame, cursor);
    cursor += frame.byteLength;
  }
  return tag;
}

function decodeWaveSamplesToInt16(buffer: ArrayBuffer, wave: WaveChunk): { left: Int16Array; right?: Int16Array } {
  const view = new DataView(buffer);
  const frameCount = Math.floor(wave.dataLength / wave.blockAlign);
  const left = new Int16Array(frameCount);
  const right = wave.channels >= 2 ? new Int16Array(frameCount) : undefined;
  const readSample = (offset: number) => {
    if (wave.format === 3 && wave.bitsPerSample === 32) {
      const clamped = Math.max(-1, Math.min(1, view.getFloat32(offset, true)));
      return clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    }
    if (wave.format === 1 && wave.bitsPerSample === 16) {
      return view.getInt16(offset, true);
    }
    throw new Error(`Unsupported WAV encoding for MP3 export (format ${wave.format}, ${wave.bitsPerSample}-bit).`);
  };
  const bytesPerSample = wave.bitsPerSample / 8;
  for (let frame = 0; frame < frameCount; frame += 1) {
    const base = frame * wave.blockAlign;
    left[frame] = readSample(base);
    if (right) right[frame] = readSample(base + bytesPerSample);
  }
  return { left, right };
}

/** Encodes generated WAV segments into an MP3 audio Blob with ID3v2.3 metadata using @breezystack/lamejs. */
export async function assembleMp3(
  segments: readonly Blob[],
  options: { kbps?: Mp3QualityKbps; metadata?: SpeechExportMetadata } = {},
): Promise<Blob> {
  const waves = await validateConsistentWaves(segments);
  const first = waves[0];
  if (first.channels > 2) throw new Error("MP3 export supports mono or stereo audio only.");
  const kbps = options.kbps ?? 192;
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const encoder = new Mp3Encoder(first.channels, first.sampleRate, kbps);
  const mp3Parts: BlobPart[] = [];
  const totalDuration = waves.reduce((sum, wave) => sum + wave.durationSeconds, 0);
  const id3 = buildId3v2Tag({
    album: "Lycium Speech Studio",
    encoder: "Lycium Speech Studio · @breezystack/lamejs",
    year: String(new Date().getFullYear()),
    ...options.metadata,
    durationSeconds: options.metadata?.durationSeconds ?? totalDuration,
  });
  if (id3.byteLength > 0) mp3Parts.push(new Uint8Array(id3));

  const chunkFrames = 1152 * 20;
  for (const wave of waves) {
    const buffer = await wave.blob.slice(wave.dataOffset, wave.dataOffset + wave.dataLength).arrayBuffer();
    const { left, right } = decodeWaveSamplesToInt16(buffer, wave);
    for (let offset = 0; offset < left.length; offset += chunkFrames) {
      const leftSlice = left.subarray(offset, offset + chunkFrames);
      const rightSlice = right?.subarray(offset, offset + chunkFrames);
      const encoded = rightSlice ? encoder.encodeBuffer(leftSlice, rightSlice) : encoder.encodeBuffer(leftSlice);
      if (encoded.length > 0) mp3Parts.push(new Uint8Array(encoded));
    }
  }
  const tail = encoder.flush();
  if (tail.length > 0) mp3Parts.push(new Uint8Array(tail));
  return new Blob(mp3Parts, { type: "audio/mpeg" });
}
