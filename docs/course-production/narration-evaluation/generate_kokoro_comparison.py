"""Generate a repeatable Kokoro voice-comparison set from the pinned chemistry lecture."""

from __future__ import annotations

import json
import importlib.metadata
import platform
import resource
import time
from pathlib import Path

import av
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import hf_hub_download
from kokoro import KPipeline
from kokoro.model import KModel

ROOT = Path(__file__).resolve().parents[3]
ARTIFACT = ROOT / "apps/lycium-web/public/educational-artifacts/chemistry-average-atomic-mass-v1/2.json"
OUTPUT = Path(__file__).resolve().parent / "samples"
SAMPLE_RATE = 24_000
MODEL_ID = "hexgrad/Kokoro-82M"
MODEL_REVISION = "f3ff3571791e39611d31c381e3a41a3af07b4987"
VOICES = (("af_bella", "a", "American English"), ("am_michael", "a", "American English"), ("bf_emma", "b", "British English"), ("bm_george", "b", "British English"))


def load_excerpt() -> tuple[list[str], list[str]]:
    envelope = json.loads(ARTIFACT.read_text())
    document = envelope["document"]
    if envelope.get("id") != "chemistry-average-atomic-mass-v1" or envelope.get("revision") != 2:
        raise ValueError("The comparison source must remain the pinned Average Atomic Mass revision 2.")
    # Slides 6–10 give a single continuous worked sequence with isotope masses,
    # abundance fractions, arithmetic, units, and a reasonableness check.
    slides = document["slides"][5:10]
    paragraphs = [slide.get("notes", "").strip() for slide in slides]
    if len(paragraphs) != 5 or any(not paragraph for paragraph in paragraphs):
        raise ValueError("The selected chemistry excerpt is incomplete.")
    return [slide["title"] for slide in slides], paragraphs


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    titles, paragraphs = load_excerpt()
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    torch.set_num_threads(min(8, torch.get_num_threads()))
    model_path = hf_hub_download(repo_id=MODEL_ID, filename="kokoro-v1_0.pth", revision=MODEL_REVISION)
    config_path = hf_hub_download(repo_id=MODEL_ID, filename="config.json", revision=MODEL_REVISION)
    model = KModel(repo_id=MODEL_ID, config=config_path, model=model_path).to(device).eval()
    model_pipeline = KPipeline(lang_code="a", repo_id=MODEL_ID, model=model, device=device)
    pipelines = {
        "a": model_pipeline,
        "b": KPipeline(lang_code="b", repo_id=MODEL_ID, model=model_pipeline.model, device=device),
    }
    manifest = {
        "sourceArtifact": "chemistry-average-atomic-mass-v1",
        "sourceRevision": 2,
        "sourceSlides": titles,
        "provider": "Kokoro",
        "model": MODEL_ID,
        "modelRevision": MODEL_REVISION,
        "sampleRateHz": SAMPLE_RATE,
        "speed": 1.0,
        "device": device,
        "mpsAvailable": torch.backends.mps.is_available(),
        "machine": platform.machine(),
        "python": platform.python_version(),
        "packageVersions": {name: importlib.metadata.version(name) for name in ("kokoro", "torch", "av", "soundfile")},
        "modelWeightBytes": Path(model_path).stat().st_size,
        "voices": [],
        "note": "Samples are identical in text and settings. Model-predicted token durations are retained for alignment evaluation; they are not yet independently verified against a forced aligner.",
    }

    for voice, language, accent in VOICES:
        pipeline = pipelines[language]
        voice_path = hf_hub_download(repo_id=MODEL_ID, filename=f"voices/{voice}.pt", revision=MODEL_REVISION)
        chunks: list[np.ndarray] = []
        token_timings: list[dict[str, object]] = []
        audio_offset = 0.0
        previous_paragraph: int | None = None
        started = time.perf_counter()
        for paragraph_index, result in enumerate(pipeline(paragraphs, voice=voice_path, speed=1.0, split_pattern=None)):
            audio = result.audio.detach().cpu().numpy().astype(np.float32, copy=False)
            source_paragraph = result.text_index if result.text_index is not None else paragraph_index
            if previous_paragraph is not None and source_paragraph != previous_paragraph:
                pause = np.zeros(round(0.4 * SAMPLE_RATE), dtype=np.float32)
                chunks.append(pause)
                audio_offset += len(pause) / SAMPLE_RATE
            chunks.append(audio)
            chunk_offset = audio_offset
            audio_offset += len(audio) / SAMPLE_RATE
            previous_paragraph = source_paragraph
            for token in result.tokens or []:
                if token.start_ts is None or token.end_ts is None:
                    continue
                token_timings.append({
                    "paragraphIndex": source_paragraph,
                    "text": token.text,
                    "startSeconds": round(chunk_offset + token.start_ts, 4),
                    "endSeconds": round(chunk_offset + token.end_ts, 4),
                })
        elapsed = time.perf_counter() - started
        if not chunks:
            raise RuntimeError(f"Kokoro produced no audio for {voice}.")
        waveform = np.concatenate(chunks)
        duration = len(waveform) / SAMPLE_RATE
        stem = f"average-atomic-mass-{voice}"
        wav_path = OUTPUT / f"{stem}.wav"
        audio_path = OUTPUT / f"{stem}.m4a"
        sf.write(wav_path, waveform, SAMPLE_RATE, subtype="PCM_16")
        container = av.open(str(audio_path), "w", format="mp4")
        stream = container.add_stream("aac", rate=SAMPLE_RATE)
        stream.bit_rate = 96_000
        stream.layout = "mono"
        frame = av.AudioFrame.from_ndarray(waveform[np.newaxis, :], format="fltp", layout="mono")
        frame.sample_rate = SAMPLE_RATE
        for packet in stream.encode(frame):
            container.mux(packet)
        for packet in stream.encode():
            container.mux(packet)
        container.close()
        wav_path.unlink()
        manifest["voices"].append({
            "voice": voice,
            "accent": accent,
            "audioFile": audio_path.name,
            "durationSeconds": round(duration, 2),
            "generationSeconds": round(elapsed, 2),
            "realTimeFactor": round(elapsed / duration, 3) if duration else None,
            "processPeakResidentMiB": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / (1024 * 1024), 1),
            "fileBytes": audio_path.stat().st_size,
            "predictedTokenTimings": token_timings,
        })
        (OUTPUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        print(f"{voice}: {duration:.1f}s audio in {elapsed:.1f}s ({audio_path.stat().st_size:,} bytes)")

if __name__ == "__main__":
    main()
