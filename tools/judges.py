"""Cuts the three old timers by the ninth green (src/judges.js) and the sounds from far away (src/afar.js), and adds where each one sits to index.json.
usage: judges.py folder-of-takes assets/audio. dot.mp3, vito.mp3 and stan.mp3 hold five lines each with a long pause between: hello, good, all right, bad, hole in one.
The far off ones are one file each and only get trimmed, leveled and faded."""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]; sr = 44100; KEYS = ['hi', 'good', 'ok', 'bad', 'ace']; FAR = 'plane band train coyotes bikes ship blast airboat bellow'.split()
def env(x, ms=20): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def loud(x): e = env(x, 50); return np.sqrt((e[e > e.max()*.15]**2).mean())
def load(f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', str(sr), '/tmp/q.wav'], check=True); return wavfile.read('/tmp/q.wav')[1].astype(np.float32)/32768
def head(): b = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; return [b, sum(map(len, b)), {}]
def level(y, to=.16): y = y*to/loud(y); v = np.abs(y).max(); return y if v < .92 else np.tanh(y/v*1.15)/np.tanh(1.15)*.92 if v < 1.4 else y*.92/v
def add(S, k, y): S[2][k] = [round(S[1]/sr, 4), round(len(y)/sr, 3)]; g = np.zeros(int(.12*sr), np.float32); S[0] += [y.astype(np.float32), g]; S[1] += len(y) + len(g)
def save(S, name, rate): wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(S[0]), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', rate, f'{out}/{name}.mp3'], check=True); M[name] = S[2]
M = json.load(open(f'{out}/index.json')); S = head()
for n in ('dot', 'vito', 'stan'):
    x = load(f'{src}/{n}.mp3'); on = np.flatnonzero(env(x) > env(x).max()*.02); gaps = np.diff(on); cut = np.sort(np.argsort(-gaps)[:4]); short, over = gaps[cut].min()/sr, np.sort(gaps)[-5]/sr; L = []
    for k, p, q in zip(KEYS, np.r_[on[0], on[cut + 1]], np.r_[on[cut], on[-1]]): y = x[max(0, p - int(.05*sr)):q + int(.16*sr)].copy(); e = int(.06*sr); y[-e:] *= np.linspace(1, 0, e); add(S, f'{n}_{k}', level(y)); L.append(round(len(y)/sr, 1))
    print(n, L, 'pause between lines %.2f, longest inside one %.2f' % (short, over), '' if short > over*1.12 else '<-- CHECK')
save(S, 'judges', '40k'); S = head()
for n in FAR:
    y = level(load(f'{src}/{n}.mp3'), .13); a, b = int(.25*sr), int(1.1*sr); y[:a] *= np.linspace(0, 1, a); y[-b:] *= np.linspace(1, 0, b); add(S, n, y); print(n, round(len(y)/sr, 1), end='; ')
save(S, 'afar', '48k'); json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
