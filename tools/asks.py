"""Cuts the favors: every card read out by whoever wrote it, and what they say when it is done. Adds where each line sits to index.json. Run it after events.py.
usage: asks.py folder-of-takes lines.json assets/audio. lines.json says who reads what, in order: {speaker: [["mulligan.duck0_ask", "the words"], ...]}. One sheet per course (ask_), one for the dog's story (ask_dog), and one for the dog (dog)."""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
src, lines, out = sys.argv[1:4]; sr = 44100; W = json.load(open(lines))
def env(x, ms=20): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def loud(x): e = env(x, 50); return np.sqrt((e[e > e.max()*.15]**2).mean())
def load(f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', str(sr), '/tmp/q.wav'], check=True); return wavfile.read('/tmp/q.wav')[1].astype(np.float32)/32768
def head(): b = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; return b, sum(map(len, b)), {}
def level(y): y *= .16/loud(y); v = np.abs(y).max(); return y if v < .92 else np.tanh(y/v*1.15)/np.tanh(1.15)*.92 if v < 1.4 else y*.92/v
def add(S, key, y): buf, t, m = S; m[key] = [round(t/sr, 4), round(len(y)/sr, 3)]; g = np.zeros(int(.12*sr), np.float32); buf += [y.astype(np.float32), g]; return buf, t + len(y) + len(g), m
def cuts(n, N):
    x = load(f'{src}/{n}.mp3'); on = np.flatnonzero(env(x) > env(x).max()*.02); gaps = np.diff(on); cut = np.sort(np.argsort(-gaps)[:N - 1]); L = []
    for p, q in zip(np.r_[on[0], on[cut + 1]], np.r_[on[cut], on[-1]]): y = x[max(0, p - int(.05*sr)):q + int(.16*sr)].copy(); e = int(.06*sr); y[-e:] *= np.linspace(1, 0, e); L.append(level(y))
    short, over = (gaps[cut].min()/sr if N > 1 else 9), np.sort(gaps)[-N]/sr; return L, short, over
def save(S, name, rate='40k', ar='24000'): wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(S[0]), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-ar', ar, '-c:a', 'libmp3lame', '-b:a', rate, f'{out}/{name}.mp3'], check=True); M[name] = S[2]
M = json.load(open(f'{out}/index.json')); T = {}
for n, L in W.items():
    Y, short, over = cuts(n, len(L)); rate = [len(t)/(len(y)/sr) for (_, t), y in zip(L, Y)]
    print(f'{n:14s} letters a second', [round(r) for r in rate], 'pause between lines %.2f, longest inside one %.2f' % (short, over), '' if short > over*1.12 and max(rate)/min(rate) < 2.6 else '<-- CHECK')
    for (k, _), y in zip(L, Y): c, key = k.split('.'); T[c] = add(T.get(c) or head(), key, y)
for c, S in T.items(): save(S, f'ask_{c}')
S = head()
for n in ('bark', 'whine', 'pant', 'growl', 'gobble', 'shake'):
    x = load(f'{src}/{n}.mp3'); e = env(x, 12); hot = np.flatnonzero(e > e.max()*(.05 if n != 'bark' else .12)); br = np.flatnonzero(np.diff(hot) > .28*sr) if n == 'bark' else np.array([], int)
    for i, (p, q) in enumerate(zip(np.r_[hot[0], hot[br + 1]], np.r_[hot[br], hot[-1]])):
        y = x[max(0, p - int(.008*sr)):q + int(.12*sr)].copy(); f = min(int(.08*sr), len(y)//4); y[-f:] *= np.linspace(1, 0, f)
        if len(y) > .12*sr: S = add(S, f'{n}{i}' if n == 'bark' else n, y*.9/np.abs(y).max()); print(n, i, round(len(y)/sr, 2))
save(S, 'dog', '64k', '44100')
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
