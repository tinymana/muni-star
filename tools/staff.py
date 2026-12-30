"""Cuts what the staff of every course say, one take per person, and adds where each line sits to index.json. Run it after events.py.
usage: staff.py folder-of-takes assets/audio. Each course gets one file for its starter and marshal (staff_) and one for each of the two people on its drink cart (cart_, with _f or _m).
The words, and their order in the takes, are the ones in src/staff.js. The yells from other holes go in yell, and the odd noises that go with them in odd."""
import sys, os, json, re, subprocess, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]; sr = 44100; here = os.path.dirname(os.path.abspath(__file__)); M = json.load(open(f'{out}/index.json'))
T = open(f'{here}/../src/staff.js').read(); K = {k: re.search(k + r": '([^']+)'", T).group(1).split() for k in ('a', 'b', 'law', 'cart')}; F = re.search(r"const F = '([^']+)'", T).group(1).split()
def block(name, c): m = re.search(r'const ' + name + r' = \{(.*?)\n\};', T, re.S).group(1); return [q.strip() for q in re.search(c + r': `(.*?)`', m, re.S).group(1).strip().split('\n')]
def talk(c):
    m = re.search(r'const TALK = \{(.*?)\n\};', T, re.S).group(1); m = re.search(r'\n  ' + c + r': \[(.*?)\n  \],', m, re.S).group(1); L = []
    for ln in [q for q in m.split('\n') if q.strip()]:
        s = [a or b for a, b in re.findall(r"'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"", ln)]
        L += [s[0], s[2], s[4], s[6]] if ln.strip().startswith('[') else s
    return L
def env(x, ms=20): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def loud(x): e = env(x, 50); return np.sqrt((e[e > e.max()*.15]**2).mean())
def load(f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', str(sr), '/tmp/q.wav'], check=True); return wavfile.read('/tmp/q.wav')[1].astype(np.float32)/32768
def level(y): y = y*.16/loud(y); v = np.abs(y).max(); return y if v < .92 else np.tanh(y/v*1.15)/np.tanh(1.15)*.92 if v < 1.4 else y*.92/v
def cuts(n, words):
    """where one line ends and the next starts: long pauses, in places that fit how long each line should take to say"""
    x = load(f'{src}/{n}.mp3'); e = env(x); on = np.flatnonzero(e > e.max()*.02); g = np.diff(on); i = np.flatnonzero(g > .22*sr); P = [(on[k], on[k+1]) for k in i]; N = len(words); a0, z = on[0], on[-1]
    W = np.array([len(w) + 9 for w in words], float); talk_ = sum((q - p) for p, q in zip([a0] + [b for _, b in P], [a for a, _ in P] + [z])); W *= talk_/W.sum()
    st = [a0] + [b for _, b in P]; en = [a for a, _ in P] + [z]; m = len(st); cost = np.full((N + 1, m + 1), np.inf); back = np.zeros((N + 1, m + 1), int); cost[0, 0] = 0
    for l in range(1, N + 1):
        for j in range(l, m + 1):
            for i0 in range(max(l - 1, j - 9), j):
                if not np.isfinite(cost[l-1, i0]): continue
                d = en[j-1] - st[i0]; inner = sum((st[q+1] - en[q])/sr for q in range(i0, j - 1)); gap = (st[j] - en[j-1])/sr if j < m else 2; c = cost[l-1, i0] + (np.log(d/W[l-1])**2)*1.6 + inner*2.2 - min(gap, 1.6)*1.5
                if c < cost[l, j]: cost[l, j] = c; back[l, j] = i0
    j = m; seg = []
    for l in range(N, 0, -1): i0 = back[l, j]; seg.append((st[i0], en[j-1])); j = i0
    L = []
    for p, q in seg[::-1]: y = x[max(0, p - int(.05*sr)):q + int(.16*sr)].copy(); f = int(.06*sr); y[-f:] *= np.linspace(1, 0, f); L.append(level(y))
    r = np.array([len(y)/sr/(len(w) + 9) for y, w in zip(L, words)]); r /= np.median(r); bad = [(words[k][:26], round(float(r[k]), 2)) for k in range(N) if r[k] > 2.1 or r[k] < .45]; print(f'{n:11s} {N} lines, {sum(map(len, L))/sr:.0f} s', bad or ''); return L
def head(): b = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; return b, sum(map(len, b)), {}
def add(S, key, y): buf, t, m = S; m[key] = [round(t/sr, 4), round(len(y)/sr, 3)]; g = np.zeros(int(.12*sr), np.float32); buf += [y.astype(np.float32), g]; return buf, t + len(y) + len(g), m
def save(S, name, rate='40k', ar='24000'): wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(S[0]), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-ar', ar, '-c:a', 'libmp3lame', '-b:a', rate, f'{out}/{name}.mp3'], check=True); M[name] = S[2]
for c in ('coyote', 'harbor', 'quarry', 'lagoon', 'moon'):
    S = head()
    for n, name in (('a', 'A'), ('b', 'B'), ('law', 'LAW')):
        w = block(name, c)
        for k, y in zip(K[n], cuts(f'{c}_{n}', w)): S = add(S, k, y)
    save(S, f'staff_{c}')
    for q in 'fm':
        if not os.path.exists(f'{src}/{c}_{q}.mp3'): print('no take yet:', c, q); continue
        S = head(); w = block('CART', c) + talk(c)
        for k, y in zip(K['cart'] + F, cuts(f'{c}_{q}', w)): S = add(S, k, y)
        save(S, f'cart_{c}_{q}')
S = head(); w = [re.search(k + r": [\"'](.*?)[\"'][,}\s]", re.search(r'WALT = \{(.*?)\};', T, re.S).group(0)).group(1) for k in ('dawn', 'twi', 'walk', 'reg0', 'reg1', 'reg2')]
for k, y in zip(('dawn', 'twi', 'walk', 'reg0', 'reg1', 'reg2'), cuts('walt2', w)): S = add(S, k, y)
save(S, 'staff_mulligan')
Y = [["That squirrel stole my nuts!", "Which one of you parked in the bunker?", "That's a seven! That was never a five!", "My back! No, I'm fine! My back!", "Who brings soup to a golf course?", "That cactus came out of nowhere!"],
     ["Stop filming me, Kevin!", "There's a bee! Where's the bee? Where did the bee go?", "I meant to do that!", "The duck is looking at me, Gary.", "Don't look down! I looked down!", "I can see my house from here!"],
     ["Honey? The cart's in the lake again!", "It's not lost! It's resting!", "I quit! I quit this game! See you Tuesday!", "That's my sandwich! Hey! Hey!", "That log just blinked!", "The fog ate my ball!"],
     ["Put your shirt back on, Dale!", "You cannot putt with a nine iron, Larry!", "Has anybody seen my other shoe?", "Somebody tell that goose he's not a member!", "Did you just hug a tree? Did it help?", "In space, nobody can hear you triple bogey!"]]
S = head()
for i, w in enumerate(Y):
    for j, y in enumerate(cuts(f'yell{i}', w)): S = add(S, f'y{i}{j}', y)
save(S, 'yell'); S = head()
for n in ('squirrel', 'yard', 'snore', 'blower'):
    x = load(f'{src}/{n}.mp3'); e = env(x, 12); i = np.argmax(e > e.max()*.05); j = len(e) - np.argmax(e[::-1] > e.max()*.006); y = x[max(0, i - int(.006*sr)):j].copy(); f = min(int(.08*sr), len(y)//4); y[-f:] *= np.linspace(1, 0, f); S = add(S, n, y*.9/np.abs(y).max())
save(S, 'odd', '64k', '44100')
x = load(f'{src}/mower.mp3'); x = x[int(.05*sr):-int(.05*sr)]; f = int(.5*sr); n = len(x) - f; y = x[:n].copy(); r = np.linspace(0, 1, f); y[:f] = x[:f]*np.sqrt(r) + x[n:]*np.sqrt(1 - r); p = int(.5*sr); y = np.concatenate([y[-p:], y, y[:p]]); y *= .8/np.abs(y).max()
wavfile.write('/tmp/x.wav', sr, (y*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k', f'{out}/mower.mp3'], check=True); M['loops']['mower'] = [.5, round(.5 + n/sr, 4)]
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
