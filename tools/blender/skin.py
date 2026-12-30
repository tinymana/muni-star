"""Paints the skin maps in texture space from the 3D position of every texel."""
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mh
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates, distance_transform_edt
SEX, OUT = sys.argv[1], sys.argv[2]; FEM = SEX == 'female'
d = np.load(f'{OUT}/{SEX}_parts.npz') if False else None
import json
u = f'macrodetails/universal-{SEX}-young-'; r = 'macrodetails/%s-' + SEX + '-young'
P = ({u+'averagemuscle-averageweight': 1, r % 'caucasian': .5, r % 'african': .35, r % 'asian': .15} if FEM else {u+'averagemuscle-averageweight': 1, r % 'caucasian': .7, r % 'african': .15, r % 'asian': .15})
V = mh.to_b(mh.shape(P)); Fc = [f for f in mh.FACES if f[0] == 'body']; rng = np.random.default_rng(5)
def raster(N, u0, v0, us, vs):
    pos = np.zeros((N, N, 3), np.float32); m = np.zeros((N, N), bool)
    for _, f, t in Fc:
        q = (mh.VT[t] - [u0, v0])/[us, vs]; 
        if q.max(0).min() < 0 or q.min(0).max() > 1: continue
        for tri in ((0, 1, 2), (0, 2, 3)) if len(f) == 4 else ((0, 1, 2),):
            a, b, c = (q[i]*[N, -N] + [0, N] for i in tri); x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, N), min(y1, N)
            if x1 <= x0 or y1 <= y0: continue
            X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); de = (b[1]-c[1])*(a[0]-c[0]) + (c[0]-b[0])*(a[1]-c[1])
            if abs(de) < 1e-9: continue
            l0 = ((b[1]-c[1])*(X-c[0]) + (c[0]-b[0])*(Y-c[1]))/de; l1 = ((c[1]-a[1])*(X-c[0]) + (a[0]-c[0])*(Y-c[1]))/de; l2 = 1-l0-l1; ok = (l0 > -.02) & (l1 > -.02) & (l2 > -.02)
            pos[y0:y1, x0:x1][ok] = (l0[..., None]*V[f[tri[0]]] + l1[..., None]*V[f[tri[1]]] + l2[..., None]*V[f[tri[2]]])[ok]; m[y0:y1, x0:x1] |= ok
    i = distance_transform_edt(~m, return_distances=False, return_indices=True); return pos[i[0], i[1]], m
def mask(n, N, u0, v0, us, vs):
    im = np.asarray(Image.open(f'{mh.D}/textures/mpfb_{n}.jpg').convert('L'), np.float32)/255; H = im.shape[0]
    X, Y = np.meshgrid((np.arange(N) + .5)/N*us + u0, 1 - (v0 + (1 - (np.arange(N) + .5)/N)*vs)); return map_coordinates(im, [Y*H, X*H], order=1)
def noise(N, s, seed): return (lambda a: (a - a.mean())/a.std())(gf(np.random.default_rng(seed).normal(size=(N, N)), s, mode='wrap'))
ss = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))
N = 1024; box = (.625, .14, .375, .70); p, m = raster(N, *box); x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x)
e = V[mh.group('helper-l-eye')].mean(0); lips = mask('lips', N, *box); lid = mask('eyelids', N, *box); ear = mask('ears', N, *box)
lm = (lips > .5) & m; lc = p[lm].mean(0); lw = ax[lm].max(); nz = V[mh.group('body')]; nose = nz[(np.abs(nz[:, 0]) < .004) & (nz[:, 2] > lc[2] + .01) & (nz[:, 2] < e[2])]; nose = nose[np.argmin(nose[:, 1])]; chin = lc[2] - .042; crown = V[:13380, 2].max()
print('eye', e.round(3), 'lips', lc.round(3), lw.round(3), 'nose', nose.round(3), 'mask px', m.sum())
val = .93 + .022*noise(N, 1.0, 1) + .03*noise(N, 14, 2) + .02*noise(N, 50, 3)
fr = ss(-.02, -.09, y)*ss(chin - .03, chin, z)
cheek = np.exp(-(((ax - .042)/.022)**2 + ((z - (nose[2] + .004))/.022)**2))*fr; nt = np.exp(-((ax/.018)**2 + ((z - nose[2])/.016)**2))*ss(nose[1] + .05, nose[1] + .01, y)
red = .55*cheek + .5*nt + .5*ear + .12*(noise(N, 20, 5) > .3)*fr; red = gf(red, 2) + .06*noise(N, 6, 6)
val -= .05*np.exp(-(((ax - .034)/.02)**2 + ((z - (e[2] - .017))/.007)**2))*fr  # under-eye
bx = (ax - .012)/(.052 - .012); bz = e[2] + (.0215 if FEM else .0195) + .0065*np.sin(np.clip(bx, 0, 1)*2.2) - .004*np.clip(bx, 0, 1)**3; hw = (.0036 if FEM else .0056)*(1.0 - .62*np.clip(bx, 0, 1)**1.6)*(.72 + .28*np.clip(bx*5, 0, 1))
wob = x*0 + noise(N, 2, 8)*.0006; st = np.sin((ax*np.cos(.55) - (z - bz)*np.sin(.55)*np.sign(1))*5200 + noise(N, 3, 9)*1.6)*.5 + .5
brow = np.exp(-np.abs((z - bz + wob)/hw)**3)*ss(-.04, .10, bx)*ss(1.06, .86, bx)*fr*(.34 + .56*st)*(.86 + .14*np.clip(noise(N, 1.4, 21), -1, 1))
lash = np.clip(lid*1.0, 0, 1); d_e = np.sqrt(((ax - e[0])/.0175)**2 + ((z - e[2] - .0005)/.0085)**2); line = np.exp(-((d_e - .92)/.16)**2)*fr*(z > e[2] - .001)
brow = np.clip(brow + .75*line, 0, 1)
zl = np.interp(ax, [0, .022, .03, .045, .058, .068, .075], [nose[2] - .012, nose[2] - .013, lc[2] + .004, lc[2] + .002, nose[2] - .004, e[2] - .01, e[2] + .02]); beard = ss(.004, -.006, z - zl)*ss(chin - .045, chin - .012, z + .35*np.clip(y + .06, 0, .05))*ss(.03, .0, y)*(1 - gf(lips, 1.5))*(1 - np.exp(-((ax/.012)**2 + ((z - (lc[2] - .017))/.004)**2))*.25)
ep = p[(ear > .5) & m & (ax > .05)]; ey, ez0, ez1 = np.quantile(ep[:, 1], .03), np.quantile(ep[:, 2], .02), np.quantile(ep[:, 2], .98); print('ear front', ey.round(3), 'z', ez0.round(3), ez1.round(3))
beard *= ss(ey - .001, ey - .009, y + np.where(z < ez0 + .004, -.022, 0)*ss(ez0 + .010, ez0 - .012, z))*(1 - ss(.02, .3, gf(ear, 3)))  # stops in front of the ear; the shader draws the hairs
beard = np.clip(gf(beard, 7)*(1 - gf(lips, 1.2)), 0, 1)
hl = np.interp(-(y - e[1]), [-.2, -.115, -.066, -.052, -.030, 0], [e[2] - .055, e[2] - .045, e[2] - .012, e[2] + .024, e[2] + .046, e[2] + .056]); front = np.where(y < e[1] + .022, e[2] + .052 + .01*np.cos(ax*40), hl); scalp = ss(-.004, .010, z - front + noise(N, 2.5, 12)*.002)*(1 - ear)
im0 = np.stack([val, np.clip(red, 0, 1), brow], -1); im1 = np.stack([beard, scalp, np.clip(lips, 0, 1)*(1 if FEM else .55)], -1)
sv = lambda a, f: Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)).save(f, quality=90, method=6)
sv(im0, f'{OUT}/{SEX}_head0.webp'); sv(im1, f'{OUT}/{SEX}_head1.webp')
N = 512; p, m = raster(N, 0, 0, 1, 1); nails = mask('fingernails', N, 0, 0, 1, 1); val = .93 + .02*noise(N, .8, 1) + .03*noise(N, 8, 2) + .05*nails; elb = np.zeros((N, N)); sv(np.stack([val, np.clip(.10 + .07*noise(N, 6, 3) + .25*nails, 0, 1), elb], -1), f'{OUT}/{SEX}_body0.webp')
