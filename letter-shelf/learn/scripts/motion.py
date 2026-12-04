# Motion profile of a recording: mean frame-to-frame difference at 20 fps, as a strip of
# characters (space = still), to find where a demo loop rests and where each move starts.
#   python3 -I learn/scripts/motion.py <file.mov> [fps]
import subprocess, sys
f = sys.argv[1]; fps = float(sys.argv[2]) if len(sys.argv) > 2 else 20
w, h = 48, 104
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-vf', f'fps={fps},scale={w}:{h},format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
n = len(raw) // (w * h)
frames = [raw[i * w * h:(i + 1) * w * h] for i in range(n)]
d = [0.0] + [sum(abs(a - b) for a, b in zip(frames[i], frames[i - 1])) / (w * h) for i in range(1, n)]
chars = ' .:-=+*#%@'
line = ''.join(chars[min(9, int(x * 3))] for x in d)
for i in range(0, n, 100):
    print(f'{i / fps:6.2f}s |{line[i:i + 100]}|')
