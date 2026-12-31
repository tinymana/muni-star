"""Cuts the people at the bag drop (and Cousin Ricky, with `ricky` as a third argument, and the tenth hole, with `ten`) into one small file each and adds where each line sits to index.json. Run it after voices.py.
usage: lot.py folder-of-takes assets/audio. One take per course (mulligan.mp3 ...): hello, you are walking, your cart, your own cart, thanks for the tip,
no tip, and you again, with a long pause between."""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]; RICKY = sys.argv[3:] == ['ricky']; TEN = sys.argv[3:] == ['ten']; sr = 44100; KEYS = ["hi", "walk", "cart", "own", "tip", "none", "again"]
COURSES = ['ricky'] if RICKY else 'mulligan coyote harbor quarry lagoon'.split()
if RICKY: KEYS = 'hi again club balls bag sold broke no done bust'.split()
if TEN: KEYS = 'slip ask rule win lose tie car ace'.split()
PRE = '' if RICKY else 'ten_' if TEN else 'bag_'
def env(x, ms=20): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def loud(x): e = env(x, 50); return np.sqrt((e[e > e.max()*.15]**2).mean())
def load(f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', str(sr), '/tmp/q.wav'], check=True); return wavfile.read('/tmp/q.wav')[1].astype(np.float32)/32768
M = json.load(open(f'{out}/index.json'))
for c in COURSES:
    buf = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; t = sum(map(len, buf)); m = {}
    for n in [c]:
        x = load(f'{src}/{n}.mp3'); on = np.flatnonzero(env(x) > env(x).max()*.02); gaps = np.diff(on); cut = np.sort(np.argsort(-gaps)[:len(KEYS)-1]); short, over = gaps[cut].min()/sr, np.sort(gaps)[-len(KEYS)]/sr
        L = []
        for k, p, q in zip(KEYS, np.r_[on[0], on[cut + 1]], np.r_[on[cut], on[-1]]):
            y = x[max(0, p - int(.05*sr)):q + int(.16*sr)].copy(); e = int(.06*sr); y[-e:] *= np.linspace(1, 0, e); y *= .16/loud(y); v = np.abs(y).max(); y = y if v < .92 else np.tanh(y/v*1.15)/np.tanh(1.15)*.92 if v < 1.4 else y*.92/v
            m[k] = [round(t/sr, 4), round(len(y)/sr, 3)]; L.append(round(len(y)/sr, 1)); g = np.zeros(int(.12*sr), np.float32); buf += [y.astype(np.float32), g]; t += len(y) + len(g)
        print(n, L, 'pause between lines %.2f, longest inside one %.2f' % (short, over), '' if short > over*1.12 else '<-- CHECK')
    wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(buf), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', f'{out}/{PRE}{c}.mp3'], check=True); M[PRE + c] = m
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
