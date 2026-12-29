"""Renders the world beyond the course: Mulligan, its downtown, the mountains, the coast and the sky. Azimuth 0 = north (-z), clockwise."""
import numpy as np, sys, math
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
OUT = sys.argv[1]; r = np.random.default_rng(4); SAZ, SEL = math.radians(292), math.radians(21); SUN = np.array([math.sin(SAZ)*math.cos(SEL), math.sin(SEL), -math.cos(SAZ)*math.cos(SEL)])
N = 4096
def nz(s, seed, n=N): q = max(1, int(s/6)); a = gaussian_filter(np.random.default_rng(seed).normal(size=(n//q + 8, n//q + 8)), s/q); a = zoom(a, q, order=1)[:n, :n] if q > 1 else a[:n, :n]; return ((a - a.mean())/a.std()).astype(np.float32)
# far map: 64 km square, 15.6 m per texel
FS = 64000.; fx = (np.arange(N)/N - .5)*FS; X, Z = np.meshgrid(fx, fx)
rid = np.zeros((N, N), np.float32); amp = 1.; prev = 1.
for i, s in enumerate((100, 52, 27, 14, 7.2, 3.8, 2.1)): q = np.clip(1 - np.abs(nz(s, 100 + i))*.62, 0, 1)**1.7; rid += q*amp*(prev if i else 1); prev = np.clip(q*1.5 + .1, .12, 1); amp *= .54
rid = np.clip((rid - np.quantile(rid, .03))/(np.quantile(rid, .995) - np.quantile(rid, .03)), 0, 1.15); az = np.arctan2(X, -Z); D = np.hypot(X, Z); st = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))
north = np.clip(np.cos(az - .25), 0, 1)**.7; m = st(8500, 15500, D*(1 + .10*nz(150, 9)))*north; hF = (.22 + rid)*1950*m*(.55 + .45*st(9500, 19000, D)); hF += (.35 + rid)*300*st(5200, 7600, D)*np.clip(np.cos(az - 2.55), 0, 1)**1.5*(1 - st(11000, 14000, D)); hF += np.maximum(nz(60, 11), 0)*26*st(1500, 4000, D)
sea = st(-7800, -8600, X + 900*nz(200, 12) - .15*Z); hF = hF*(1 - sea); hF -= 82
# near map: 16 km square, 3.9 m per texel
NS = 16384.; n_ = (np.arange(N)/N - .5)*NS; Xn, Zn = np.meshgrid(n_, n_); hN = np.zeros((N, N), np.float32); cN = np.zeros((N, N, 3), np.float32); u = NS/N
bx, bz = 105., 62.; rot = .12; U, W = Xn*math.cos(rot) + Zn*math.sin(rot), -Xn*math.sin(rot) + Zn*math.cos(rot); road = ((U % bx) < 9) | ((W % (bz*2)) < 9) | ((U % (bx*8)) < 20) | ((W % (bz*16)) < 20)
g = nz(2.2, 20); t = nz(1.6, 21); green = nz(26, 22); cN[:] = np.array([.30, .30, .20]); cN += (g*.05)[..., None]; cN[t > .35] = [.115, .165, .075]; hN[t > .35] = 7 + 3*t[t > .35]
cx, cz = np.floor(U/21).astype(int), np.floor(W/20).astype(int); hh = np.random.default_rng(5).random((1024, 1024)).astype(np.float32); hs = hh[cx % 1024, cz % 1024]; fxu, fzu = U/21 - cx, W/20 - cz; house = (fxu > .16) & (fxu < .80) & (fzu > .2) & (fzu < .78) & (hs > .20) & (green < 1.15); pal = np.array([[.62, .56, .48], [.70, .66, .60], [.46, .27, .20], [.52, .34, .25], [.40, .37, .35], [.74, .72, .69]], np.float32); hN[house] = (4.5 + hs*3)[house]; cN[house] = pal[(hs*997 % 6).astype(int)][house]
cN[road] = [.25, .24, .235]; hN[road] = 0
def bld(x, z, w, d, h, c, k=0):
    i0, i1, j0, j1 = int((z - d/2)/u + N/2), int((z + d/2)/u + N/2), int((x - w/2)/u + N/2), int((x + w/2)/u + N/2); s = np.s_[max(i0, 0):max(i1, i0+1), max(j0, 0):max(j1, j0+1)]; hN[s] = np.maximum(hN[s], h); cN[s] = c
for _ in range(5200):
    a, q = r.uniform(0, 2*math.pi), 700 + 7000*math.sqrt(r.uniform()); x, z = math.sin(a)*q, -math.cos(a)*q; big = r.uniform() < .07; c = r.uniform(.42, .78)*np.array([1, .97, .92]); bld(x, z, r.uniform(24, 85), r.uniform(24, 70), r.uniform(20, 46) if big else r.uniform(7, 16), c)
da = math.radians(27); dcx, dcz = math.sin(da)*2600, -math.cos(da)*2600; tw = []
for i in range(120):
    p = r.normal(size=2)*[330, 280]; core = math.exp(-(p[0]**2 + p[1]**2)/(250**2)); h = 40 + 330*core*r.uniform(.42, 1.0) + r.uniform(0, 34); w, d = r.uniform(26, 48), r.uniform(26, 44); tw.append((h, p, w, d))
for h, p, w, d in sorted(tw, key=lambda q: q[0]):
    c = np.array([[.50, .54, .60], [.66, .62, .56], [.40, .46, .55], [.72, .70, .67], [.34, .38, .45], [.58, .50, .44]][r.integers(6)])*np.array([.60, .66, .78])*r.uniform(.7, 1.1); bld(dcx + p[0], dcz + p[1], w, d, h, c)
    if h > 120: bld(dcx + p[0], dcz + p[1], w*.62, d*.62, h*1.09, c*1.05)
    if h > 190: bld(dcx + p[0], dcz + p[1], 5, 5, h*1.24, c*.6)
def norm(h, cell): gz_, gx_ = np.gradient(h, cell); n = np.dstack([-gx_, np.ones_like(h), -gz_]); return (n/np.linalg.norm(n, axis=2, keepdims=True)).astype(np.float32)
nF, nN = norm(hF, FS/N), norm(gaussian_filter(hN, .6), u*1.6); sl = 1 - nF[..., 1]; veg = nz(5, 30)*.5 + nz(18, 31)*.5
cF = np.array([.33, .29, .20]) + (np.array([.16, .19, .10]) - np.array([.33, .29, .20]))*st(-.5, .9, veg)[..., None]; cF = cF*(1 - st(.22, .5, sl))[..., None] + np.array([.42, .36, .31])*st(.22, .5, sl)[..., None]; cF = cF.astype(np.float32); SEA = (sea > .5)
WD, HT = 16384, 1024; E0, E1 = math.radians(-8.2), math.radians(14.2)
@njit(parallel=True, fastmath=True)
def march(hF, cF, nF, S, hN, cN, nN, FS, NS, sun, WD, HT, E0, E1, eye):
    img = np.zeros((HT, WD, 4), np.float32); n = hF.shape[0]
    for c in prange(WD):
        a = (c + .5)/WD*2*math.pi; dx, dz = math.sin(a), -math.cos(a); top = HT; d = 260.; pr = 0.
        while d < 31500 and top > 0:
            x, z = dx*d, dz*d; fu, fv = (x/FS + .5)*n - .5, (z/FS + .5)*n - .5; i, j = int(fv), int(fu); q, w = fv - i, fu - j
            h = (hF[i, j]*(1-w) + hF[i, j+1]*w)*(1-q) + (hF[i+1, j]*(1-w) + hF[i+1, j+1]*w)*q; near = abs(x) < NS*.495 and abs(z) < NS*.495 and h < 60 and not S[i, j]; b = 0.
            if near: i2, j2 = int((z/NS + .5)*n), int((x/NS + .5)*n); b = hN[i2, j2]
            e = math.atan2(h + b - eye, d); row = int((E1 - e)/(E1 - E0)*HT)
            if row < top:
                if near: k = cN[i2, j2]; m = nN[i2, j2]
                else: k = cF[i, j]; m = nF[i, j]
                l = max(0., m[0]*sun[0] + m[1]*sun[1] + m[2]*sun[2]); 
                if b > 25: l = l*.55 + .30*max(0., -(dx*sun[0] + dz*sun[2])*-1*.0 + .5*abs(m[0]*sun[0] + m[2]*sun[2]) + .35)
                R, G, B = k[0]*(l*2.5 + .40), k[1]*(l*1.95 + .45), k[2]*(l*1.40 + .60)
                if S[i, j]:
                    ca = dx*math.sin(math.atan2(sun[0], -sun[2])) - dz*math.cos(math.atan2(sun[0], -sun[2])); gl = max(0., ca)**24; R, G, B = .30 + gl*1.1, .36 + gl*.72, .46 + gl*.34
                f = 1 - math.exp(-(d/15500.)**1.12); s_ = max(0., (dx*sun[0] + dz*sun[2])/math.sqrt(sun[0]**2 + sun[2]**2))
                for y in range(max(row, 0), top):
                    v = 1.
                    if b > 25: v = .86 + .22*((y*7 + c//3*13) % 5 > 1)
                    img[y, c, 0] = R*v; img[y, c, 1] = G*v; img[y, c, 2] = B*v; img[y, c, 3] = f
                top = max(row, 0)
            d *= 1.00125 if d > 2500 else 1.0016
    return img
im = march(hF.astype(np.float32), cF, nF, SEA, hN, cN.astype(np.float32), nN, FS, NS, SUN.astype(np.float64), WD, HT, E0, E1, 0.)
hit = (im[..., :3].sum(2) > 0).astype(np.float32)
# haze colour by direction: the same function the game's shader uses
az = (np.arange(WD) + .5)/WD*2*math.pi; ca = np.cos(az - SAZ)*.5 + .5
def haze(ca): w = ca[..., None]**2.2; return np.array([.60, .60, .74])*(1 - w) + np.array([1.02, .74, .50])*w
hz = haze(ca)[None]; f = im[..., 3:4]; col = im[..., :3]*(1 - f) + hz*np.array([.66, .66, .80])*f; col = np.where(hit[..., None] > 0, col, 0); down = lambda a: a.reshape(HT//2, 2, WD//2, 2, -1).mean((1, 3))
c2, a2 = down(col), down(hit[..., None]); c2 = c2/np.maximum(a2, 1e-3)
from scipy.ndimage import distance_transform_edt
ix = distance_transform_edt(a2[..., 0] < .02, return_distances=False, return_indices=True); c2 = c2[ix[0], ix[1]]; enc = lambda x: np.clip(x/1.6, 0, 1)**(1/2.2)  # linear/1.6 stored as gamma 2.2
out = (np.dstack([enc(c2), a2])*255).round().astype(np.uint8); Image.fromarray(out).save(OUT + '/horizon.webp', quality=88, method=6, exact=True)
# ---- sky: el 0..90 deg, linear/1.6 gamma
W2, H2 = 4096, 1024; A, E = np.meshgrid((np.arange(W2) + .5)/W2*2*math.pi, (1 - (np.arange(H2) + .5)/H2)**1.5*math.pi/2); d = np.dstack([np.sin(A)*np.cos(E), np.sin(E), -np.cos(A)*np.cos(E)]); mu = np.clip(d @ SUN, -1, 1); y = np.sin(E); ca = np.cos(A - SAZ)*.5 + .5
hz = haze(ca); mid = np.array([.40, .55, .86])*(1 - ca[..., None]**2) + np.array([.80, .70, .66])*ca[..., None]**2; zen = np.array([.125, .27, .60]); s1, s2 = st(0, .24, y)[..., None], st(.10, .85, y)[..., None]; sky = hz*(1 - s1) + mid*s1; sky = sky*(1 - s2) + zen*s2
sky += np.array([1.0, .52, .20])*(np.maximum(mu, 0)**9*.34)[..., None] + np.array([1.1, .80, .46])*(np.maximum(mu, 0)**110*.75)[..., None]
def fb(s, seed): return nz(s, seed, 2048)
F1 = sum(fb(s, 200 + i)*a for i, (s, a) in enumerate(((95, 1.), (46, .55), (22, .30), (11, .17), (5, .09), (2.5, .05))))/1.55; F2 = sum(fb(s, 220 + i)*a for i, (s, a) in enumerate(((60, 1.), (24, .5), (9, .25), (4, .12))))/1.4
from scipy.ndimage import map_coordinates
def layer(F, k, sx, sz, off, lo, hi):
    t = 1/(y + .055); u, v = d[..., 0]*t*k*sx + off, d[..., 2]*t*k*sz + off; wrap = lambda q: np.abs(((q/2048) % 2) - 1)*2047; s = lambda a, b: map_coordinates(F, [wrap(v + b), wrap(u + a)], order=1); n = s(0, 0); den = st(lo, hi, n); ds = SUN[[0, 2]]/np.hypot(SUN[0], SUN[2]); lit = np.zeros_like(n)
    for q in (10, 24, 46): lit += st(lo, hi, s(ds[0]*q, ds[1]*q))/3
    return den, lit
for F, k, sx, sz, off, lo, hi, op in ((F2, 95, 1.0, .42, 300, .35, 2.1, .55), (F1, 210, .80, 1.0, 900, .45, 1.5, .92)):
    den, lit = layer(F, k, sx, sz, off, lo, hi); al = den*op*st(.012, .10, y); g = np.clip(1 - lit*1.0, 0, 1)[..., None]; w = ca[..., None]**1.5; light = np.array([1.12, .93, .80])*(1 - w) + np.array([1.45, .98, .60])*w; dark = np.array([.50, .50, .64])*(1 - w) + np.array([.78, .52, .48])*w; c = dark*(1 - g) + light*g; c += (np.maximum(mu, 0)**14*(1 - den)*1.4)[..., None]*np.array([1.2, .7, .35]); far = st(.16, .02, y)[..., None]; c = c*(1 - far*.55) + hz*far*.55; sky = sky*(1 - al[..., None]) + c*al[..., None]
Image.fromarray((enc(sky)*255 + r.uniform(-.5, .5, sky.shape)).clip(0, 255).round().astype(np.uint8)).save(OUT + '/sky.webp', quality=90, method=6)
def pv(c):
    x = np.linspace(0, 1, 1400); h = out[:, :, :3].astype(float); i = np.arange(c*8192//360 - 1100, c*8192//360 + 1100) % 8192; b = out[:, i]; bg = (enc(haze(np.cos(np.radians(i*360/8192) - SAZ)*.5 + .5))*255)[None]; a = b[..., 3:]/255; return (b[..., :3]*a + bg*(1 - a)).astype(np.uint8)
Image.fromarray(np.vstack([pv(20), pv(292), pv(150)])).save('/home/claude/scratch/shots/pano.png') if len(sys.argv) > 2 else None
Image.open(OUT + '/sky.webp').resize((2200, 550)).save('/home/claude/scratch/shots/sky.png') if len(sys.argv) > 2 else None
