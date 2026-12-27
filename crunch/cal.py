"""Makes the Bitcrusher's knobs even.   python3 crunch/cal.py [a sound file to measure with]   (needs numpy, node, ffmpeg for a file)
For each knob it measures how different the sound is from clean at many positions, then writes a table into
parts/effect-crunch-dsp.js so that equal turns make equal changes, with no dead stretches. Then it checks the result.
It measures with a made-up drum beat and chord, plus your file if you give one. Listen afterwards: it is only a measure."""
import json, pathlib, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
DSP = pathlib.Path(__file__).resolve().parent.parent / 'parts' / 'effect-crunch-dsp.js'
SR = 44100; LEN = SR * 5; KINDS = ['bit', 'dust', 'wrap', 'one', 'clock', 'scramble']
t = np.arange(LEN) / SR; rng = np.random.default_rng(3)
def hits(every, offset, decay, body):
    out = np.zeros(LEN)
    for start in np.arange(offset, 5, every):
        i = int(start * SR); n = LEN - i; q = np.arange(n) / SR; out[i:] += body(q) * np.exp(-q / decay)
    return out
drums = hits(.625, 0, .14, lambda q: np.sin(2 * np.pi * (48 * q + 4.8 * (1 - np.exp(-q / .028))))) \
    + .5 * hits(1.25, .625, .07, lambda q: rng.standard_normal(len(q)) * .4) + .2 * hits(.3125, 0, .02, lambda q: rng.standard_normal(len(q)) * .4)
keys = sum(np.sin(2 * np.pi * 440 * 2 ** ((m - 69) / 12) * h * t + h) / h ** 1.7 for m in (45, 57, 60, 64, 71) for h in range(1, 7))
keys *= .25 + .75 * np.exp(-(t % 1.25) / .5)
sources = [(x / np.abs(x).max() * peak).astype('f4') for x, peak in ((drums, .8), (keys, .6))]
if len(sys.argv) > 1:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(SR), '-t', '5', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    sources.append(np.pad(np.frombuffer(raw, 'f4'), (0, LEN))[:LEN])

def ears(y):
    """Loudness in 28 ear-spaced bands over time."""
    n, hop = 2048, 1024; f = np.lib.stride_tricks.sliding_window_view(y, n)[::hop] * np.hanning(n); power = np.abs(np.fft.rfft(f)) ** 2
    mel = lambda x: 2595 * np.log10(1 + x / 700); edges = np.linspace(mel(60), mel(15000), 30); at = mel(np.fft.rfftfreq(n, 1 / SR))
    bank = np.maximum(0, np.minimum((at[None] - edges[:-2, None]) / (edges[1] - edges[0]), (edges[2:, None] - at[None]) / (edges[1] - edges[0])))
    return 10 * np.log10(power @ bank.T + power.sum(1).max() * 1e-5)
NODE = '''const D=require(process.argv[1]),fs=require('fs'),jobs=JSON.parse(process.argv[2]),b=fs.readFileSync(0),all=new Float32Array(b.buffer,b.byteOffset,b.length/4),L=%d;
for(const j of jobs)for(let s=0;s<all.length/L;s++){const x=all.subarray(s*L,(s+1)*L),d=new D(%d,j.raw);d.set(j);const o=new Float32Array(L);for(let i=0;i<L;i+=128){const e=Math.min(L,i+128);d.process([x.subarray(i,e)],[o.subarray(i,e)]);}fs.writeSync(1,Buffer.from(o.buffer));}''' % (LEN, SR)
clean = [ears(x) for x in sources]
def run(jobs):
    r = subprocess.run(['node', '-e', NODE, str(DSP), json.dumps(jobs)], input=np.concatenate(sources).tobytes(), capture_output=True)
    if r.returncode or r.stderr: sys.exit(r.stderr.decode()[:2000])
    o = np.frombuffer(r.stdout, 'f4').reshape(len(jobs), len(sources), LEN); assert np.isfinite(o).all()
    return np.array([[np.abs(ears(o[j, k]) - clean[k]).mean() for k in range(len(sources))] for j in range(len(jobs))]).mean(1)
grid = np.linspace(0, 1, 26) ** 1.6
def table(jobs):
    d = run(jobs); d[0] = 0; d = np.maximum.accumulate(d) + np.arange(len(d)) * 1e-6
    out = np.interp(d[-1] * np.linspace(0, 1, 21) ** .85, d, grid); out[0] = 0
    return [round(float(x), 4) for x in out]
with ThreadPoolExecutor(4) as pool:
    crush = list(pool.map(table, [[dict(raw=1, crush=float(x), flavor=f) for x in grid] for f in (0, .25, .5, .75, 1)]))
    corrupt = dict(zip(KINDS[:-1], pool.map(table, [[dict(raw=1, kind=k + 1, corrupt=float(x)) for x in grid] for k in range(5)])))
corrupt['scramble'] = [round(x / 20, 3) for x in range(21)]          # set by hand: only the block length changes, which this measure can't hear
source = DSP.read_text()
source = re.sub(r'/\*TABLES\*/.*?/\*END\*/', lambda m: '/*TABLES*/' + json.dumps(dict(crush=crush, corrupt=corrupt), separators=(',', ':')) + '/*END*/', source, flags=re.S)
DSP.write_text(source)
steps = [0, .1, .25, .5, .75, 1]
print('how far from clean at', steps)
for f in (0, .5, 1): print('  crush, flavor', f, run([dict(crush=x, flavor=f) for x in steps]).round(1))
for k, name in enumerate(KINDS): print('  corrupt', name, run([dict(kind=k + 1, corrupt=x) for x in steps]).round(1))
