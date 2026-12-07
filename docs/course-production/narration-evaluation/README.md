# Narration voice comparison

This fixture compares four Kokoro voices on the same contiguous worked example from [Average Atomic Mass, revision 2](../../../apps/lycium-web/public/educational-artifacts/chemistry-average-atomic-mass-v1/2.json), slides 6–10. The 300-word passage covers chlorine isotope masses, fractional abundance, percentage conversion, weighted products, units, addition, and a reasonableness check.

## Samples

Generated on 2026-12-07 using Kokoro 0.9.4, model `hexgrad/Kokoro-82M`, speed 1.0, Apple Silicon MPS inference, 24 kHz mono, then AAC at 96 kbps. All four use identical text and synthesis settings.

| Voice | Accent | Duration | Generation time | Real-time factor |
| --- | --- | ---: | ---: | ---: |
| `af_bella` | American | 2:42 | 10.65 s | 0.066 |
| `am_michael` | American | 2:52 | 9.88 s | 0.058 |
| `bf_emma` | British | 2:29 | 10.16 s | 0.068 |
| `bm_george` | British | 2:39 | 9.90 s | 0.062 |

The model weights were 327 MB; peak process memory during the run was 1.15 GiB. These timings are from one Apple Silicon host and should not be generalized to other production hardware.

- [American English, Bella](samples/average-atomic-mass-af_bella.m4a)
- [American English, Michael](samples/average-atomic-mass-am_michael.m4a)
- [British English, Emma](samples/average-atomic-mass-bf_emma.m4a)
- [British English, George](samples/average-atomic-mass-bm_george.m4a)
- [Generation and predicted token timing manifest](samples/manifest.json)

Run metadata records actual generation time, audio duration, file size, peak process memory, and Kokoro's synthesis-predicted token times. The last predicted token ends within 0.15 seconds of each encoded clip's measured duration. Those token times arise from the model's predicted durations used to synthesize the audio; treat them as a promising alignment source that still needs comparison against the audio and an independent aligner before using them as publication timing.

## Reproduce

Use Python 3.10–3.12, install Kokoro, SoundFile, and PyAV in an isolated environment, and make the official model weights downloadable. PyAV encodes compact AAC samples in an MP4 audio container. The generator pins model commit `f3ff3571791e39611d31c381e3a41a3af07b4987` so reruns use the same model and voice files.

```sh
python3.12 -m venv /tmp/lycium-kokoro
/tmp/lycium-kokoro/bin/pip install 'kokoro>=0.9' soundfile av
/tmp/lycium-kokoro/bin/python docs/course-production/narration-evaluation/generate_kokoro_comparison.py
```

Kokoro model weights are listed under Apache-2.0. Review the model card's attribution and training-data notes before product use. Voice quality, pronunciation correctness, and long-form prosody remain human-listening criteria; these samples do not select a default voice. [Model card](https://huggingface.co/hexgrad/Kokoro-82M) · [Voice descriptions](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) · [Inference code and timing implementation](https://github.com/hexgrad/kokoro/blob/main/kokoro/pipeline.py)

## Still needed

- Compare against the existing OpenAI Marin sample and browser speech on the same excerpt. The current workspace has no authenticated provider session for generating that sample.
- Qwen3-TTS is a potential comparison candidate: its official release includes 0.6B and 1.7B model families and custom voices. It has not been installed or compared on this excerpt, so there is no evidence yet that it improves long-form educational narration. [Official repository](https://github.com/QwenLM/Qwen3-TTS) · [0.6B CustomVoice model](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice)
- Human listening review for pronunciation, naturalness, pauses, pacing, artifacts, and voice preference.
- Independent verification of predicted word timings and comparison with a maintained forced aligner.
- Repeat the generation benchmark on target course-production hardware and capture peak memory.
