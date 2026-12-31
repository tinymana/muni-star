"""Cuts what the regulars say about your manners into one small file per course and adds where each line sits to index.json. Run it after voices.py.
usage: manners.py folder-of-takes assets/audio. One take per person (duck.mp3 ...): a divot left, a bunker not raked, a ball mark, mark your ball,
and a clean nine, with a long pause between."""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]; sr = 44100; KEYS = ["div", "rake", "mark", "line", "neat"]
COURSES = dict(mulligan='duck tiny pak', coyote='dusty rattler lupe', harbor='skip renfro nell', quarry='boomer walt gwen', lagoon='gator maxie finch', moon='zip reyes kess')
def env(x, ms=20): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def loud(x): e = env(x, 50); return np.sqrt((e[e > e.max()*.15]**2).mean())
def load(f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', str(sr), '/tmp/q.wav'], check=True); return wavfile.read('/tmp/q.wav')[1].astype(np.float32)/32768
M = json.load(open(f'{out}/index.json'))
for c, who in COURSES.items():
    buf = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; t = sum(map(len, buf)); m = {}
    for n in who.split():
        x = load(f'{src}/{n}.mp3'); on = np.flatnonzero(env(x) > env(x).max()*.02); gaps = np.diff(on); cut = np.sort(np.argsort(-gaps)[:4]); short, over = gaps[cut].min()/sr, np.sort(gaps)[-5]/sr
        L = []
        for k, p, q in zip(KEYS, np.r_[on[0], on[cut + 1]], np.r_[on[cut], on[-1]]):
            y = x[max(0, p - int(.05*sr)):q + int(.16*sr)].copy(); e = int(.06*sr); y[-e:] *= np.linspace(1, 0, e); y *= .16/loud(y); v = np.abs(y).max(); y = y if v < .92 else np.tanh(y/v*1.15)/np.tanh(1.15)*.92 if v < 1.4 else y*.92/v
            m[f'{n}_{k}'] = [round(t/sr, 4), round(len(y)/sr, 3)]; L.append(round(len(y)/sr, 1)); g = np.zeros(int(.12*sr), np.float32); buf += [y.astype(np.float32), g]; t += len(y) + len(g)
        print(n, L, 'pause between lines %.2f, longest inside one %.2f' % (short, over), '' if short > over*1.12 else '<-- CHECK')
    wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(buf), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', f'{out}/manners_{c}.mp3'], check=True); M[f'manners_{c}'] = m
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
