"""Measures the mixes for the waveform in The Booth. Needs Python 3 and ffmpeg.

    python3 art/waveforms.py

Reads src/assets/audio/*.mp3 and writes src/_data/waveforms.json: the length
in seconds, and 280 levels from 0 to 99. The output is committed, so the site
build does not need Python or ffmpeg.
"""
import array
import json
import math
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RATE, BARS = 8000, 280

out = {}
for mp3 in sorted((ROOT / "src/assets/audio").glob("*.mp3")):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
        check=True, capture_output=True).stdout
    pcm = array.array("h", raw)
    size = len(pcm) / BARS
    levels = []
    for i in range(BARS):
        part = pcm[int(i * size):int((i + 1) * size)]
        levels.append(math.sqrt(sum(s * s for s in part) / len(part)))
    top = max(levels)
    out[mp3.stem] = {"seconds": round(len(pcm) / RATE), "levels": [round(99 * v / top) for v in levels]}

body = ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, separators=(',', ':'))}" for k, v in out.items())
(ROOT / "src/_data/waveforms.json").write_text("{\n" + body + "\n}\n")
