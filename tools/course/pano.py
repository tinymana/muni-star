"""Renders the world beyond the course: Mulligan, its downtown, the mountains, the coast and the sky. Azimuth 0 = north (-z), clockwise."""
import numpy as np, sys, math
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
OUT = sys.argv[1]
NAME = next((a[1:] for a in sys.argv[2:] if a[0] == '@'), 'mulligan'); VIEW = 'view' in sys.argv
BASE = dict(az=292, el=21, eye=82, city=1, sea='west', fog=15500., sunk=(2.5, 1.95, 1.40), ambk=(.40, .45, .60), hzA=(.60, .60, .74), hzB=(1.02, .74, .50), hk=(.66, .66, .80), midA=(.40, .55, .86), midB=(.80, .70, .66), zen=(.125, .27, .60), glow=(1.0, .52, .20), core=(1.1, .80, .46), gk=.34,
    lA=(1.12, .93, .80), lB=(1.45, .98, .60), dA=(.50, .50, .64), dB=(.78, .52, .48), op=(.55, .92), lo=(.35, .45), veg=0., mt=1.)
CFG = dict(mulligan={},
    coyote=dict(az=112, el=36, eye=70, fog=24000., sunk=(2.35, 2.12, 1.78), ambk=(.40, .50, .66), hzA=(.58, .72, .92), hzB=(.96, .93, .86), hk=(.70, .74, .84), midA=(.34, .56, .92), midB=(.60, .74, .94), zen=(.085, .25, .66), glow=(.55, .50, .40), core=(1.2, 1.1, .9), gk=.22, lA=(1.22, 1.19, 1.14), lB=(1.35, 1.28, 1.15), dA=(.66, .72, .84), dB=(.80, .80, .82), op=(.42, .62), lo=(.5, .85), veg=-.55, mt=1.25),
    harbor=dict(az=248, el=27, eye=15, sea='near', fog=6200., sunk=(1.5, 1.42, 1.30), ambk=(.56, .62, .70), hzA=(.60, .66, .72), hzB=(.86, .86, .84), hk=(.92, .94, .96), midA=(.56, .63, .71), midB=(.88, .88, .86), zen=(.40, .48, .57), glow=(.34, .33, .30), core=(.9, .88, .82), gk=.5, lA=(.92, .94, .96), lB=(1.25, 1.22, 1.14), dA=(.44, .50, .57), dB=(.60, .62, .64), op=(.85, .97), lo=(-.4, -.55), veg=.3, mt=.8),
    quarry=dict(az=286, el=15, eye=70, fog=13500., sunk=(2.9, 1.65, .95), ambk=(.40, .40, .62), hzA=(.52, .44, .62), hzB=(1.10, .56, .34), hk=(.66, .66, .80), midA=(.36, .38, .72), midB=(1.0, .56, .46), zen=(.10, .13, .40), glow=(1.25, .42, .14), core=(1.3, .72, .34), gk=.46, lA=(1.0, .62, .60), lB=(1.75, .80, .40), dA=(.38, .32, .52), dB=(.72, .34, .36), op=(.75, .95), lo=(.05, .15), veg=-.1, mt=1.1),
    lagoon=dict(az=214, el=50, eye=6, city=0, sea='all', fog=21000., sunk=(1.9, 1.85, 1.65), ambk=(.42, .52, .66), hzA=(.60, .78, .94), hzB=(.90, .95, .96), hk=(.74, .84, .94), midA=(.30, .60, .96), midB=(.52, .76, .98), zen=(.07, .27, .72), glow=(.40, .42, .40), core=(1.2, 1.15, 1.0), gk=.2, lA=(1.32, 1.32, 1.32), lB=(1.40, 1.38, 1.32), dA=(.62, .72, .86), dB=(.78, .84, .92), op=(.35, .95), lo=(.7, .40), veg=.9, mt=1.),
    moon=dict(az=255, el=20))[NAME]
Q = {**BASE, **CFG}
r = np.random.default_rng(4); SAZ, SEL = math.radians(Q['az']), math.radians(Q['el']); SUN = np.array([math.sin(SAZ)*math.cos(SEL), math.sin(SEL), -math.cos(SAZ)*math.cos(SEL)])
N = 4096
if NAME == 'moon':
    enc = lambda x: np.clip(x/1.6, 0, 1)**(1/2.2); WD, HT = 8192, 512; az = (np.arange(WD) + .5)/WD*2*math.pi; el = np.radians(14.2 - (np.arange(HT) + .5)/HT*22.4)[:, None]; g = np.random.default_rng(8); col = np.zeros((HT, WD, 3)); al = np.zeros((HT, WD)); 
    for k, (amp, base, sh) in enumerate(((3.6, 1.3, .55), (2.3, .6, .75), (1.3, .12, 1.))):  # three ranges of old, rounded mountains, lit hard from one side
        h = np.zeros(WD); 
        for f in (3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377): h += np.sin(az*f + g.uniform(0, 6.28))*g.normal(1, .25)/f**.92
        h = np.radians(base + amp*np.clip(h/h.std()*.32 + .35, 0, 1.6)); wr = ('nearest', 'wrap'); rel = sum(gaussian_filter(g.normal(size=(HT, WD)), (q*.55, q), mode=wr)*q*w for q, w in ((44, 1.), (18, .55), (7, .22), (2.6, .07))); t = el/np.maximum(h, 1e-3)
        side = -np.sin(az - SAZ); gx_ = np.gradient(rel, axis=1); gy_ = np.gradient(rel, axis=0); gx_ /= gx_.std(); gy_ /= gy_.std(); lit = np.clip(.40 - .22*np.cos(az - SAZ) + .17*gx_*np.sign(side) + .15*gy_, .015, 1)*(.62 + .38*np.clip(t, 0, 1)); m = el < h; col = np.where(m[..., None], (lit*sh*.62)[..., None]*np.array([1., .985, .955]), col); al = np.where(m, 1., al)
    Image.fromarray((np.dstack([enc(col), al])*255).round().astype(np.uint8)).save(OUT + '/horizon.webp', quality=88, method=6, exact=True)
    W2, H2 = 4096, 1024; A, E = np.meshgrid((np.arange(W2) + .5)/W2*2*math.pi, (1 - (np.arange(H2) + .5)/H2)**1.5*math.pi/2); d = np.dstack([np.sin(A)*np.cos(E), np.sin(E), -np.cos(A)*np.cos(E)]); sky = np.zeros((H2, W2, 3))
    v = lambda a, e: np.array([math.sin(a)*math.cos(e), math.sin(e), -math.cos(a)*math.cos(e)]); nrm = lambda a: a/np.linalg.norm(a)
    mw = np.exp(-(d @ nrm(np.array([.35, .55, .76])))**2/.035); c3 = sum(gaussian_filter(g.normal(size=(H2, W2)), s, mode='wrap')*s*w for s, w in ((4, .5), (12, 1), (40, 1.4))); c3 = c3/c3.std(); sky += (mw*np.clip(.55 + .32*c3, 0, 2))[..., None]*np.array([.034, .032, .040])
    for _ in range(5200):
        z = g.uniform(0, 1); a = g.uniform(0, 2*math.pi); e = math.asin(z); i = int((1 - (e/(math.pi/2))**(1/1.5))*H2); j = int(a/(2*math.pi)*W2)
        if 0 <= i < H2: b = g.pareto(1.7)*.10 + .05; sky[i, j] += min(b, 1.5)*np.array([[1, .92, .82], [.84, .92, 1], [1, 1, 1]][g.integers(3)])
    # Earth: about eight times its true size, because it is worth looking at
    ec = v(math.radians(352), math.radians(27)); rad = math.radians(7.6); mu = d @ ec; rt_ = nrm(np.cross(np.array([0, 1., 0]), ec)); up = np.cross(ec, rt_); px, py = (d @ rt_)/math.sin(rad), (d @ up)/math.sin(rad); q = px**2 + py**2; on = (mu > 0) & (q < 1); pz = np.sqrt(np.clip(1 - q, 0, 1)); P = np.dstack([px, py, pz])
    from numpy.fft import irfftn
    vol = sum(zoom(gaussian_filter(np.random.default_rng(30 + i).normal(size=(64, 64, 64)), s, mode='wrap'), 2, order=1)*w for i, (s, w) in enumerate(((7, 9.), (3.2, 2.6), (1.5, .8), (.8, .28)))); vol /= vol.std(); from scipy.ndimage import map_coordinates as mc
    tilt = np.array([[.92, .39, 0], [-.39, .92, 0], [0, 0, 1]]); K = P @ tilt; smp = lambda o, sc=(46, 46, 46): mc(vol, [K[..., 0]*sc[0] + 64 + o, K[..., 1]*sc[1] + 64, K[..., 2]*sc[2] + 64], order=1, mode='wrap')
    land = smp(0); cl = smp(31, (52, 88, 52)) + .5*smp(9, (100, 150, 100)); lat = np.abs(K[..., 1]); st_ = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1)); c = np.array([.012, .045, .15]) + 0*P; L_ = st_(.25, .42, land)[..., None]; dry = st_(.1, .45, lat)[..., None]; c = c*(1 - L_) + (np.array([.30, .22, .12])*(1 - dry) + np.array([.07, .13, .05])*dry)*L_; ice = st_(.80, .90, lat + .05*land)[..., None]; c = c*(1 - ice) + .85*ice; w = st_(.45, 1.7, cl)[..., None]; c = c*(1 - w) + .92*w
    sl = nrm(np.array([SUN @ rt_, SUN @ up, SUN @ -ec*1. + .25])); lam = np.clip(P @ sl, 0, 1); day = st_(-.04, .25, P @ sl); c = c*(lam*2.1)[..., None] + np.array([.10, .24, .62])*((1 - pz)**2.2*day*1.3)[..., None]; aa = st_(1., .985, np.sqrt(q))[..., None]*on[..., None]; sky = sky*(1 - aa) + c*aa; hal = np.where((mu > 0) & (q >= 1), np.exp(-(np.sqrt(np.maximum(q, 1)) - 1)*30), 0)*st_(-.2, .6, (px*sl[0] + py*sl[1])/np.sqrt(np.maximum(q, 1e-6))); sky += hal[..., None]*np.array([.10, .22, .50])
    sky += np.array([1., .96, .9])*(np.maximum(d @ SUN, 0)**1400*1.2 + np.maximum(d @ SUN, 0)**90*.05)[..., None]
    Image.fromarray((enc(sky)*255).clip(0, 255).round().astype(np.uint8)).save(OUT + '/sky.webp', quality=94, method=6)
    if VIEW: o = Image.new('RGB', (2048, 900)); o.paste(Image.open(OUT + '/sky.webp').resize((2048, 512)), (0, 0)); h_ = Image.open(OUT + '/horizon.webp').resize((2048, 380)); o.paste(h_.convert('RGB'), (0, 520), h_.split()[3]); o.save(f'/home/claude/scratch/shots/pano_{NAME}.png')
    sys.exit()
def nz(s, seed, n=N): q = max(1, int(s/6)); a = gaussian_filter(np.random.default_rng(seed).normal(size=(n//q + 8, n//q + 8)), s/q); a = zoom(a, q, order=1)[:n, :n] if q > 1 else a[:n, :n]; return ((a - a.mean())/a.std()).astype(np.float32)
# far map: 64 km square, 15.6 m per texel
FS = 64000.; fx = (np.arange(N)/N - .5)*FS; X, Z = np.meshgrid(fx, fx)
rid = np.zeros((N, N), np.float32); amp = 1.; prev = 1.
for i, s in enumerate((100, 52, 27, 14, 7.2, 3.8, 2.1)): q = np.clip(1 - np.abs(nz(s, 100 + i))*.62, 0, 1)**1.7; rid += q*amp*(prev if i else 1); prev = np.clip(q*1.5 + .1, .12, 1); amp *= .54
rid = np.clip((rid - np.quantile(rid, .03))/(np.quantile(rid, .995) - np.quantile(rid, .03)), 0, 1.15); az = np.arctan2(X, -Z); D = np.hypot(X, Z); st = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))
north = np.clip(np.cos(az - .25), 0, 1)**.7; m = st(8500, 15500, D*(1 + .10*nz(150, 9)))*north; hF = (.22 + rid)*1950*m*(.55 + .45*st(9500, 19000, D)); hF *= Q['mt']; hF += (.35 + rid)*300*st(5200, 7600, D)*np.clip(np.cos(az - 2.55), 0, 1)**1.5*(1 - st(11000, 14000, D)); hF += np.maximum(nz(60, 11), 0)*26*st(1500, 4000, D)
sea = st(-7800, -8600, X + 900*nz(200, 12) - .15*Z)
if Q['sea'] == 'near': sea = st(-360, -520, X + 60*nz(9, 12) + np.maximum(np.abs(Z) - 1200, 0)*-.10); hF += 9*(1 - sea)*st(300, 900, D)
if Q['sea'] == 'all':
    hF[:] = 0; isl = np.random.default_rng(12)
    for a_, q_, h_, w_ in ((-20, 9500, 760, 1500), (8, 13500, 1150, 2300), (38, 8200, 420, 1100), (74, 15500, 980, 2600), (118, 7600, 300, 900), (150, 12500, 640, 1700), (205, 10500, 520, 1500), (238, 16500, 1200, 2700), (285, 8800, 480, 1300), (318, 12000, 560, 1500)):
        x_, z_ = math.sin(math.radians(a_))*q_, -math.cos(math.radians(a_))*q_; hF = np.maximum(hF, h_*np.exp(-((X - x_)**2 + (Z - z_)**2)/(w_*.62)**2)*(.62 + .62*rid) - 22)
    hF = np.maximum(hF, 0).astype(np.float32); sea = (hF < 3).astype(np.float32)
hF = hF*(1 - sea); hF -= Q['eye']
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
if Q['sea'] == 'near': k_ = st(1500, 2300, np.hypot(Xn, Zn)); hN *= k_; cN = cN*k_[..., None] + np.array([.23, .22, .12])*(1 + .25*nz(4, 77))[..., None]*(1 - k_[..., None])
def norm(h, cell): gz_, gx_ = np.gradient(h, cell); n = np.dstack([-gx_, np.ones_like(h), -gz_]); return (n/np.linalg.norm(n, axis=2, keepdims=True)).astype(np.float32)
nF, nN = norm(hF, FS/N), norm(gaussian_filter(hN, .6), u*1.6); sl = 1 - nF[..., 1]; veg = nz(5, 30)*.5 + nz(18, 31)*.5 + Q['veg']
cF = np.array([.33, .29, .20]) + (np.array([.16, .19, .10]) - np.array([.33, .29, .20]))*st(-.5, .9, veg)[..., None]; cF = cF*(1 - st(.22, .5, sl))[..., None] + np.array([.42, .36, .31])*st(.22, .5, sl)[..., None]; cF = cF.astype(np.float32); SEA = (sea > .5)
WD, HT = 16384, 1024; E0, E1 = math.radians(-8.2), math.radians(14.2)
@njit(parallel=True, fastmath=True)
def march(hF, cF, nF, S, hN, cN, nN, FS, NS, sun, WD, HT, E0, E1, eye, SK, AK, FG, CITY, SC):
    img = np.zeros((HT, WD, 4), np.float32); n = hF.shape[0]
    for c in prange(WD):
        a = (c + .5)/WD*2*math.pi; dx, dz = math.sin(a), -math.cos(a); top = HT; d = 260.; pr = 0.
        while d < 31500 and top > 0:
            x, z = dx*d, dz*d; fu, fv = (x/FS + .5)*n - .5, (z/FS + .5)*n - .5; i, j = int(fv), int(fu); q, w = fv - i, fu - j
            h = (hF[i, j]*(1-w) + hF[i, j+1]*w)*(1-q) + (hF[i+1, j]*(1-w) + hF[i+1, j+1]*w)*q; near = abs(x) < NS*.495 and abs(z) < NS*.495 and h < 60 and CITY and not S[i, j]; b = 0.
            if near: i2, j2 = int((z/NS + .5)*n), int((x/NS + .5)*n); b = hN[i2, j2]
            e = math.atan2(h + b - eye, d); row = int((E1 - e)/(E1 - E0)*HT)
            if row < top:
                if near: k = cN[i2, j2]; m = nN[i2, j2]
                else: k = cF[i, j]; m = nF[i, j]
                l = max(0., m[0]*sun[0] + m[1]*sun[1] + m[2]*sun[2]); 
                if b > 25: l = l*.55 + .30*max(0., -(dx*sun[0] + dz*sun[2])*-1*.0 + .5*abs(m[0]*sun[0] + m[2]*sun[2]) + .35)
                R, G, B = k[0]*(l*SK[0] + AK[0]), k[1]*(l*SK[1] + AK[1]), k[2]*(l*SK[2] + AK[2])
                if S[i, j]:
                    ca = dx*math.sin(math.atan2(sun[0], -sun[2])) - dz*math.cos(math.atan2(sun[0], -sun[2])); gl = max(0., ca)**24; R, G, B = SC[0] + gl*SK[0]*.44, SC[1] + gl*SK[1]*.37, SC[2] + gl*SK[2]*.24
                f = 1 - math.exp(-(d/FG)**1.12); s_ = max(0., (dx*sun[0] + dz*sun[2])/math.sqrt(sun[0]**2 + sun[2]**2))
                for y in range(max(row, 0), top):
                    v = 1.
                    if b > 25: v = .86 + .22*((y*7 + c//3*13) % 5 > 1)
                    img[y, c, 0] = R*v; img[y, c, 1] = G*v; img[y, c, 2] = B*v; img[y, c, 3] = f
                top = max(row, 0)
            d *= 1.00125 if d > 2500 else 1.0016
    return img
im = march(hF.astype(np.float32), cF, nF, SEA, hN, cN.astype(np.float32), nN, FS, NS, SUN.astype(np.float64), WD, HT, E0, E1, 0., np.array(Q['sunk']), np.array(Q['ambk']), float(Q['fog']), bool(Q['city']), np.array(dict(near=(.20, .25, .28), all=(.10, .34, .46)).get(Q['sea'], (.30, .36, .46))))
hit = (im[..., :3].sum(2) > 0).astype(np.float32)
# haze colour by direction: the same function the game's shader uses
az = (np.arange(WD) + .5)/WD*2*math.pi; ca = np.cos(az - SAZ)*.5 + .5
def haze(ca): w = ca[..., None]**2.2; return np.array(Q['hzA'])*(1 - w) + np.array(Q['hzB'])*w
hz = haze(ca)[None]; f = im[..., 3:4]; col = im[..., :3]*(1 - f) + hz*np.array(Q['hk'])*f; col = np.where(hit[..., None] > 0, col, 0); down = lambda a: a.reshape(HT//2, 2, WD//2, 2, -1).mean((1, 3))
c2, a2 = down(col), down(hit[..., None]); c2 = c2/np.maximum(a2, 1e-3)
from scipy.ndimage import distance_transform_edt
ix = distance_transform_edt(a2[..., 0] < .02, return_distances=False, return_indices=True); c2 = c2[ix[0], ix[1]]; enc = lambda x: np.clip(x/1.6, 0, 1)**(1/2.2)  # linear/1.6 stored as gamma 2.2
out = (np.dstack([enc(c2), a2])*255).round().astype(np.uint8); Image.fromarray(out).save(OUT + '/horizon.webp', quality=88, method=6, exact=True)
# ---- sky: el 0..90 deg, linear/1.6 gamma
W2, H2 = 4096, 1024; A, E = np.meshgrid((np.arange(W2) + .5)/W2*2*math.pi, (1 - (np.arange(H2) + .5)/H2)**1.5*math.pi/2); d = np.dstack([np.sin(A)*np.cos(E), np.sin(E), -np.cos(A)*np.cos(E)]); mu = np.clip(d @ SUN, -1, 1); y = np.sin(E); ca = np.cos(A - SAZ)*.5 + .5
hz = haze(ca); mid = np.array(Q['midA'])*(1 - ca[..., None]**2) + np.array(Q['midB'])*ca[..., None]**2; zen = np.array(Q['zen']); s1, s2 = st(0, .24, y)[..., None], st(.10, .85, y)[..., None]; sky = hz*(1 - s1) + mid*s1; sky = sky*(1 - s2) + zen*s2
sky += np.array(Q['glow'])*(np.maximum(mu, 0)**9*Q['gk'])[..., None] + np.array(Q['core'])*(np.maximum(mu, 0)**110*.75)[..., None]
def fb(s, seed): return nz(s, seed, 2048)
F1 = sum(fb(s, 200 + i)*a for i, (s, a) in enumerate(((95, 1.), (46, .55), (22, .30), (11, .17), (5, .09), (2.5, .05))))/1.55; F2 = sum(fb(s, 220 + i)*a for i, (s, a) in enumerate(((60, 1.), (24, .5), (9, .25), (4, .12))))/1.4
from scipy.ndimage import map_coordinates
def layer(F, k, sx, sz, off, lo, hi):
    t = 1/(y + .055); u, v = d[..., 0]*t*k*sx + off, d[..., 2]*t*k*sz + off; wrap = lambda q: np.abs(((q/2048) % 2) - 1)*2047; s = lambda a, b: map_coordinates(F, [wrap(v + b), wrap(u + a)], order=1); n = s(0, 0); den = st(lo, hi, n); ds = SUN[[0, 2]]/np.hypot(SUN[0], SUN[2]); lit = np.zeros_like(n)
    for q in (10, 24, 46): lit += st(lo, hi, s(ds[0]*q, ds[1]*q))/3
    return den, lit
for F, k, sx, sz, off, lo, hi, op in ((F2, 95, 1.0, .42, 300, Q['lo'][0], Q['lo'][0] + 1.75, Q['op'][0]), (F1, 210, .80, 1.0, 900, Q['lo'][1], Q['lo'][1] + 1.05, Q['op'][1])):
    den, lit = layer(F, k, sx, sz, off, lo, hi); al = den*op*st(.012, .10, y); g = np.clip(1 - lit*1.0, 0, 1)[..., None]; w = ca[..., None]**1.5; light = np.array(Q['lA'])*(1 - w) + np.array(Q['lB'])*w; dark = np.array(Q['dA'])*(1 - w) + np.array(Q['dB'])*w; c = dark*(1 - g) + light*g; c += (np.maximum(mu, 0)**14*(1 - den)*1.4)[..., None]*np.array(Q['glow'])*1.2; far = st(.16, .02, y)[..., None]; c = c*(1 - far*.55) + hz*far*.55; sky = sky*(1 - al[..., None]) + c*al[..., None]
Image.fromarray((enc(sky)*255 + r.uniform(-.5, .5, sky.shape)).clip(0, 255).round().astype(np.uint8)).save(OUT + '/sky.webp', quality=90, method=6)
def pv(c):
    x = np.linspace(0, 1, 1400); h = out[:, :, :3].astype(float); i = np.arange(c*8192//360 - 1100, c*8192//360 + 1100) % 8192; b = out[:, i]; bg = (enc(haze(np.cos(np.radians(i*360/8192) - SAZ)*.5 + .5))*255)[None]; a = b[..., 3:]/255; return (b[..., :3]*a + bg*(1 - a)).astype(np.uint8)
if VIEW: a = Image.fromarray(np.vstack([pv(20), pv(Q['az']), pv(150)])).resize((2048, 700)); o = Image.new('RGB', (2048, 1212)); o.paste(a, (0, 512)); o.paste(Image.open(OUT + '/sky.webp').resize((2048, 512)), (0, 0)); o.save(f'/home/claude/scratch/shots/pano_{NAME}.png')
