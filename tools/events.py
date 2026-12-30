"""Cuts the voices and sounds for what happens out on the course, and adds where each one sits to index.json. Run it after bets.py.
usage: events.py folder-of-takes assets/audio. The regulars get one small file per course (folk_), the marshal, the starter, the kid on the picker and the shout get one each (call_), and the animals share one sheet (wild)."""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]; sr = 44100
COURSES = dict(mulligan='duck tiny pak', coyote='dusty rattler lupe', harbor='skip renfro nell', quarry='boomer walt gwen', lagoon='gator maxie finch', moon='zip reyes kess')
FOLK = ['mine', 'mad', 'marsh', 'thanks']
WALT = FOLK + ['ducks', 'lost0', 'lost1', 'lost2', 'sunk', 'rolling', 'breakfast', 'pot', 'coyote', 'gull']
SWING = ['short0', 'short1', 'long0', 'high0', 'low0', 'push', 'pull', 'lazy', 'quick', 'over']
ONE = dict(dale=['who', 'call', 'paid', 'talk', 'pass', 'double', 'broke', 'out', 'again', 'horn'], kid=['y0', 'y1', 'y2', 'y3', 'y4', 'cart'], fore_m=['m0', 'm1', 'm2'], fore_f=['f0', 'f1', 'f2'])
# a sheet made of several takes: the drink cart, once with Penny and once with Beau
F = [f'{k}{i}' for k in ('hcp', 'side', 'off', 'buy', 'dress', 'tell') for i in ('', 0, 1, 2)] + ['number', 'sweet', 'enough']; FREE = ['free0', 'free1', 'free2', 'free3']
P = 'hi0 hi1 hi2 back water lemon dog beer cut tip broke none say0 say1 say2 say3 say4 home night rain moon'.split()
MANY = dict(free=[('free', FREE), ('flirt0', F[:13]), ('flirt1', F[13:])], beau=[('beau0', P[:14]), ('beau1', P[14:] + FREE), ('beauf0', F[:13]), ('beauf1', F[13:])])
WILD = dict(quack=3, gull=1, coyote=1, sink=1, cage=1, croc=1, goat=1, saucer=1, bar=1, puddle=1)
def env(x, ms=20): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def loud(x): e = env(x, 50); return np.sqrt((e[e > e.max()*.15]**2).mean())
def load(f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', str(sr), '/tmp/q.wav'], check=True); return wavfile.read('/tmp/q.wav')[1].astype(np.float32)/32768
def head(): b = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; return b, sum(map(len, b)), {}
def level(y): y *= .16/loud(y); v = np.abs(y).max(); return y if v < .92 else np.tanh(y/v*1.15)/np.tanh(1.15)*.92 if v < 1.4 else y*.92/v
def add(S, key, y): buf, t, m = S; m[key] = [round(t/sr, 4), round(len(y)/sr, 3)]; g = np.zeros(int(.12*sr), np.float32); buf += [y.astype(np.float32), g]; return buf, t + len(y) + len(g), m
def cuts(n, N):
    x = load(f'{src}/{n}.mp3'); on = np.flatnonzero(env(x) > env(x).max()*.02); gaps = np.diff(on); cut = np.sort(np.argsort(-gaps)[:N - 1]); L = []
    for p, q in zip(np.r_[on[0], on[cut + 1]], np.r_[on[cut], on[-1]]): y = x[max(0, p - int(.05*sr)):q + int(.16*sr)].copy(); e = int(.06*sr); y[-e:] *= np.linspace(1, 0, e); L.append(level(y))
    short, over = (gaps[cut].min()/sr if N > 1 else 9), np.sort(gaps)[-N]/sr; print(f'{n:9s}', [round(len(y)/sr, 1) for y in L], 'pause between lines %.2f, longest inside one %.2f' % (short, over), '' if short > over*1.12 else '<-- CHECK'); return L
def save(S, name, rate='40k', ar='24000'): wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(S[0]), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-ar', ar, '-c:a', 'libmp3lame', '-b:a', rate, f'{out}/{name}.mp3'], check=True); M[name] = S[2]
M = json.load(open(f'{out}/index.json')); start = head()
for c, who in COURSES.items():
    S = head()
    for n in who.split():
        L = cuts(n, len(WALT) if n == 'walt' else 4)
        for k, y in zip(WALT, L):
            if k in FOLK: S = add(S, f'{n}_{k}', y)
            else: start = add(start, k, y)
    save(S, f'folk_{c}')
for k, y in zip(SWING, cuts('swing', len(SWING))): start = add(start, k, y)
save(start, 'call_start'); shout = head()
for n, keys in ONE.items():
    S = shout if n.startswith('fore') else head()
    for k, y in zip(keys, cuts(n, len(keys))): S = add(S, k, y)
    if n.startswith('fore'): shout = S
    else: save(S, f'call_{n}')
save(shout, 'call_fore')
for who, takes in MANY.items():
    S = head()
    for n, keys in takes:
        for k, y in zip(keys, cuts(n, len(keys))): S = add(S, k, y)
    save(S, f'call_{who}')
S = head()
for n, N in WILD.items():
    x = load(f'{src}/{n}.mp3')
    if N > 1:
        for i, y in enumerate(cuts(n, N)): S = add(S, f'{n}_{i}', y*.9/np.abs(y).max())
    else: e = env(x, 12); i = np.argmax(e > e.max()*.05); j = len(e) - np.argmax(e[::-1] > e.max()*.006); y = x[max(0, i - int(.006*sr)):j].copy(); f = min(int(.08*sr), len(y)//4); y[-f:] *= np.linspace(1, 0, f); S = add(S, n, y*.9/np.abs(y).max()); print(n, round(len(y)/sr, 2))
save(S, 'wild', '72k', '44100')
x = load(f'{src}/sprinkler.mp3'); x = x[int(.05*sr):-int(.05*sr)]; f = int(.5*sr); n = len(x) - f; y = x[:n].copy(); r = np.linspace(0, 1, f); y[:f] = x[:f]*np.sqrt(r) + x[n:]*np.sqrt(1 - r); p = int(.5*sr); y = np.concatenate([y[-p:], y, y[:p]]); y *= .8/np.abs(y).max()
wavfile.write('/tmp/x.wav', sr, (y*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k', f'{out}/sprinkler.mp3'], check=True); M['loops']['sprinkler'] = [.5, round(.5 + n/sr, 4)]
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
