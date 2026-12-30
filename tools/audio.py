"""Cuts the joined ElevenLabs recording into game audio: an effects sprite, a voice sprite, and seamless ambience loops.
usage: audio.py all.wav index.txt out_dir"""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
src, idx, out = sys.argv[1:4]; sr, a = wavfile.read(src); a = a.astype(np.float32)/32768; a = a.mean(1) if a.ndim > 1 else a
I = {q.split(':')[0]: tuple(map(int, q.split(':')[1:])) for q in open(idx).read().split()}; clip = lambda n: a[I[n][0]:I[n][0] + I[n][1]].copy()
def env(x, ms=6): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def trim(x, lead=.004, thr=.05, tail=.012):
    e = env(x); m = e.max(); i = np.argmax(e > m*thr); j = len(e) - np.argmax(e[::-1] > m*tail); i = max(0, i - int(lead*sr)); x = x[i:min(j + int(.03*sr), len(x))]; f = min(int(.03*sr), len(x)//4); x[-f:] *= np.linspace(1, 0, f)**1.5; n = int(.0015*sr); x[:n] *= np.linspace(0, 1, n); return x
def enc(x, name, rate): wavfile.write('/tmp/x.wav', sr, (np.clip(x, -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', rate, f'{out}/{name}.mp3'], check=True)
def sprite(items, name, rate):  # starts with a click at 0.1 s so the game can measure the decoder's delay
    buf = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; t = sum(map(len, buf)); m = {}
    for n, x in items: m[n] = [round(t/sr, 4), round(len(x)/sr, 3)]; g = np.zeros(int(.12*sr), np.float32); buf += [x, g]; t += len(x) + len(g)
    enc(np.concatenate(buf), name, rate); return m
sfx = []
for n in sorted(I):
    if n.startswith(('amb', 'voice', 'vx_')) or n in ('theme', 'win', 'motor', 'driver_c', 'land_b'): continue
    hit = n.split('_')[0] in ('driver', 'iron', 'wedge', 'putt', 'land', 'clack', 'stepgrass', 'steppath', 'blast', 'splash', 'tree', 'cup', 'mend', 'tamp', 'turf'); x = trim(clip(n), thr=.85 if hit else .05, lead=.007 if hit else .004, tail=.012 if n != 'splash_a' and n != 'blast_b' else .001); sfx.append((n, x*.9/np.abs(x).max())); e = env(x, 12); pk = np.argmax(e)/sr; print(f'{n:13s} {len(x)/sr:.2f}s peak at {pk:.3f}s')
w = trim(clip('win'), thr=.02, tail=.004); sfx.append(('win', w*.85/np.abs(w).max())); M = dict(sfx=sprite(sfx, 'sfx', '112k'))
LINES = [['hello_mulligan', 'hello_coyote', 'hello_harbor', 'hello_quarry', 'hello_lagoon', 'hello_moon', 'skins', 'open', 'range', 'noclub', 'marshal', 'carts', 'fixed'], ['ace', 'eagle', 'birdie', 'par', 'bogey', 'double', 'record', 'champ', 'pickup', 'lip', 'divot'], ['main', 'flag', 'dance', 'good', 'play', 'wood', 'timber', 'path', 'sand', 'long', 'rough', 'ob', 'wet', 'going', 'houston']]; vo = []
for k, names in enumerate(LINES, 1):
    x = clip(f'voice{k}'); e = env(x, 30); on = e > e.max()*.028; best = None
    for gap in np.arange(.35, 2.2, .05):  # the pause length that yields one piece per line
        g = int(gap*sr); d = np.flatnonzero(on); br = np.flatnonzero(np.diff(d) > g); s = np.r_[d[0], d[br + 1]]; t = np.r_[d[br], d[-1]]; keep = (t - s) > .22*sr; s, t = s[keep], t[keep]
        if k == 1 and len(s) == 14: s, t = np.delete(s, 6), np.delete(t, 5)  # one line has a dramatic pause in it
        if len(s) == len(names): best = (s, t, gap); break
    print('voice', k, 'want', len(names), 'got', None if best is None else [round(float(q), 2) for q in (best[1] - best[0])/sr], best and round(float(best[2]), 2))
    if best is None:
        g = int(.6*sr); d = np.flatnonzero(on); br = np.flatnonzero(np.diff(d) > g); print([(round(float(p/sr), 2), round(float(q/sr), 2)) for p, q in zip(np.r_[d[0], d[br + 1]], np.r_[d[br], d[-1]])]); continue
    for n, s, t in zip(names, *best[:2]): y = x[max(0, s - int(.04*sr)):t + int(.12*sr)].copy(); y[-int(.05*sr):] *= np.linspace(1, 0, int(.05*sr)); vo.append((n, y*.88/np.abs(y).max()))
new = {n[3:]: clip(n) for n in I if n.startswith('vx_')}; vo = [(n, y) for n, y in vo if n not in new] + [(n, y*.88/np.abs(y).max()) for n, y in new.items()]  # later recordings replace earlier ones
M['voice'] = sprite(vo, 'voice', '80k')
def loop(x, fade):  # end folded into the start, plus half a second of wrap on both sides so any decoder delay is harmless
    f = int(fade*sr); n = len(x) - f; y = x[:n].copy(); r = np.linspace(0, 1, f); y[:f] = x[:f]*np.sqrt(r) + x[n:]*np.sqrt(1 - r); p = int(.5*sr); return np.concatenate([y[-p:], y, y[:p]]), n/sr
for n in sorted(I):
    if n.startswith('amb') or n == 'motor': x = clip(n); y, L = loop(x[int(.02*sr):-int(.05*sr)], 2. if n != 'motor' else .8); r = np.sqrt((y*y).mean()); y = y*min(.10/r, .9/np.abs(y).max()); enc(y, n, '72k'); M.setdefault('loops', {})[n] = [.5, round(.5 + L, 4)]; print(n, round(L, 2), 'rms', round(float(20*np.log10(r)), 1))
t = clip('theme'); y, L = loop(trim(t, tail=.02), 1.2); enc(y*.8/np.abs(y).max(), 'theme', '112k'); M['loops']['theme'] = [.5, round(.5 + L, 4)]; json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
