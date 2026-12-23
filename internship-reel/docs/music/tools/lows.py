# lows.py <render dir> <from> <to>: each music stem's power under 120 Hz and in all, over [from, to]
import sys, subprocess, glob, os
sys.path.append("/Users/david.theophine/Library/Python/3.9/lib/python/site-packages")
import numpy as np
d, a, b = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
SR = 48000
tot = None; rows = []
for p in sorted(glob.glob(os.path.join(d, "music-*.wav"))):
    raw = subprocess.run(["/opt/homebrew/bin/ffmpeg","-nostdin","-loglevel","error","-i",p,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)[int(a*SR):int(b*SR)]
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1/SR)
    lo = np.sum(np.abs(X[f < 120])**2); al = np.sum(np.abs(X)**2)
    tot = x if tot is None else tot + x
    rows.append((os.path.basename(p), 10*np.log10(lo+1e-20), 10*np.log10(al+1e-20)))
X = np.fft.rfft(tot); f = np.fft.rfftfreq(len(tot), 1/SR)
T = 10*np.log10(np.sum(np.abs(X)**2)); TL = 10*np.log10(np.sum(np.abs(X[f<120])**2))
print(f"total {T:.1f}  <120 Hz {TL:.1f} (share {TL-T:+.1f} dB)")
for n, lo, al in rows: print(f"  {n:22s} <120 {lo-T:+6.1f} dB of total   all {al-T:+6.1f}")
