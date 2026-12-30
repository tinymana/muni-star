"""Cuts the recorded lines of the 18 locals into one small file per course, and adds where each line sits to index.json.
usage: voices.py locals.wav index.txt more.wav more.txt assets/audio"""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
out = sys.argv[5]
def load(src, idx): sr, a = wavfile.read(src); return sr, a.astype(np.float32)/32768, {q.split(':')[0]: tuple(map(int, q.split(':')[1:])) for q in open(idx).read().split()}
sr, a, I = load(*sys.argv[1:3]); _, a2, I2 = load(*sys.argv[3:5])
TAKES = [(a, I, ['hi', 'good', 'bad', 'you', 'win', 'lose']), (a2, I2, ['gim', 'wave', 'fore'])]
COURSES = dict(mulligan='duck tiny pak', coyote='dusty rattler lupe', harbor='skip renfro nell', quarry='boomer walt gwen', lagoon='gator maxie finch', moon='zip reyes kess')
def env(x, ms=20): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def loud(x): e = env(x, 50); return np.sqrt((e[e > e.max()*.15]**2).mean())
def cut(n, a, I, KEYS):  # a few lines with a long pause between each
    x = a[I[n][0]:I[n][0] + I[n][1]]; e = env(x); on = np.flatnonzero(e > e.max()*.02)
    for gap in np.arange(.5, 1.3, .02):
        br = np.flatnonzero(np.diff(on) > gap*sr); s, t = np.r_[on[0], on[br + 1]], np.r_[on[br], on[-1]]
        if len(s) == len(KEYS): break
    assert len(s) == len(KEYS), (n, [(round(p/sr, 2), round(q/sr, 2)) for p, q in zip(s, t)])
    for k, p, q in zip(KEYS, s, t):
        y = x[max(0, p - int(.05*sr)):q + int(.14*sr)].copy(); f = int(.06*sr); y[-f:] *= np.linspace(1, 0, f); y[:200] *= np.linspace(0, 1, 200)
        y *= .16/loud(y); m = np.abs(y).max(); yield f'{n}_{k}', y if m < .92 else np.tanh(y/m*1.15)/np.tanh(1.15)*.92 if m < 1.4 else y*.92/m
M = json.load(open(f'{out}/index.json'))
for c, who in COURSES.items():
    buf = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; t = sum(map(len, buf)); m = {}
    for n in who.split():
        for k, y in [q for T in TAKES for q in cut(n, *T)]: g = np.zeros(int(.12*sr), np.float32); m[k] = [round(t/sr, 4), round(len(y)/sr, 3)]; buf += [y.astype(np.float32), g]; t += len(y) + len(g); print(k, m[k][1], 'peak', round(float(np.abs(y).max()), 2))
    wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(buf), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', f'{out}/locals_{c}.mp3'], check=True); M[f'locals_{c}'] = m
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
