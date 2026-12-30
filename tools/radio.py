"""Mixes the six radio stations from the ElevenLabs songs (s0..s9.mp3) and the joined speech file (talk.wav, one clip a minute).
usage: radio.py src_dir out_dir"""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt
src, out = sys.argv[1:3]; sr = 44100
def song(i):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{src}/s{i}.mp3', '-af', 'loudnorm=I=-15:TP=-1.5', '-ar', str(sr), '-ac', '2', '/tmp/s.wav'], check=True); return wavfile.read('/tmp/s.wav')[1].astype(np.float32)/32768
T = wavfile.read(f'{src}/talk.wav')[1].astype(np.float32)/32768
def say(i, a=0, b=60, level=.115):  # one clip, silence trimmed, evened out, as stereo
    x = T[int((i*60 + a)*sr):int((i*60 + min(b, 59.9))*sr)].copy(); k = int(.03*sr); e = np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same')); d = np.flatnonzero(e > e.max()*.03); x = x[max(0, d[0] - 1500):d[-1] + 5000]; e = np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same')); x *= level/np.sqrt((x[e > e.max()*.1]**2).mean()); f = np.linspace(0, 1, 800); x[:800] *= f; x[-800:] *= f[::-1]; return np.tanh(x*1.6)/1.6
two = lambda x: np.c_[x, x]
class Tape:
    def __init__(s): s.a = np.zeros((sr*400, 2), np.float32); s.end = 0
    def put(s, x, at): i = int(at*sr); s.a[i:i + len(x)] += x; s.end = max(s.end, i + len(x))
def fade(x, a=.0, b=.0):
    x = x.copy(); n = int(a*sr); m = int(b*sr)
    if n: x[:n] *= np.linspace(0, 1, n)[:, None]
    if m: x[-m:] *= np.linspace(1, 0, m)[:, None]**1.3
    return x
def duck(x, frm, to, lo=.26):  # turn a song down under the voice
    t = np.arange(len(x))/sr; g = 1 - (1 - lo)*np.clip(np.minimum((t - frm)/.35, (to - t)/.6), 0, 1); return x*g[:, None]
def body(x): r = np.sqrt((x[:len(x)//2205*2205].mean(1).reshape(-1, 2205)**2).mean(1)); l = np.flatnonzero(r > .012); return x[max(0, int(l[0]*2205) - 400):int((l[-1] + 1)*2205)]
def music(a, b, da, db, ad):
    A, B, va, vb, vad = body(song(a)), body(song(b)), say(da), say(db), say(ad); L = len(A)/sr; M = len(B)/sr; ta = L - 2.6; tp = Tape()
    tp.put(fade(duck(A, ta - .2, L + 9), 0, 2.2), 0); tp.put(two(va)*1.25, ta); t = ta + len(va)/sr + .35; tp.put(two(vad)*1.15, t); t += len(vad)/sr + .3
    tb = t; tp.put(fade(B, .1, 2.4), tb); v = tb + M - 2.4; tp.put(two(vb)*1.25, v); return tp.a[:tp.end + int(.25*sr)]
def phone(x): y = sosfiltfilt(butter(3, [380, 2900], 'band', fs=sr, output='sos'), x); y = np.tanh(y*3.2)/2.4; return y + np.random.default_rng(3).normal(size=len(y))*.0016
def show():
    H = [(0, 10.2), (10.6, 13.8), (14.1, 20.2), (20.5, 23.6), (24.1, 29.1), (29.4, 34.9), (35.2, 38.0), (38.3, 45.2)]; h = [say(13, *q) for q in H]; c = [phone(say(14, 0, 11)), phone(say(14, 11.4, 17)), phone(say(15, 0, 4.8)), phone(say(15, 4.9, 8)), phone(say(16)), phone(say(17, 0, 7)), phone(say(17, 7.1, 15))]
    order = [h[0], c[0], h[1], c[1], h[2], c[2], h[3], c[3], h[4], c[4], h[5], c[5], h[6], c[6], h[7]]; gap = [.45, .3, .35, .25, .5, .22, .5, .9, .5, 1.3, .4, .3, .4, .3, .3]; tp = Tape(); bed = body(song(3))[:int(13*sr)]; tp.put(fade(bed*np.where(np.arange(len(bed))/sr < 2.2, .8, .16)[:, None], .05, 2.5), 0); t = 2.3
    for x, g in zip(order, gap): tp.put(two(x)*1.15, t); t += len(x)/sr + g
    out_ = body(song(3))[int(20*sr):int(27*sr)]; tp.put(fade(out_*.7, .5, 2), t - 1.2); t += 5.2
    for i in (10, 11, 12): x = say(i); tp.put(two(x)*1.1, t); t += len(x)/sr + .8
    y = tp.a[:int((t + .2)*sr)].mean(1); y = sosfiltfilt(butter(2, [170, 4600], 'band', fs=sr, output='sos'), y); return np.tanh(y*1.9)/1.7 + np.random.default_rng(1).normal(size=len(y))*.0022
def enc(x, n, rate, ch):
    p = np.abs(x).max(); x = x*min(1, .95/p); wavfile.write('/tmp/o.wav', sr, (x*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/o.wav', '-ac', str(ch), '-c:a', 'libmp3lame', '-b:a', rate, f'{out}/{n}.mp3'], check=True); print(n, round(len(x)/sr, 1), 's  peak', round(float(p), 2))
for n, q in dict(mulligan=(0, 1, 0, 1, 11), sandtrap=(2, 3, 2, 3, 10), breeze=(4, 5, 4, 5, 12), birdie=(6, 7, 6, 7, 10), shank=(8, 9, 8, 9, 11)).items(): enc(music(*q), n, '112k', 2)
enc(show()*1.8, 'nineteenth', '56k', 1)
