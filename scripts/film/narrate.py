"""Speaks each line of narration.json with Kokoro, and writes voice.wav and timing.json, when each line starts.

usage: narrate.py <narration.json> <models dir> <out dir>

A line is voiced once: its clip is kept in <out dir>/clips by its words and voice.
"""
import hashlib, json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np, soundfile

script = json.loads(Path(sys.argv[1]).read_text()); models = Path(sys.argv[2]); out = Path(sys.argv[3]); clips = out / 'clips'
LEAD = 3.4  # the title is on screen before the first line

def said(line):
    text = line['text']
    for shown, spoken in script['spoken'].items(): text = text.replace(shown, spoken)
    return text
def clip(line): return clips / (hashlib.sha1(f"{script['voice']} {script['speed']} {said(line)}".encode()).hexdigest()[:16] + '.wav')
def speak(lines):
    from kokoro_onnx import Kokoro
    kokoro = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))
    for line in lines: soundfile.write(clip(line), *kokoro.create(said(line), voice=script['voice'], speed=script['speed'], lang='en-us'))

if __name__ == '__main__':
    clips.mkdir(parents=True, exist_ok=True)
    new = [l for l in script['lines'] if not clip(l).exists()]
    with ProcessPoolExecutor(4) as pool: list(pool.map(speak, [new[i::4] for i in range(4) if new[i::4]]))
    at, cues, voice = LEAD, [], []
    for line in script['lines']:
        samples, rate = soundfile.read(clip(line), dtype='float32'); seconds = len(samples) / rate
        cues.append(dict(id=line['id'], start=round(at, 3), end=round(at + seconds, 3), text=line['text']))
        voice.append((at, samples)); at += seconds + line['after']
    track = np.zeros(int(at * rate) + 1, dtype=np.float32)
    for start, samples in voice: track[int(start * rate):int(start * rate) + len(samples)] += samples
    soundfile.write(out / 'voice.wav', track, rate)
    (out / 'timing.json').write_text(json.dumps(dict(seconds=round(at, 3), cues=cues), indent=1))
    print(len(new), 'lines voiced,', round(at, 1), 's'); print(' '.join(f"{c['id']}={c['start']:.1f}" for c in cues))
