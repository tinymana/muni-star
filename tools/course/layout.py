"""Turns hole recipes (lengths, turns, hazards measured along the hole) into a routed nine: finds places for every hole so
none overlap, each green is near the next tee, and one and nine sit by the clubhouse. Then finds cart paths that keep off the grass."""
import math, heapq, json, os, numpy as np
from numba import njit
CLUB = dict(pads=[(-92, 286, 19, 13), (-52, 316, 8, 7), (-18, 262, 3, 3)], buildings=[('clubhouse', -92, 286, 90), ('barn', -52, 316, 180), ('starter', -18, 262, 0)], start=(-44, 258, 80), lobby=(-52, 250), range=(128, 232), beds=[(-73, 276, 2, 9, 16), (-73, 300, 2, 6, 10), (-18, 268, 5, 1.2, 8)])

def route(legs, step=2.):
    """points and headings along a hole in its own frame: tee at 0,0, first leg runs up +v; bends are rounded"""
    s = [0]; h = [0.]; a = 0
    for i, (l, t) in enumerate(legs): a += t if i else 0; s.append(s[-1] + l); h.append(math.radians(a))
    L = s[-1]; S = np.arange(0, L + step, step); H = np.zeros(len(S)); r = 34.
    for i in range(1, len(legs)): u = np.clip((S - s[i] + r)/(2*r), 0, 1); H += (h[i+1] - h[i])*u*u*(3 - 2*u)
    x = np.concatenate([[0], np.cumsum(np.sin(H[:-1])*step)]); v = np.concatenate([[0], np.cumsum(np.cos(H[:-1])*step)]); return S, np.stack([x, v], 1), H, L

def place(pts, st):  # local (right, forward) to world with heading st[2]
    c, s = math.cos(st[2]), math.sin(st[2]); return np.stack([st[0] + pts[:, 0]*c + pts[:, 1]*s, st[1] + pts[:, 0]*s - pts[:, 1]*c], 1)

@njit(cache=True)
def e_hole(k, P, R, off, cnt, X, b, obs, nobs):
    e = 0.
    for i in range(off[k], off[k] + cnt[k]):
        x, z, r = P[i, 0], P[i, 1], R[i]; m = r + 8.
        for d in (b[0] + m - x, x - b[1] + m, b[2] + m - z, z - b[3] + m):
            if d > 0: e += d*d*.6
        for j in range(nobs):
            dx = max(abs(x - obs[j, 0]) - obs[j, 2], 0.); dz = max(abs(z - obs[j, 1]) - obs[j, 3], 0.); d = r*.8 + 3 - math.sqrt(dx*dx + dz*dz)
            if d > 0: e += d*d*2. + 40
        for q in range(len(off)):
            if q == k: continue
            for j in range(off[q], off[q] + cnt[q]):
                dx, dz = x - P[j, 0], z - P[j, 1]; w = r + R[j]; d2 = dx*dx + dz*dz
                if d2 < w*w: d = w - math.sqrt(d2); e += d*d*.5
    return e

@njit(cache=True)
def anneal(seed, LP, R, off, cnt, ends, b, obs, club, pull, iters, st0):
    np.random.seed(seed); n = len(off); st = st0.copy(); P = np.zeros_like(LP)
    def put(k, s):
        c, q = math.cos(s[2]), math.sin(s[2])
        for i in range(off[k], off[k] + cnt[k]): P[i, 0] = s[0] + LP[i, 0]*c + LP[i, 1]*q; P[i, 1] = s[1] + LP[i, 0]*q - LP[i, 1]*c
    def links(s_):
        e = 0.; px, pz = club[0], club[1]
        for k in range(n):
            d = math.hypot(s_[k, 0] - px, s_[k, 1] - pz); t = 52. if k else 60.; e += max(0., d - t)**2*(.45 if k else .8) + max(0., 34 - d)**2*2
            c, q = math.cos(s_[k, 2]), math.sin(s_[k, 2]); px = s_[k, 0] + ends[k, 0]*c + ends[k, 1]*q; pz = s_[k, 1] + ends[k, 0]*q - ends[k, 1]*c
            if pull[k, 2] > 0: e += pull[k, 2]*(((s_[k, 0] + px)/2 - pull[k, 0])**2*pull[k, 3] + ((s_[k, 1] + pz)/2 - pull[k, 1])**2*pull[k, 4])
        d = math.hypot(px - club[2], pz - club[3]); return e + max(0., d - 45.)**2*.8
    for k in range(n): put(k, st[k])
    E = np.zeros(n); lk = links(st); best = 1e18; bs = st.copy(); X = P
    for it in range(iters):
        T = 9000.*(1 - it/iters)**3 + 2.; k = np.random.randint(n); old = st[k].copy(); e0 = e_hole(k, P, R, off, cnt, X, b, obs, len(obs)); g = (1 - it/iters)*.92 + .08; u = np.random.random()
        if u < .10: st[k, 2] += math.pi + np.random.normal()*.4
        elif u < .16: st[k, 0] = np.random.uniform(b[0], b[1]); st[k, 1] = np.random.uniform(b[2], b[3])
        else: st[k, 0] += np.random.normal()*70*g; st[k, 1] += np.random.normal()*70*g; st[k, 2] += np.random.normal()*.8*g
        put(k, st[k]); e1 = e_hole(k, P, R, off, cnt, X, b, obs, len(obs)); l1 = links(st); d = (e1 - e0) + (l1 - lk)
        if d < 0 or np.random.random() < math.exp(-d/T): lk = l1
        else: st[k] = old; put(k, old)
        if it % 200 == 0 and it > iters*.5:
            t = lk
            for q in range(n): t += e_hole(q, P, R, off, cnt, X, b, obs, len(obs))*.5
            if t < best: best = t; bs = st.copy()
    return best, bs

def solve(spec, bounds, base=(0, 0), rlen=212, seeds=14, iters=260000, pulls=None, cache=None, extra=3., obstacles=()):
    key = json.dumps([spec, bounds, base, rlen, pulls, extra, obstacles], default=str)
    if cache and os.path.exists(cache):
        c = json.load(open(cache))
        if c['key'] == key: return np.array(c['st'])
    LP, R, off, cnt, ends = [], [], [], [], []
    for h in spec:
        S, P, H, L = route(h['legs']); i = np.arange(0, len(S), 8); p = P[i]; w = np.interp(S[i]/L, np.linspace(0, 1, len(h['w'])), h['w']) + 6 + extra; w = np.where(S[i] < 28, 13., w); r = list(w); p = list(p); p.append(P[-1]); r.append(max(h['green'][:2]) + 11)
        for f in h.get('water', []): q, hd = at(S, P, H, f[0], f[1]); p.append(q); r.append(max(f[2], f[3])*.9 + 3)
        off.append(len(LP)); cnt.append(len(p)); LP += [list(map(float, q)) for q in p]; R += r; ends.append(P[-1])
    bx, bz = base; rx, rz = CLUB['range'][0] + bx, CLUB['range'][1] + bz; obs = np.array([[rx, rz - rlen/2, 46, rlen/2 + 16], [-62 + bx, 294 + bz, 56, 40]] + [list(o) for o in obstacles], float); club = np.array([-20. + bx, 236. + bz, -40. + bx, 246. + bz]); pull = np.zeros((len(spec), 5))
    for k, v in (pulls or {}).items(): pull[int(k)] = v
    b = np.array(bounds, float); res = []
    for s in range(seeds):
        g = np.random.default_rng(s); st0 = np.stack([g.uniform(b[0], b[1], len(spec)), g.uniform(b[2], b[3], len(spec)), g.uniform(0, 6.28, len(spec))], 1); res.append(anneal(s, np.array(LP), np.array(R), np.array(off), np.array(cnt), np.array(ends), b, obs, club, pull, iters, st0))
    res.sort(key=lambda r: r[0]); print('layout scores', [int(r[0]) for r in res[:6]])
    if cache: json.dump(dict(key=key, st=res[0][1].tolist()), open(cache, 'w'))
    return res[0][1]

def at(S, P, H, s, o):
    s = s*S[-1] if abs(s) <= 1.2 else s if s > 0 else S[-1] + s; i = int(np.clip(np.searchsorted(S, s), 0, len(S)-1)); h = H[i]; e = max(0, s - S[-1]); return P[i] + np.array([math.cos(h), -math.sin(h)])*o + np.array([math.sin(h), math.cos(h)])*e, h

def holes(spec, st, base=(0, 0)):
    """world-space holes in the form bake.py wants, plus their water"""
    out, water = [], []
    for n, (h, t) in enumerate(zip(spec, st), 1):
        S, P, H, L = route(h['legs']); W = place(P, t); wd = lambda q: place(np.array([q]), t)[0]; hd = math.degrees(t[2]) % 360; g = h['green']; ap = math.degrees(t[2] + H[-1]) % 360; par = h['par']
        segs = h.get('fw') or [((36 if par > 3 else L*.62)/L, 1 - (max(g[:2]) + 13)/L)]; paths = []
        for a, b, *w_ in segs:
            q = []
            for u in np.linspace(a, b, max(3, int((b - a)*L/42))): p = wd(at(S, P, H, u*L, 0)[0]); q.append((float(p[0]), float(p[1]), float(w_[0]) if w_ else float(np.interp(u, np.linspace(0, 1, len(h['w'])), h['w']))))
            paths.append(q)
        rot = t[2] + H[-1]; def_ = lambda f: (lambda p, q: (float(p[0]), float(p[1]), f[2], f[3], t[2] + q + (f[4] if len(f) > 4 else 0)))(wd(at(S, P, H, f[0], f[1])[0]), at(S, P, H, f[0], f[1])[1])
        gc = W[-1]; d = np.array([math.sin(rot), -math.cos(rot)]); greens = [(float(gc[0]), float(gc[1]), g[0], g[1], rot + (g[2] if len(g) > 2 else 0))]
        for e in h.get('lobes', []): p = gc + d*e[0] + np.array([-d[1], d[0]])*e[1]; greens.append((float(p[0]), float(p[1]), e[2], e[3], rot))
        bk = [def_(f) for f in h.get('sand', [])]
        for f in h.get('gsand', []): p = gc + d*f[0] + np.array([-d[1], d[0]])*f[1]; bk.append((float(p[0]), float(p[1]), f[2], f[3], rot + (f[4] if len(f) > 4 else 0)))
        water += [def_(f) for f in h.get('water', [])]
        out.append(dict(n=n, par=par, name=h['name'], tee=[round(float(t[0]), 1), round(float(t[1]), 1)], paths=paths, path=paths[0], line=[(float(a), float(b)) for a, b in W[::8]] + [tuple(map(float, gc))], green=greens, bunkers=bk, heading=round(hd, 1), approach=round(ap, 1), **{k: v for k, v in h.items() if k in ('lift', 'raise', 'tilt', 'cross')}))
    return out, water

def carts(hs, F, G, S, T, WT, PT0, pads, bounds, start, rng_tee, tx, wet=60., steep=None):
    """cart parking spots and one continuous path: tee, landing area, green, next tee. A* over a 4 m grid that hates fairways."""
    X0, X1, Z0, Z1 = bounds; k = int(4/tx); c = np.full(F[::k, ::k].shape, 1.); f, g, s, t, w = (A[::k, ::k] for A in (F, G, S, T, WT)); c += 5*np.clip(1 - (f - 5)/8, 0, 1) + (f < 1.5)*22 + (g < 7)*400 + (s < 3)*150 + (t < 5)*160 + (w < 4)*wet
    H_, W_ = c.shape; gx = X0 + np.arange(W_)*4; gz = Z0 + np.arange(H_)*4; e = np.minimum(np.minimum(gx - X0, X1 - gx)[None], np.minimum(gz - Z0, Z1 - gz)[:, None]); c += (e < 12)*60 + (e < 20)*4
    if steep is not None: c += steep[::k, ::k]
    for x, z, a, b in pads: c[(abs(gz - z) < b + 2)[:, None] & (abs(gx - x) < a + 2)[None]] += 500
    cell = lambda p: (int(np.clip(round((p[1] - Z0)/4), 0, H_-1)), int(np.clip(round((p[0] - X0)/4), 0, W_-1))); val = lambda p: c[cell(p)]
    def walk(a, b):
        A, B = cell(a), cell(b); D = {A: 0}; U = {}; Q = [(0, A)]
        while Q:
            _, n = heapq.heappop(Q)
            if n == B: break
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    m = (n[0] + di, n[1] + dj)
                    if (di or dj) and 0 <= m[0] < H_ and 0 <= m[1] < W_:
                        v = D[n] + (c[n] + c[m])*.5*math.hypot(di, dj)
                        if v < D.get(m, 1e18): D[m] = v; U[m] = n; heapq.heappush(Q, (v + math.hypot(m[0] - B[0], m[1] - B[1]), m))
        p = [B]
        while p[-1] != A: p.append(U[p[-1]])
        return [(gx[j], gz[i]) for i, j in p[::-1]]
    way = [(start[0] - 14, start[1] + 42), (start[0], start[1])]; prev = np.array(way[-1])
    for h in hs:
        a = math.radians(h['heading']); d = np.array([math.sin(a), -math.cos(a)]); r = np.array([-d[1], d[0]]); tee = np.array(h['tee']); o = [(val(tee + r*q*13 - d*b) + np.hypot(*(tee + r*q*13 - prev))*.05, q, b) for q in (-1, 1) for b in (3, 6, 0)]; _, q, b = min(o); p = tee + r*q*13 - d*b; h['cart'] = [round(float(p[0]), 1), round(float(p[1]), 1)]; way.append(tuple(p + r*q*2.5)); L = h['line']; sd = q
        if h['par'] > 3:
            for u in ((.5,) if h['par'] == 4 else (.36, .68)):
                i = int(u*(len(L) - 2)); m = np.array(L[i]); v = np.array(L[i+1]) - m; v /= np.hypot(*v); rr = np.array([-v[1], v[0]]); way.append(tuple(min((m + rr*sg*w_ for sg in (-1, 1) for w_ in (24, 28, 32)), key=lambda p: val(p) + (0 if np.dot(p - m, rr)*sd > 0 else 1.5))))
        a = math.radians(h['approach']); d = np.array([math.sin(a), -math.cos(a)]); r = np.array([-d[1], d[0]]); gc = np.array(h['green'][0][:2]); p = min((gc + r*sg*w_ - d*4 for sg in (-1, 1) for w_ in (22, 26, 30)), key=lambda p: val(p) + (0 if sg_(p, gc, r)*sd > 0 else 1.)); way.append(tuple(p)); prev = p
    way.append((start[0] - 14, start[1] + 42)); full = []
    for a, b in zip(way, way[1:]): full += walk(a, b)[:-1]
    full.append(way[-1])
    def smooth(p):
        P = np.array(p, float); K = P.copy()
        for _ in range(14): K[1:-1] = K[1:-1]*.5 + (K[:-2] + K[2:])*.25
        return [tuple(map(float, q)) for q in K[::4]] + [tuple(map(float, K[-1]))]
    side = walk((start[0], start[1]), (rng_tee[0] + 4, rng_tee[1] + 11)); return [smooth(full), smooth(side)]
def sg_(p, gc, r): return float(np.dot(p - gc, r))
