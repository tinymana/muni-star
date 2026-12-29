"""Bakes a whole 9-hole property: heights, surface maps, trees and hole data. x east, z south, metres."""
import sys, os, json, math, importlib, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt, minimum_filter
sys.path.insert(0, __file__.rsplit('/', 1)[0]); C = importlib.import_module(sys.argv[1]); OUT = sys.argv[2]
O = lambda k, d=None: getattr(C, k, d); os.makedirs(OUT, exist_ok=True)
X0, X1, Z0, Z1 = C.BOUNDS; TX = .5; CELL = 1.25; W, H = int((X1-X0)/TX), int((Z1-Z0)/TX); rng = np.random.default_rng(C.SEED)
gx = X0 + (np.arange(W) + .5)*TX; gz = Z0 + (np.arange(H) + .5)*TX; X, Z = np.meshgrid(gx, gz); X = X.astype(np.float32); Z = Z.astype(np.float32)
def noise(scale, seed): a = gaussian_filter(np.random.default_rng(seed).normal(size=(H//4 + 2, W//4 + 2)), scale/TX/4, mode='reflect'); a = (a - a.mean())/a.std(); return map_coordinates(a, np.mgrid[0:H, 0:W]/4., order=1).astype(np.float32)
ss = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))
def spline(P, n=24):
    P = np.array(P, float); Q = np.vstack([2*P[0] - P[1], P, 2*P[-1] - P[-2]]); out = []
    for i in range(1, len(Q)-2):
        for t in np.linspace(0, 1, n, endpoint=False): a, b, c, d = Q[i-1:i+3]; out.append(.5*(2*b + (c - a)*t + (2*a - 5*b + 4*c - d)*t*t + (3*b - a - 3*c + d)*t**3))
    return np.array(out + [P[-1]])
def dpath(P, widths=None):
    """distance to a polyline minus its half width"""
    D = np.full((H, W), 1e3, np.float32); w = widths if widths is not None else np.zeros(len(P)); m = 30
    for i in range(len(P)-1):
        a, b = P[i], P[i+1]; r = max(w[i], w[i+1]) + m; x0, x1 = int((min(a[0], b[0]) - r - X0)/TX), int((max(a[0], b[0]) + r - X0)/TX); z0, z1 = int((min(a[1], b[1]) - r - Z0)/TX), int((max(a[1], b[1]) + r - Z0)/TX); s = np.s_[max(z0, 0):max(z1, 0), max(x0, 0):max(x1, 0)]
        v = b - a; L = v @ v + 1e-9; t = np.clip(((X[s] - a[0])*v[0] + (Z[s] - a[1])*v[1])/L, 0, 1); D[s] = np.minimum(D[s], np.hypot(X[s] - a[0] - v[0]*t, Z[s] - a[1] - v[1]*t) - (w[i] + (w[i+1] - w[i])*t))
    return D
def blob(b):
    x, z, rx, rz, r = b; c, s = math.cos(r), math.sin(r); dx, dz = X - x, Z - z; lx, lz = dx*c + dz*s, -dx*s + dz*c; k = np.hypot(lx/rx, lz/rz); g = np.hypot(lx/rx**2, lz/rz**2); return np.where(k < 1e-3, -min(rx, rz), (k - 1)*k/np.maximum(g, 1e-6)).astype(np.float32)
def smin(a, b, k): h = np.clip(.5 + .5*(b - a)/k, 0, 1); return b + (a - b)*h - k*h*(1 - h)
lo, hi = noise(14, 5), noise(5, 6); F = np.full((H, W), 1e3, np.float32); G = F.copy(); S = F.copy(); T = F.copy(); WT = F.copy(); holes = []
for i, h in enumerate(C.HOLES):
    for pp in h.get('paths', [h['path']]): P = spline([p[:2] for p in pp]); w = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(pp)), [p[2] for p in pp]); F = np.minimum(F, dpath(P, w) + lo*2.0 + hi*.5)
    g = np.full((H, W), 1e3, np.float32)
    for b in h['green']: g = smin(g, blob(b), 4) if g.min() < 900 else blob(b)
    h['_g'] = g = g + hi*.55; G = np.minimum(G, g)
    for b in h['bunkers']: S = np.minimum(S, blob(b) + hi*.8 + lo*.3)
    a = math.radians(h['heading']); d = np.array([math.sin(a), -math.cos(a)]); r = np.array([-d[1], d[0]])
    for k, off in enumerate((0, 16)):
        c = np.array(h['tee']) + d*(off + (4 if off else 0))*(1 if h['par'] > 3 else .7); u, v = (X - c[0])*r[0] + (Z - c[1])*r[1], (X - c[0])*d[0] + (Z - c[1])*d[1]; q = np.maximum(np.abs(u) - 3.4, np.abs(v) - 4.2); o = np.hypot(np.maximum(np.abs(u) - 2.2, 0), np.maximum(np.abs(v) - 3., 0)) - 1.2; T = np.minimum(T, o)
for w in C.WATER: WT = smin(WT, blob(w), 10) if WT.min() < 900 else blob(w)
WT = WT + lo*2.4 + hi*.4
R = C.RANGE; rx, rz = R['tee']; q = np.maximum(np.abs(X - rx) - 26, np.abs(Z - rz) - 5); RT = q; T = np.minimum(T, RT); rf = np.maximum(np.abs(X - rx) - 40 + lo*2, np.maximum(rz - R['len'] - Z, Z - rz + 12)); F = np.minimum(F, rf + hi*.6)
for d_ in R['greens']: c = blob((rx + d_[1], rz - d_[0], 7, 6, .2)) + hi*.4; G = np.minimum(G, c)
PT = np.full((H, W), 1e3, np.float32)
if O('AUTO'):
    import layout
    if O('SEA'): WT = np.minimum(WT, C.SEA(X, Z) + lo*3)
    if O('WASH'): D = np.full((H, W), 1e3, np.float32); [np.copyto(D, np.minimum(D, dpath(spline([q[:2] for q in p]), np.interp(np.linspace(0, 1, 24*(len(p)-1)+1), np.linspace(0, 1, len(p)), [q[2] for q in p])))) for p in C.WASH]; WASHD = np.maximum.reduce([D + lo*2.6 + hi*.7, 11 - G, 13 - T] + [8 - (np.maximum(np.abs(X - a) - c, np.abs(Z - b) - d)) for a, b, c, d in C.PADS]); S = np.minimum(S, WASHD)
    if O('ISLANDS'): WET0 = np.full((H, W), -9., np.float32)
    C.PATHS = layout.carts(C.HOLES, F, G, S, T, WT, None, C.PADS, C.BOUNDS, C.START, C.RANGE['tee'], TX, wet=O('WETCOST', 60.))
for p in C.PATHS: PT = np.minimum(PT, dpath(spline(p, 14)) - 1.25)
F = np.where(G < 6, np.minimum(F, G - 5.5), F)
if O('ISLANDS'):  # land is only what the holes, the paths and the clubhouse need
    m_ = C.ISLANDS; home = np.minimum.reduce([np.maximum(np.abs(X - a) - c, np.abs(Z - b) - d) - 13 for a, b, c, d in C.PADS] + [np.hypot(X - C.START[0], Z - C.START[1]) - 30]); land = np.minimum.reduce([F - m_, G - m_ - 1, T - 7., PT - 2.6, S - 2.5, home]); WT = -(smin(land, land, 1) + lo*2.6 + hi*.6); WT = np.maximum.reduce([WT, 1.2 - PT, 3 - T, 4.5 - G])
elif O('AUTO') and (WT < 0).any(): WT = np.maximum(WT, 1.2 - PT)  # causeways
# ---- height
base = noise(95, 1)*3.6 + noise(42, 2)*1.5 + noise(16, 3)*.34*ss(-4, 14, F) + (Z/(Z1 - Z0))*C.TILT
if O('shape'): base = C.shape(base, X, Z, dict(F=F, G=G, T=T, PT=PT, S=S, WT=WT, RT=rf, noise=noise, ss=ss, gauss=gaussian_filter))
for x, z, r, a in C.HILLS: base += a*np.exp(-((X - x)**2 + (Z - z)**2)/r**2)
at = lambda A, x, z: float(A[int(np.clip((z - Z0)/TX, 0, H-1)), int(np.clip((x - X0)/TX, 0, W-1))])
y = base.astype(np.float32); y += ss(2, 14, F)*ss(34, 16, F)*np.maximum(0, noise(11, 9))*O('MOUNDS', .75)*ss(8, 20, WT)  # mounds beside fairways
WL = O('WL') if O('WL') is not None else float(np.median(base[WT < 0])) - 1.3 if (WT < 0).any() else -99
SH = O('SHORE', (60, 5, .35, 9)); k = ss(SH[0], SH[1], WT); y = y*(1 - k) + (WL + .8 + np.clip(y - WL, -.4, SH[3])*SH[2])*k; y = np.where(WT < 5, y*(1 - ss(5, -.3, WT)) + (WL - .18)*ss(5, -.3, WT), y); y = np.where(WT < 0, WL - .18 - 1.6*ss(0, -7, WT), y)
for h in C.HOLES:
    g = h['_g']; cx, cz = h['green'][0][:2]; a = math.radians(h['heading']); ga = h.get('approach', h['heading']); a = math.radians(ga); d = (math.sin(a), -math.cos(a)); h0 = max(at(y, cx, cz) + h.get('raise', .7), WL + 1.3); al, ac = (X - cx)*d[0] + (Z - cz)*d[1], (X - cx)*-d[1] + (Z - cz)*d[0]
    gs = h0 + al*h.get('tilt', .018) + ac*h.get('cross', .004) + noise(7, 40 + h['n'])*C.UNDULATE + noise(15, 60 + h['n'])*C.UNDULATE*1.2; y = y*(1 - ss(13, .5, g)) + gs*ss(13, .5, g)
for d_ in R['greens']: c = np.hypot(X - rx - d_[1], Z - rz + d_[0]); y += .9*ss(14, 5, c)
if O('AUTO'):  # each tee keeps its own height, eases out over a slope that suits its lift, and the forward tee stays out of the way
    y0 = y.copy(); GM = ss(1.5, 9, np.minimum(G, F + 3)); SM = gaussian_filter(y, 9)
    for h in C.HOLES:
        a = math.radians(h['heading']); d = np.array([math.sin(a), -math.cos(a)]); L_ = h.get('lift', .6)
        for off in (16, 0):
            c = np.array(h['tee']) + d*(off + (4 if off else 0))*(1 if h['par'] > 3 else .7); t = at(y0, *c) + L_*(.75 if off == 0 else .28); rr = 9 + max(0, L_ - 2)*2.1*(1 if off == 0 else .3); q = np.hypot(X - c[0], Z - c[1]); D = np.where(q < 8, np.minimum(T, q), np.maximum(q - 4.5, 0)); D = np.where(T < 0, np.where(q < 8, 0, D), D); k = ss(rr, .3, D)*np.where(q < 7, 1, GM); y = y*(1 - k) + t*k
else:
    tee_y = {}
    for h in C.HOLES:
        a = math.radians(h['heading']); d = np.array([math.sin(a), -math.cos(a)])
        for off in (0, 16): c = np.array(h['tee']) + d*(off + (4 if off else 0))*(1 if h['par'] > 3 else .7); t = at(y, *c) + h.get('lift', .6)*.75*(1 if off == 0 else .5); q = np.hypot(X - c[0], Z - c[1]); D = np.where(q < 24, T, 99); y = y*(1 - ss(10, .2, D)) + t*ss(10, .2, D)
t = at(y, rx, rz) + .5; y = y*(1 - ss(6, .2, RT)) + t*ss(6, .2, RT)
ys = gaussian_filter(y, 5); y = y*(1 - ss(3.5, .3, PT)) + (ys - .03)*ss(3.5, .3, PT)
fl = gaussian_filter(y, 14)
for x, z, rx_, rz_ in C.PADS: q = np.maximum(np.abs(X - x) - rx_, np.abs(Z - z) - rz_); t = at(fl, x, z); y = y*(1 - ss(9, 0, q)) + t*ss(9, 0, q)
if O('WASH'): WASHD = np.where(PT > .5, WASHD, 99); y -= 1.1*ss(.5, -4, WASHD)
if O('craters'): y += C.craters(X, Z, F, G, T, PT, ss, rng)
BD = O('BDEPTH', .95); sd = np.where((T > .5) & (PT > .5), S if not O('WASH') else np.where(WASHD < S + .01, 99, S), 99); y -= BD*ss(.35, -2.6, sd); y += BD*.21*ss(1.8, .5, sd)*ss(-.1, .6, sd)
y = np.where(WT > .8, np.maximum(y, WL + .08), y)
nx, nz = int((X1 - X0)/CELL) + 1, int((Z1 - Z0)/CELL) + 1; hx, hz = np.meshgrid(X0 + np.arange(nx)*CELL, Z0 + np.arange(nz)*CELL); HG = map_coordinates(gaussian_filter(y, .7), [(hz - Z0)/TX - .5, (hx - X0)/TX - .5], order=1, mode='nearest'); lo_, hi_ = float(HG.min()), float(HG.max()); np.round((HG - lo_)/(hi_ - lo_)*65535).astype('<u2').tofile(OUT + '/height.bin')
# ---- planting
trees = []; pts = []; edge = lambda x, z: min(x - X0, X1 - x, z - Z0, Z1 - z); zone = noise(48, 21); dens = noise(24, 22)
nearest = {}
def ok(x, z, r):
    a, b = int(x//10), int(z//10)
    return all((x - q[0])**2 + (z - q[1])**2 > max(r, q[2])**2 for i in (-1, 0, 1) for j in (-1, 0, 1) for q in nearest.get((a+i, b+j), []))
def put(sp, x, z, s, r): nearest.setdefault((int(x//10), int(z//10)), []).append((x, z, r)); trees.append([sp, round(x, 2), round(z, 2), round(s, 3), round(float(rng.uniform(0, 6.28)), 2), round(float(rng.uniform()), 2)])
lines = []
for h in C.HOLES: P = np.array(h['line']) if 'line' in h else spline([[*h['tee']]] + [p[:2] for p in h['path']] + [h['green'][0][:2]], 10); lines.append(P)
CL = np.full((H, W), 1e3, np.float32)
for P in lines: CL = np.minimum(CL, dpath(P))
free = lambda x, z, f, g=14, t=9: at(F, x, z) > f and at(G, x, z) > g and at(S, x, z) > 5 and at(WT, x, z) > 5 and at(T, x, z) > t and at(PT, x, z) > 3 and all(max(abs(x - p[0]) - p[2], abs(z - p[1]) - p[3]) > 5 for p in C.PADS) and max(abs(x - rx) - 44, max(rz - R['len'] - 12 - z, z - rz - 14)) > 0
for cx, cz, n, sp, spread in C.GROVES:  # hand-placed groups
    for _ in range(n*6):
        if n <= 0: break
        x, z = cx + rng.normal()*spread, cz + rng.normal()*spread
        if X0 + 3 < x < X1 - 3 and Z0 + 3 < z < Z1 - 3 and free(x, z, 3, 9, 7) and ok(x, z, 4.5): put(sp, x, z, rng.uniform(.85, 1.2), 4.5); n -= 1
MIX, DN, EDGE = O('MIX'), O('DENSITY', 1.), O('EDGE', 1.); yw = np.hypot(*np.gradient(gaussian_filter(y, 2), TX))
for _ in range(15000 if DN else 0):
    x, z = rng.uniform(X0 + 2, X1 - 2), rng.uniform(Z0 + 2, Z1 - 2); f = at(F, x, z); e = edge(x, z)
    if not free(x, z, 6.5 + rng.uniform(0, 5)) or at(CL, x, z) < 23: continue
    p = .015 + .075*ss(7, 26, f) + .06*max(0, at(dens, x, z)) + .10*(f < 13); p = max(p*DN, (.8 if e < 20 else .3 if e < 34 else 0)*EDGE)
    if rng.uniform() > p or at(yw, x, z) > .7: continue
    zn = at(zone, x, z); w = at(WT, x, z); u = rng.uniform(); sp = 'palm' if (w < 30 and u < .45) or (zn > .95 and u < .8) or u < .07 else 'euc' if zn < -.25 or e < 26 and u < .55 else 'oak'; sp = str(rng.choice(['oak', 'euc', 'palm'], p=MIX)) if MIX else sp; r = {'oak': 8.2, 'euc': 6.8, 'palm': 5.2}[sp]
    if ok(x, z, r*(.8 if e < 26 else 1)): put(sp, x, z, rng.uniform(.8, 1.2) if sp != 'palm' else rng.uniform(.72, 1.25), r)
for _ in range(O('SHOREPALMS', 0)):  # palms leaning over the beaches
    x, z = rng.uniform(X0 + 2, X1 - 2), rng.uniform(Z0 + 2, Z1 - 2); w = at(WT, x, z)
    if w > 1.6 and at(F, x, z) > 3 and at(G, x, z) > 6 and at(S, x, z) > 2 and at(T, x, z) > 6 and at(PT, x, z) > 1.6 and at(CL, x, z) > 11 and ok(x, z, 4.6) and max(abs(x - rx) - 42, max(rz - R['len'] - 8 - z, z - rz - 9)) > 0 and all(max(abs(x - p[0]) - p[2], abs(z - p[1]) - p[3]) > 3 for p in C.PADS): put('palm', x, z, rng.uniform(.6, 1.1), 4.6)
nt = len(trees); bs = []
def small(sp, x, z, s): bs.append([sp, round(x, 2), round(z, 2), round(s, 3), round(float(rng.uniform(0, 6.28)), 2), round(float(rng.uniform()), 2)])
for _ in range(O('SHOREN', 9000)):  # lake edge: reeds and boulders
    x, z = rng.uniform(X0, X1), rng.uniform(Z0, Z1); w = at(WT, x, z)
    if .2 < w < 2.6 and at(F, x, z) > 2 and at(G, x, z) > 4: small('rock' if rng.uniform() < O('SHOREROCK', .52) else 'grass', x, z, rng.uniform(.6, 1.7))
for h in C.HOLES:  # planting beside each tee
    a = math.radians(h['heading']); d = np.array([math.sin(a), -math.cos(a)]); r = np.array([-d[1], d[0]])
    for sg in (-1, 1):
        for _ in range(7): p = np.array(h['tee']) + r*sg*rng.uniform(8.5, 13) + d*rng.uniform(-9, 6); (small((lambda q: q[rng.integers(len(q))])(O('TEEBED', ['boug', 'purple', 'grass', 'purple'])), *p, rng.uniform(.8, 1.25)) if at(PT, *p) > 1.4 and at(F, *p) > 1 else None)
for x, z, sx, sz, n in C.BEDS:
    for _ in range(n): p = (x + rng.uniform(-sx, sx), z + rng.uniform(-sz, sz)); small((lambda q: q[rng.integers(len(q))])(O('TEEBED', ['boug', 'purple', 'hedge', 'grass'])), *p, rng.uniform(.8, 1.3))
SC = O('SCRUB', dict(n=5200, p=.10, mix=dict(hedge=.55, grass=.45), f=11, cl=27))
for _ in range(SC['n']):
    x, z = rng.uniform(X0 + 2, X1 - 2), rng.uniform(Z0 + 2, Z1 - 2)
    if (free(x, z, SC['f'], 14, 11) if not O('ISLANDS') else at(WT, x, z) > 1.2 and at(F, x, z) > 2 and at(G, x, z) > 5 and at(T, x, z) > 5 and at(PT, x, z) > 1.4 and at(S, x, z) > 1.5) and at(CL, x, z) > SC['cl'] and (edge(x, z) < 34 or rng.uniform() < SC['p']): small(str(rng.choice(list(SC['mix']), p=list(SC['mix'].values()))), x, z, rng.uniform(.8, 1.5)*SC.get('s', 1))
m = np.ones((H, W), bool)
LT = np.zeros((H, W), np.float32)
for sp, x, z, s, _, _ in trees:
    r = {'oak': 5.6, 'euc': 4.4, 'palm': 1.8}[sp]*s*1.25; i0, i1, j0, j1 = int((z - r - Z0)/TX), int((z + r - Z0)/TX), int((x - r - X0)/TX), int((x + r - X0)/TX); q = np.s_[max(i0, 0):max(i1, 0), max(j0, 0):max(j1, 0)]; LT[q] = np.maximum(LT[q], np.clip(1.15 - np.hypot(X[q] - x, Z[q] - z)/r, 0, 1))
enc = lambda d: np.clip(np.round((d/16 + .5)*255), 0, 255).astype(np.uint8)
Image.fromarray(np.dstack([enc(F), enc(np.where(T < G, 99, G)), enc(S)])).save(OUT + '/surf0.png', optimize=True); Image.fromarray(np.dstack([enc(WT), enc(PT), (np.round(np.clip(gaussian_filter(LT, 1.5), 0, 1)*15)*17).astype(np.uint8)])).save(OUT + '/surf1.png', optimize=True); Image.fromarray(enc(T)).save(OUT + '/surf2.png', optimize=True)
# ---- holes
def pins(h):
    g = h['_g']; e = g < -4.0; ii = np.argwhere(e); gzv, gxv = np.gradient(gaussian_filter(y, 2.), TX); s = np.hypot(gxv, gzv); out = []
    a = math.radians(h.get('approach', h['heading'])); d = np.array([math.sin(a), -math.cos(a)]); P = np.stack([X0 + (ii[:, 1] + .5)*TX, Z0 + (ii[:, 0] + .5)*TX], 1); al = P @ d; sl = s[ii[:, 0], ii[:, 1]]
    for q in (.2, .5, .8): t = np.quantile(al, q); c = np.abs(al - t)*.25 + sl*O('PINSL', 160) + rng.uniform(0, 1.2, len(al)) + sum((np.hypot(*(P - o).T) < O('PINGAP', 5))*O('PINW', 9) for o in out) if len(out) else np.abs(al - t)*.25 + sl*O('PINSL', 160); out.append(P[np.argmin(c)])
    return [[round(float(v), 2) for v in p] for p in out], float(sl.min())
tot = 0
for h, P in zip(C.HOLES, lines):
    L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); pn, sl = pins(h); holes.append(dict(n=h['n'], par=h['par'], name=h['name'], tee=h['tee'], heading=h['heading'], approach=h.get('approach', h['heading']), green=[round(v, 1) for v in h['green'][0][:2]], pins=pn, yards=int(round(L/.9144)), route=[[round(float(a), 1), round(float(b), 1)] for a, b in P[::4]] + [h['green'][0][:2]], cart=h['cart'])); tot += L/.9144; print(h['n'], 'par', h['par'], int(L/.9144), 'yds', pn, 'slope', round(sl, 3))
json.dump(dict(id=C.ID, name=C.NAME, city='Mulligan', tier=C.TIER, slope=C.SLOPE, bounds=[X0, X1, Z0, Z1], cell=CELL, nx=nx, nz=nz, hlo=lo_, hhi=hi_, tx=TX, tw=W, th=H, water=WL, sun=C.SUN, wind=C.WIND, stimp=C.STIMP, holes=holes, range=dict(tee=[rx, rz], len=R['len'], greens=R['greens']), paths=[[[round(float(a), 1), round(float(b), 1)] for a, b in spline(p, 6)] for p in C.PATHS], pads=C.PADS, buildings=C.BUILDINGS, start=C.START, trees=trees, small=bs, theme=O('THEME', {}), phys=O('PHYS', {}), lobby=O('LOBBY', (-52, 250)), sky=O('SKY', '')), open(OUT + '/course.json', 'w'), separators=(',', ':'))
print('total', int(tot), 'yds; trees', nt, 'small', len(bs), 'height', round(lo_, 1), round(hi_, 1), 'water', round(WL, 2))
pv = np.zeros((H, W, 3), np.float32) + [.16, .27, .10]; sh = np.clip(.75 + (np.gradient(gaussian_filter(y, 1.5), axis=1)*-2.2 + np.gradient(gaussian_filter(y, 1.5), axis=0)*-1.4), .3, 1.4)
for A, c in ((F, (.30, .48, .17)), (T, (.42, .62, .25)), (G, (.50, .72, .32)), (S, (.90, .82, .60)), (PT, (.62, .60, .56)), (WT, (.18, .36, .50))): pv = np.where((A < 0)[..., None], c, pv)
pv *= sh[..., None]; im = Image.fromarray((np.clip(pv, 0, 1)*255).astype(np.uint8)); from PIL import ImageDraw; dr = ImageDraw.Draw(im)
for sp, x, z, s, _, _ in trees: r = {'oak': 5.5, 'euc': 4, 'palm': 2.2}[sp]*s/TX; a, b = (x - X0)/TX, (z - Z0)/TX; dr.ellipse((a - r, b - r, a + r, b + r), fill={'oak': (24, 58, 22), 'euc': (52, 78, 44), 'palm': (70, 108, 40)}[sp])
for h in holes: a, b = (h['tee'][0] - X0)/TX, (h['tee'][1] - Z0)/TX; dr.text((a + 12, b - 12), str(h['n']), fill=(255, 255, 0), font_size=40)
im.resize((W//2, H//2), Image.LANCZOS).save(sys.argv[3]) if len(sys.argv) > 3 else None
