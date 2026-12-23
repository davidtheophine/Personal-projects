# review a snippet's render folder: onsets at the cuts (music stems only), a loudness line, low-end share
# python3 -I review.py <render dir> <times.json> [to]
import sys, json, subprocess, glob, os
sys.path.append("/Users/david.theophine/Library/Python/3.9/lib/python/site-packages")
import numpy as np
d, tj = sys.argv[1], sys.argv[2]
to = float(sys.argv[3]) if len(sys.argv) > 3 else 17.0
SR = 48000
def load(p):
    raw = subprocess.run(["/opt/homebrew/bin/ffmpeg","-nostdin","-loglevel","error","-i",p,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
stems = sorted(glob.glob(os.path.join(d, "music-*.wav")))
xs = {os.path.basename(p)[6:-4]: load(p) for p in stems}
n = max(len(v) for v in xs.values())
music = np.zeros(n)
for v in xs.values(): music[:len(v)] += v
cuts = [c for c in json.load(open(tj))["cuts"] if c <= to + 0.01]
# onset envelope: positive spectral flux, 1024 window, hop 2 ms
hop, win = 96, 1024
def flux(x):
    w = np.hanning(win)
    frames = (len(x) - win) // hop
    idx = np.arange(win)[None, :] + hop * np.arange(frames)[:, None]
    S = np.abs(np.fft.rfft(x[idx] * w, axis=1))
    L = np.log1p(100 * S)
    f = np.maximum(0, np.diff(L, axis=0)).sum(axis=1)
    return np.concatenate([[0], f])
def onset_near(f, t, rad=0.05):
    # the strongest flux peak within ±rad of t, and its strength against the median flux of the 2 s around
    c = int(round(t * SR / hop))
    r = int(rad * SR / hop)
    lo, hi = max(0, c - r), min(len(f), c + r)
    seg = f[lo:hi]
    k = int(np.argmax(seg))
    ctx = f[max(0, c - 500):c + 500]
    return (lo + k - c) * hop / SR * 1000 + win / 2 / SR * 1000 * 0, seg[k] / (np.median(ctx) + 1e-9)
F = {k: flux(v) for k, v in xs.items()}
Fm = flux(music)
print("CUT ONSETS (music only; strength = flux peak / local median; offset ms; best stem)")
for t in cuts:
    off, s = onset_near(Fm, t)
    best = max(((k,) + onset_near(f, t) for k, f in F.items()), key=lambda r: r[2])
    print(f"  {t:6.2f}  mix {off:+5.0f} ms x{s:4.1f}   best {best[0]:8s} {best[1]:+5.0f} ms x{best[2]:4.1f}")
# loudness: RMS dBFS per 250 ms of the music, and its low end (< 120 Hz) share
def lp(x, fc):
    X = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR); X[fr > fc] = 0
    return np.fft.irfft(X, len(x))
low = lp(music, 120)
print("LOUDNESS per 0.5 s (music RMS dBFS | <120 Hz share dB)")
row = []
for i in range(0, int(min(n / SR, to + 0.5) * 2)):
    a, b = int(i * SR / 2), int((i + 1) * SR / 2)
    r = 20 * np.log10(np.sqrt(np.mean(music[a:b] ** 2)) + 1e-9)
    l = 20 * np.log10(np.sqrt(np.mean(low[a:b] ** 2)) + 1e-9) - r
    row.append(f"{i/2:4.1f}:{r:5.1f}|{l:4.0f}")
for i in range(0, len(row), 6): print("  " + "  ".join(row[i:i + 6]))
