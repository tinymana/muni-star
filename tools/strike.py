# The sound of hitting it in the middle, and the sound of not quite. python3 tools/strike.py folder_of_takes assets/audio [preview.mp3]
# Takes: driver0..3, iron0..3, wedge0..3, putt0..3 (mp3). Every strike is a recording with the rumble taken off (a phone cannot play it),
# a knock in the range a phone can, a little ring, and a bit of the course coming back.
import sys, subprocess, json, os
import numpy as np
SR = 44100
src, out = sys.argv[1], sys.argv[2]

def load(p):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, dtype=np.float32).astype(float)
def band(x, lo=None, hi=None, n=2):
    F = np.fft.rfft(x, len(x) + 4096); f = np.maximum(np.fft.rfftfreq(len(x) + 4096, 1 / SR), 1e-3); g = np.ones_like(f)
    if lo: g /= np.sqrt(1 + (lo / f) ** (2 * n))
    if hi: g /= np.sqrt(1 + (f / hi) ** (2 * n))
    return np.fft.irfft(F * g)[:len(x)]
def cut(x, sec, pre=.0025):
    a = np.abs(x); i = int(np.argmax(a > a.max() * .2)); i = max(0, i - int(pre * SR)); y = np.zeros(int(sec * SR)); s = x[i:i + len(y)]; y[:len(s)] = s
    return y / np.abs(y).max()
def t(n): return np.arange(n) / SR
def ping(n, parts):  # (hertz, how loud, seconds to die)
    T = t(n); return sum(a * np.sin(2 * np.pi * f * T) * np.exp(-T / d) for f, a, d in parts) * np.minimum(1, T / .0006)
def knock(n, f0, f1, d):  # a falling thump
    T = t(n); f = f1 + (f0 - f1) * np.exp(-T / (d * .5)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-T / d) * np.minimum(1, T / .0008)
rng = np.random.default_rng(4)
def air(x, far, wet, echo=0):  # the course coming back
    n = len(x); T = t(n); imp = band(rng.normal(size=n), 500, 4200) * np.exp(-T / far) * np.minimum(1, T / .012); m = len(x) * 2
    y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(imp, m), m)[:n]; y *= wet * np.abs(x).max() / max(1e-9, np.abs(y).max())
    for at, g in ((.168, echo), (.291, echo * .5)):
        k = int(at * SR)
        if g and k < n: y[k:] += band(x, 350, 2400)[:n - k] * g
    return x + y
def squash(x, k): return np.tanh(x * k) / np.tanh(k)
def done(x, peak):
    f = int(.05 * SR); x = x.copy(); x[-f:] *= np.linspace(1, 0, f) ** 2
    return x / np.abs(x).max() * peak
def faster(x, k): i = np.arange(0, len(x) - 1, k); return np.interp(i, np.arange(len(x)), x)

def driver(p, k=1):
    n = int(.62 * SR); x = band(cut(load(p), .62), 130)
    x = squash(1.25 * x + .42 * knock(n, 620, 380, .026) + .2 * knock(n, 190, 95, .04) + .15 * ping(n, [(3120 * k, 1, .11), (4680 * k, .7, .085), (6350 * k, .45, .06), (2210 * k, .5, .05)]), 1.7)
    return done(air(x, .1, .16, .05), .95)
def iron(p, k=1):
    n = int(.5 * SR); x = band(cut(load(p), .5), 130)
    x = squash(1.5 * x + .44 * knock(n, 560, 340, .024) + .2 * knock(n, 170, 85, .042) + .11 * ping(n, [(2640 * k, 1, .05), (4150 * k, .6, .035)]), 2)
    return done(air(x, .085, .12, .03), .95)
def wedge(p, k=1):
    n = int(.42 * SR); x = band(cut(load(p), .42), 140)
    x = squash(1.4 * x + .32 * knock(n, 620, 380, .02) + .12 * knock(n, 200, 110, .03) + .09 * ping(n, [(3050 * k, 1, .045), (4700 * k, .5, .03)]), 1.5)
    return done(air(x, .07, .1), .9)
def putt(p, k=1):
    n = int(.22 * SR); x = band(cut(load(p), .22), 200, 5200) * .55
    x = x + .85 * knock(n, 960 * k, 760 * k, .024) + .35 * knock(n, 420 * k, 360 * k, .03) + .1 * ping(n, [(1890 * k, 1, .03)])
    return done(squash(x, 1.2), .85)
P = lambda k: os.path.join(src, k + '.mp3')
L = [('driver_a', driver(P('driver3'))), ('driver_b', driver(P('driver2'), 1.035)), ('iron_a', iron(P('iron1'))), ('iron_b', iron(P('iron0'), 1.04)), ('wedge_a', wedge(P('wedge2'))), ('wedge_b', wedge(P('wedge1'), 1.05)), ('putt_a', putt(P('putt1'))), ('putt_b', putt(P('putt1'), 1.045))]
# and the everyday ones, which are in the big sheet already: what is left of each once the rumble is gone
M = json.load(open(os.path.join(out, 'index.json'))); S = load(os.path.join(out, 'sfx.mp3')); old = {}
for k in ('driver_a', 'driver_b', 'iron_a', 'iron_b', 'wedge_a', 'wedge_b'):
    a, d = M['sfx'][k]; x = S[int(a * SR):int((a + d) * SR)]; y = band(x, 160, None, 3); old[k] = (np.abs(y).max() / np.abs(x).max(), y)
    print('everyday', k, 'keeps', round(float(old[k][0]), 2), 'of its level without the rumble')
# off the middle: the same swing, duller, thinner, nothing coming back
def off(p, sec, hi, body, peak):
    n = int(sec * SR); x = band(cut(load(p), sec), 260, hi, 1); x = x / np.abs(x).max()
    return done(squash(x + body * knock(n, 540, 360, .016), 1.2), peak)
L += [('offdriver_a', off(P('driver0'), .36, 3000, .35, .74)), ('offdriver_b', off(P('driver1'), .36, 2600, .35, .74)), ('offiron_a', off(P('iron3'), .34, 2600, .5, .72)), ('offiron_b', off(P('iron2'), .34, 2400, .5, .72)), ('offwedge_a', off(P('wedge0'), .34, 2600, .35, .68)), ('offwedge_b', off(P('wedge3'), .34, 2400, .35, .68))]
# a click at 0.1 s first, so the game can measure how late this browser's decoder is
gap = np.zeros(int(.12 * SR)); buf, m = [np.zeros(int(.1 * SR)), np.r_[np.full(24, .95), np.full(24, -.95)], np.zeros(int(.25 * SR))], {}; pos = sum(map(len, buf)) / SR
for k, x in L:
    m[k] = [round(pos, 4), round(len(x) / SR, 3)]; buf += [x, gap]; pos += (len(x) + len(gap)) / SR
def write(x, p, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', rate, p], input=x.astype(np.float32).tobytes(), check=True)
write(np.concatenate(buf), os.path.join(out, 'strike.mp3'), '128k')
M['strike'] = m; json.dump(M, open(os.path.join(out, 'index.json'), 'w'), separators=(',', ':'))
if len(sys.argv) > 3:  # one after the other: not quite, then pure
    D = dict(L); q = np.zeros(int(.75 * SR)); w = []
    for a, b in (('offdriver_a', 'driver_a'), ('offiron_a', 'iron_a'), ('offwedge_a', 'wedge_a')): w += [D[a], q, D[b], q, D[b[:-1] + 'b'], q, q]
    write(np.concatenate([np.zeros(int(.3 * SR)), *w, D['putt_a'], q, D['putt_b'], q]), sys.argv[3], '192k')
print(m)
