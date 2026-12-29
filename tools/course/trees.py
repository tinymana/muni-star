"""Tree and shrub meshes built from the foliage atlas. Y up, metres. Vertex colour: rgb tint/occlusion, a = wind sway."""
import numpy as np, json, math, sys
OUT = sys.argv[1]
def rect(i, inset=(.01, .01, .99, .99)): x, y = i % 4/4, i//4/3; return (x + inset[0]/4, y + inset[1]/3, x + inset[2]/4, y + inset[3]/3)
class B:
    def __init__(s, seed): s.r = np.random.default_rng(seed); s.p, s.n, s.u, s.c, s.i = [], [], [], [], []
    def tube(s, P, R, tile, seg=8, sway=(0, 0), vs=2.2, tint=1.):
        P = np.array(P, float); x0, y0, x1, y1 = rect(tile, (.02, .02, .98, .98)); L = np.r_[0, np.linalg.norm(np.diff(P, axis=0), axis=1).cumsum()]; up = None
        # split so bark can repeat inside the atlas tile
        for a in range(len(P)-1):
            d = P[a+1] - P[a]; ln = np.linalg.norm(d); k = max(1, int(math.ceil(ln/vs)))
            for q in range(k):
                base = len(s.p); t0, t1 = q/k, (q+1)/k; fl = q % 2
                for t, v in ((t0, y0 if fl else y1), (t1, y1 if fl else y0)):
                    c = P[a] + d*t; r = R[a] + (R[a+1] - R[a])*t; D = d/ln
                    if a+1 < len(P)-1 and t == 1: D = P[a+2] - P[a]; D /= np.linalg.norm(D)
                    if a > 0 and t == 0: D = P[a+1] - P[a-1]; D /= np.linalg.norm(D)
                    if up is None: up = np.array([0, 0, 1.]) if abs(D[2]) < .9 else np.array([1., 0, 0])
                    e = up - D*(up @ D); e /= np.linalg.norm(e); f = np.cross(D, e); sw = sway[0] + (sway[1] - sway[0])*((L[a] + ln*t)/max(L[-1], 1e-6))
                    for j in range(seg+1): g = j/seg*2*math.pi; n = e*math.cos(g) + f*math.sin(g); s.p.append(c + n*r); s.n.append(n); w = abs((j/seg*2) % 2 - 1); s.u.append((x0 + (x1 - x0)*w, v)); s.c.append((tint, tint, tint, sw))
                for j in range(seg): o = base + j; w = seg + 1; s.i += [o, o+w, o+1, o+1, o+w, o+w+1]
    def card(s, c, right, up, nrm, rc, col, sway, bend=0):
        b = len(s.p); x0, y0, x1, y1 = rc
        for (a, e, u, v) in ((-1, -1, x0, y1), (1, -1, x1, y1), (1, 1, x1, y0), (-1, 1, x0, y0)): s.p.append(c + right*a + up*e); s.n.append(nrm if np.ndim(nrm) == 1 else nrm[len(s.p) - 1 - b]); s.u.append((u, v)); s.c.append((*col, sway))
        s.i += [b, b+1, b+2, b, b+2, b+3]
    def out(s): return dict(p=np.array(s.p, np.float32), n=np.array(s.n, np.float32), u=np.array(s.u, np.float32), c=np.clip(np.array(s.c, np.float32), 0, 2)/2, i=np.array(s.i, np.uint32))
def unit(v): return v/(np.linalg.norm(v) + 1e-9)
def rnd(r): return unit(r.normal(size=3))
def canopy(b, cl, tiles, size, per, heart, hy, droop=False, inset=(.01, .01, .99, .99), tint=(1, 1, 1), sway=.6):
    top = max(c[1] + q for c, q in cl); bot = min(c[1] - q for c, q in cl); C = np.array([c for c, _ in cl]); Q = np.array([q for _, q in cl])
    for c, q in cl:
        for _ in range(int(per*(q/2.)**2) + 3):
            d = rnd(b.r); d[1] = d[1] if d[1] > -.35 else -d[1]*.5; d = unit(d); p = c + d*q*b.r.uniform(.55, 1.0)*[1, .82, 1]; k = rnd(b.r)
            if droop: up = unit(np.array([b.r.normal()*.25, 1, b.r.normal()*.25])); n = unit(d*[1, .2, 1] + k*.5); right = unit(np.cross(up, n)); n = np.cross(right, up)
            else: n = unit(d*1.0 + k*.55); right = unit(np.cross(n, k + [.01, 0, 0])); up = np.cross(n, right)
            z = size*b.r.uniform(.75, 1.2); ln = unit(unit(p - c)*.65 + unit(p - np.array(heart))*.65 + [0, .22, 0])
            inside = min(1, np.min(np.linalg.norm((p - C)/Q[:, None], axis=1) + 1.2*(np.arange(len(C)) == np.argmin(np.linalg.norm(p - C, axis=1)))) if len(C) > 1 else 1); h = (p[1] - bot)/(top - bot); ao = (.50 + .62*h**.8)*(.72 + .28*inside); v = ao*b.r.uniform(.88, 1.12); w = b.r.uniform(-.05, .05)
            b.card(p, right*z, up*z*(1.05 if droop else 1), ln, rect(tiles[b.r.integers(len(tiles))], inset), (v*tint[0]*(1 + w), v*tint[1], v*tint[2]*(1 - w)), sway*(.4 + .6*h))
def limb(b, a, e, r0, r1, tile, seg, bow=.12, sw=(.05, .4), tint=1.):
    a, e = np.array(a, float), np.array(e, float); L = np.linalg.norm(e - a); k = b.r.normal(size=3)*L*bow; P = [a, a + (e - a)*.35 + k*.8 + [0, L*.05, 0], a + (e - a)*.7 + k*.6, e]; b.tube(P, [r0, r0*.72 + r1*.28, r0*.4 + r1*.6, r1], tile, seg, sw, tint=tint); return P
def oak(seed, H=9.5, W=5.2):
    b = B(seed); r = b.r; fk = np.array([r.normal()*.25, 2.3 + r.uniform(0, .5), r.normal()*.25]); b.tube([(0, -.6, 0), (.02, .25, 0), (fk*[.5, .55, .5]), fk], [.62, .43, .36, .34], 9, 10, (0, .05)); cl = []
    n = 5
    for i in range(n):
        a = i/n*2*math.pi + r.normal()*.25; o = W*r.uniform(.52, .70); e = np.array([math.cos(a)*o, H*r.uniform(.50, .68), math.sin(a)*o]); P = limb(b, fk, e, .23, .07, 9, 7); cl.append((e, r.uniform(1.8, 2.3)))
        for _ in range(2): a2 = a + r.uniform(-.65, .65); o2 = W*r.uniform(.62, .86); e2 = np.array([math.cos(a2)*o2, H*r.uniform(.44, .70), math.sin(a2)*o2]); limb(b, P[2], e2, .10, .035, 9, 5); cl.append((e2, r.uniform(1.4, 1.9)))
    for _ in range(4): a = r.uniform(0, 6.28); o = W*r.uniform(.05, .36); e = np.array([math.cos(a)*o, H*r.uniform(.74, .86), math.sin(a)*o]); limb(b, fk, e, .15, .04, 9, 5); cl.append((e, r.uniform(1.7, 2.1)))
    canopy(b, cl, [0, 1], 1.05, 19, (0, H*.5, 0), H); return b.out()
def euc(seed, H=19.):
    b = B(seed); r = b.r; ln = r.uniform(-1, 1, 2)*1.1; fk = np.array([ln[0]*.6, H*r.uniform(.26, .34), ln[1]*.6]); b.tube([(0, -.6, 0), (.03, .4, .02), fk*[.45, .55, .45], fk], [.66, .47, .37, .33], 10, 10, (0, .08), 2.6, 1.05); cl = []; m = r.integers(3, 5)
    for i in range(m):
        a = i/m*2*math.pi + r.normal()*.35; o = H*r.uniform(.12, .20); e = np.array([fk[0] + math.cos(a)*o, H*r.uniform(.70, .92), fk[2] + math.sin(a)*o]); P = limb(b, fk, e, .22, .05, 10, 7, .07, (.08, .6), 1.05); cl.append((e, r.uniform(1.7, 2.3)))
        for j in range(4): t = P[1 + (j > 1)] if j < 3 else P[2]; a2 = a + r.uniform(-1.3, 1.3); o2 = H*r.uniform(.09, .19); e2 = np.array([t[0] + math.cos(a2)*o2, t[1] + H*r.uniform(.05, .20), t[2] + math.sin(a2)*o2]); limb(b, t, e2, .085, .03, 10, 5, .1, (.2, .7), 1.05); cl.append((e2, r.uniform(1.25, 1.85)))
    canopy(b, cl, [2, 3], 1.12, 15, (fk[0], H*.62, fk[2]), H, True, (.10, .17, .90, .84), (1.12, 1.10, 1.0), 1.); return b.out()
def palm(seed, H=17.):
    b = B(seed); r = b.r; bx, bz = r.uniform(-1, 1, 2)*.6; P = [(0, -.5, 0), (bx*.05, H*.03, bz*.05), (bx*.25, H*.35, bz*.25), (bx*.7, H*.72, bz*.7), (bx, H, bz)]; b.tube(P, [.42, .27, .20, .17, .16], 11, 9, (0, .35), 2.2); C = np.array([bx, H, bz]); N = 44
    for i in range(N):
        t = i/(N-1); el = math.radians(78 - 128*t**.92) + r.normal()*.08; a = i*2.39996 + r.normal()*.15; d = np.array([math.cos(a)*math.cos(el), math.sin(el), math.sin(a)*math.cos(el)]); dead = t > .80; z = r.uniform(1.0, 1.18)*(1 if not dead else .92)
        droop = (.25 + .35*t)*z; tip = C + d*2*z - [0, droop, 0]; up = tip - C; L = np.linalg.norm(up); up /= L; side = unit(np.cross(up, [0, 1, 0.01])); n = unit(np.cross(side, up)); tw = r.normal()*.35; side = side*math.cos(tw) + n*math.sin(tw); v = (.62 + .55*(1 - t)) * r.uniform(.9, 1.1); ln = unit(d*[.8, .4, .8] + [0, .75, 0])
        b.card(C + up*L*.5, side*z*.98, up*L*.5, ln, rect(5 if dead else 4), (v, v, v*.95), .8)
    for i in range(16): a = i*2.4; d = np.array([math.cos(a), 0, math.sin(a)]); y = -r.uniform(.3, 1.9); up = np.array([d[0]*.18, 1, d[2]*.18]); b.card(C + d*.24 + [0, y - .55, 0], np.cross(d, [0, 1, 0])*.62, -unit(up)*.95, unit(d + [0, .2, 0]), rect(5), (.62, .60, .56), .35)
    return b.out()
def bush(seed, tiles, S=1.3, n=40, tint=(1, 1, 1)):
    b = B(seed); r = b.r; cl = [(np.array([r.normal()*S*.45, S*r.uniform(.35, .75), r.normal()*S*.45]), S*r.uniform(.45, .7)) for _ in range(5)]
    for c, q in cl:
        for _ in range(n//5): d = rnd(r); d[1] = abs(d[1])*.9; d = unit(d); p = c + d*q*.8; k = rnd(r); nn = unit(d + k*.6); rt = unit(np.cross(nn, k)); up = np.cross(nn, rt); z = S*r.uniform(.42, .62); h = min(1, p[1]/(S*1.4)); v = (.5 + .6*h)*r.uniform(.9, 1.1); b.card(p, rt*z, up*z, unit(d + [0, .3, 0]), rect(tiles[r.integers(len(tiles))]), (v*tint[0], v*tint[1], v*tint[2]), .25*h)
    return b.out()
def tuft(seed, tile, S, n=5):
    b = B(seed); r = b.r
    for i in range(n): a = i/n*math.pi + r.normal()*.1; rt = np.array([math.cos(a), 0, math.sin(a)]); z = S*r.uniform(.85, 1.1); v = r.uniform(.9, 1.1); b.card(np.array([r.normal()*.05, z*.97, r.normal()*.05]), rt*z, np.array([0, z, 0]), np.array([0, 1., 0]), rect(tile, (.02, .02, .98, .99)), (v, v, v), .5)
    return b.out()
T = {'oak0': oak(3), 'oak1': oak(8, 8.6, 5.6), 'euc0': euc(5), 'euc1': euc(12, 17.), 'palm0': palm(2), 'palm1': palm(6, 14.), 'boug0': bush(1, [6, 6, 6, 0], 1.25, 46), 'hedge0': bush(4, [0, 1], 1.35, 46, (.82, .86, .8)), 'grass0': tuft(1, 7, .52), 'purple0': tuft(2, 8, .55)}
blob, head, off = [], [], 0
def put(a):
    global off
    x = a.tobytes(); x += b'\0'*(-len(x) % 4); blob.append(x); o = off; off += len(x); return o
for n, m in T.items():
    lo, hi = m['p'].min(0), m['p'].max(0); head.append(dict(n=n, nv=len(m['p']), ni=len(m['i']), lo=lo.tolist(), hi=hi.tolist(), pos=put(np.round((m['p'] - lo)/(hi - lo)*65535).astype(np.uint16)), nrm=put(np.round(m['n']*127).astype(np.int8)), uv=put(np.round(m['u']*65535).astype(np.uint16)), col=put(np.round(m['c']*255).astype(np.uint8)), idx=put(m['i'].astype(np.uint16)))); print(n, len(m['i'])//3, 'tris', np.round(hi - lo, 1))
h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); open(OUT + '/plants.bin', 'wb').write(np.uint32(len(h)).tobytes() + h + b''.join(blob))
