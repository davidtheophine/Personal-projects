import sys, subprocess
sys.path.append("/Users/david.theophine/Library/Python/3.9/lib/python/site-packages")
import numpy as np
p = sys.argv[1]
raw = subprocess.run(["/opt/homebrew/bin/ffmpeg","-nostdin","-loglevel","error","-i",p,"-ac","1","-ar","48000","-f","f32le","-"],capture_output=True).stdout
x = np.frombuffer(raw, np.float32)
KIT = ["kick", "snare", "rim", "rimshot", "clap", "claps", "snap", "hatc", "hato", "hatp", "shaker", "ride"]
for i, k in enumerate(KIT):
    seg = x[i*48000:(i+1)*48000]
    pk = 20*np.log10(np.max(np.abs(seg))+1e-9)
    rms = 20*np.log10(np.sqrt(np.mean(seg**2))+1e-9)
    print(f"{k:8s} peak {pk:6.1f} dBFS  rms(1s) {rms:6.1f}  crest {pk-rms:5.1f}")
