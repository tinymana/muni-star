"""Cuts the locker: the latch and the hinge pulled close together, the slam, and a ball going down on the shelf. Adds them to index.json.
usage: locker.py folder-of-takes assets/audio (open1.mp3, shut0.mp3, set1.mp3)"""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]; sr = 44100
def load(f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', str(sr), '/tmp/q.wav'], check=True); return wavfile.read('/tmp/q.wav')[1].astype(np.float32)/32768
def bit(x, a, b, fade=.06): y = x[int(a*sr):int(b*sr)].copy(); f = int(fade*sr); y[-f:] *= np.linspace(1, 0, f); y[:200] *= np.linspace(0, 1, 200); return y
def lay(parts): n = max(int(t*sr) + len(y) for t, y in parts); z = np.zeros(n, np.float32); [z.__setitem__(slice(int(t*sr), int(t*sr) + len(y)), z[int(t*sr):int(t*sr) + len(y)] + y) for t, y in parts]; return z
o, s, p = load(f'{src}/open1.mp3'), load(f'{src}/shut0.mp3'), load(f'{src}/set1.mp3')
P = {'open': lay([(0, bit(o, .56, .95)), (.2, bit(o, 1.26, 1.62)*1.5), (.42, bit(o, 2.56, 3.5, .3))]), 'shut': bit(s, 0, .9, .4), 'set': bit(p, .36, 1.4, .4)}
buf = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; t = sum(map(len, buf)); m = {}
for k, y in P.items(): y = y*.9/np.abs(y).max(); m[k] = [round(t/sr, 4), round(len(y)/sr, 3)]; g = np.zeros(int(.12*sr), np.float32); buf += [y, g]; t += len(y) + len(g)
wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(buf), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-b:a', '64k', f'{out}/locker.mp3'], check=True)
M = json.load(open(f'{out}/index.json')); M['locker'] = m; json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':')); print(m)
