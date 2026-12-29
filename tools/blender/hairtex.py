"""Hair strand atlas (4 columns: dense, wispy, wavy, curl) and the eye texture."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = sys.argv[1]; S = 4; W, H = 1024, 512; im = Image.new('LA', (W*2, H*2), (128, 0)); r = np.random.default_rng(2); g = im.load()
A = Image.new('L', im.size, 0); C = Image.new('L', im.size, 110); da, dc = ImageDraw.Draw(A), ImageDraw.Draw(C); cw = W*2//4; hh = H*2
for col, (n, wav, amp) in enumerate(((190, 1.0, 6), (120, 1.5, 12), (150, 3.0, 22))):
    for i in range(n):
        x0 = col*cw + 30 + r.uniform(0, cw - 60); L = r.uniform(.72, 1.0)*hh*(1 - .32*abs((x0 - col*cw)/cw*2 - 1)**2); ph = r.uniform(0, 6.28); dx = r.normal()*16; v = int(np.clip(r.normal(165, 42), 50, 255)); w = int(r.choice([3, 4, 5, 6]))
        P = [(np.clip(x0 + dx*t + amp*np.sin(ph*.25 + t*wav*6.28), col*cw + 6, (col+1)*cw - 6), t*L) for t in np.linspace(0, 1, 26)]; da.line(P, 255, w); dc.line(P, v, w + 1)
for i in range(130):
    cx, cy = 3*cw + r.uniform(90, cw - 90), r.uniform(90, hh - 90); R = r.uniform(26, 74); a0 = r.uniform(0, 6.28); v = int(np.clip(r.normal(160, 45), 50, 255)); T = np.linspace(0, r.uniform(4, 8), 26); P = [(cx + R*(1 - t*.06)*np.cos(a0 + t), cy + R*(1 - t*.06)*np.sin(a0 + t)*.9 + t*5) for t in T]; w = int(r.choice([5, 7, 9])); da.line(P, 255, w); dc.line(P, v, w + 1)
A = A.resize((W, H), Image.LANCZOS); C = C.resize((W, H), Image.LANCZOS); Image.merge('RGBA', (C, C, C, A)).save(OUT + '/hair.webp', quality=88, method=6, exact=True)
N = 256; y, x = np.mgrid[0:N, 0:N]; x = (x + .5)/N*2 - 1; y = (y + .5)/N*2 - 1; q = np.hypot(x, y)*.015/.0058; a = np.arctan2(y, x); n = np.interp(a, np.linspace(-np.pi, np.pi, 220), np.convolve(r.normal(size=226), np.ones(7)/7, 'valid'))
wht = np.array([.90, .87, .84])*(1 - .10*np.clip(q - 1.4, 0, 1))[..., None]; iris = np.clip(.62 + n*.55 - .35*(q > .9) + .18*(q < .55), .1, 1)
e = np.where((q < 1)[..., None], iris[..., None]*np.array([.62, .62, .62]), wht); e = np.where((q < .40)[..., None], .015, e); al = np.clip((1.04 - q)/.08, 0, 1)*np.clip((q - .38)/.05, 0, 1)
Image.fromarray((np.dstack([e, 1 - al])*255).astype(np.uint8)).save(OUT + '/eye.png')
