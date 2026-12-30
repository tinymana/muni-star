"""Builds a golfer GLB (male|female): body, clothes, shoes, hats, hair, skeleton, morphs, baked textures."""
import sys, os, math, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mh, bl, garments as G, bpy, bmesh, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
SEX = sys.argv[1]; OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True); FEM = SEX == 'female'
bl.reset(); bl.light(); rng = np.random.default_rng(7 if FEM else 3)
u = f'macrodetails/universal-{SEX}-young-'; race = 'macrodetails/%s-' + SEX + '-young'
BASE = ({u+'averagemuscle-averageweight': .8, u+'maxmuscle-averageweight': .2, race % 'caucasian': .5, race % 'african': .35, race % 'asian': .15,
         f'macrodetails/proportions/{SEX}-young-averagemuscle-averageweight-idealproportions': .7} if FEM else
        {u+'averagemuscle-averageweight': .84, u+'maxmuscle-averageweight': .16, race % 'caucasian': .7, race % 'african': .15, race % 'asian': .15,
         f'macrodetails/proportions/{SEX}-young-averagemuscle-averageweight-idealproportions': .6})
def mix(**k): d = dict(BASE); d.update(k.pop('d', {})); return d
def swap(dst, amt=1):
    d = dict(BASE); tot = d[u+'averagemuscle-averageweight'] + d[u+'maxmuscle-averageweight']
    d[u+'averagemuscle-averageweight'] *= 1-amt; d[u+'maxmuscle-averageweight'] *= 1-amt; d[u+dst] = d.get(u+dst, 0) + tot*amt; return d
def races(c, a, s): d = dict(BASE); d[race % 'caucasian'], d[race % 'african'], d[race % 'asian'] = c, a, s; return d
for t_ in ('l-eye-height2-decr', 'r-eye-height2-decr'): BASE['eyes/' + t_] = .74 if FEM else .78
old = dict(BASE); w0 = .75
for k in list(old):
    if 'universal' in k: old[k] *= 1-w0
old[f'macrodetails/universal-{SEX}-old-averagemuscle-averageweight'] = w0
MORPHS = {'heavy': swap('averagemuscle-maxweight', .85), 'slim': swap('averagemuscle-minweight', .7), 'muscle': swap('maxmuscle-averageweight', 1),
          'faceA': races(1, 0, 0), 'faceB': races(0, 1, 0), 'faceC': races(0, 0, 1), 'old': old}
# one dial each way for the shape of a face: a negative amount runs it backwards. Only the head, and what sits on it, stores these
lr = lambda n, w: {n.replace('*', s): w for s in 'lr'}
DIALS = {'noseW': {'nose/nose-scale-horiz-incr': .9, 'nose/nose-nostrils-width-incr': .6}, 'noseL': {'nose/nose-scale-depth-incr': .8, 'nose/nose-scale-vert-incr': .5, 'nose/nose-volume-incr': .3}, 'noseH': {'nose/nose-hump-incr': .9, 'nose/nose-curve-convex': .7}, 'noseT': {'nose/nose-point-up': .9, 'nose/nose-base-up': .4},
         'jaw': {'chin/chin-bones-incr': 1, 'chin/chin-width-incr': .8}, 'chin': {'chin/chin-prominent-incr': .8, 'chin/chin-height-incr': .6}, 'bones': {**lr('cheek/*-cheek-bones-incr', .9), **lr('cheek/*-cheek-inner-decr', .4)}, 'full': {**lr('cheek/*-cheek-volume-incr', .8), 'head/head-fat-incr': .5, 'neck/neck-double-incr': .5},
         'eyeS': lr('eyes/*-eye-scale-incr', .7), 'eyeG': lr('eyes/*-eye-trans-out', .6), 'eyeT': {**lr('eyes/*-eye-corner2-up', .9), **lr('eyes/*-eye-corner1-down', .5)}, 'lids': {**lr('eyes/*-eye-eyefold-down', .8), **lr('eyes/*-eye-height2-decr', .45), **lr('eyes/*-eye-height1-decr', .5)},
         'browY': {'eyebrows/eyebrows-trans-up': .8, 'eyebrows/eyebrows-angle-up': .3}, 'browD': {'eyebrows/eyebrows-trans-forward': .9}, 'mouthW': {'mouth/mouth-scale-horiz-incr': .8}, 'lips': {'mouth/mouth-lowerlip-volume-incr': .8, 'mouth/mouth-upperlip-volume-incr': .8, 'mouth/mouth-lowerlip-height-incr': .6, 'mouth/mouth-upperlip-height-incr': .6},
         'ears': {**lr('ears/*-ear-wing-incr', .8), **lr('ears/*-ear-scale-incr', .4)}, 'headL': {'head/head-scale-vert-incr': .5, 'head/head-oval': .5}, 'skew': {'nose/nose-trans-out': .35, 'mouth/mouth-trans-in': .25, 'eyebrows/eyebrows-trans-up': 0}}
MORPHS['belly'] = {**BASE, 'stomach/stomach-pregnant-incr': .55, 'stomach/stomach-tone-decr': .8}
for k, l in DIALS.items(): MORPHS[k] = {**BASE, **{n: BASE.get(n, 0) + w for n, w in l.items()}}
S0 = mh.shape(BASE); V = mh.to_b(S0); MD = {}
headz = None
B, W = mh.rig(); J = lambda n, e='head', v=V: mh.joint(v, B[n][e])
for k, p in MORPHS.items():
    d = mh.to_b(mh.shape(p)) - V
    # keep limb lengths so one skeleton fits every build: only the shape across the bone changes
    if k in DIALS or k.startswith('face') or k == 'old':
        nz = J('neck_01')[2]; m = np.clip((V[:, 2] - nz + .02) / .08, 0, 1)[:, None]
        hd = d[(V[:, 2] > J('head')[2]) & (np.arange(len(V)) < 13380)].mean(0); d = (d - hd) * m
        if k == 'old': d *= .8
    else:
        for b, _ in ((0, 0),): pass
        n = len(V); acc = np.zeros((n, 3)); tot = np.zeros(n)
        for bn, wl in W.items():
            if not wl or bn not in B: continue
            i = np.array([x[0] for x in wl]); ww = np.array([x[1] for x in wl]); h0, t0 = J(bn), J(bn, 'tail'); v2 = V + d
            h1, t1 = J(bn, 'head', v2), J(bn, 'tail', v2); a = t0 - h0; L = a @ a
            t = np.clip(((V[i] - h0) @ a) / max(L, 1e-9), -.3, 1.3)[:, None]; acc[i] += ((h1 - h0) * (1-t) + (t1 - t0) * t) * ww[:, None]; tot[i] += ww
        d = d - acc / np.maximum(tot, 1e-6)[:, None] * (tot > 0)[:, None]
    MD[k] = d
FACE = {'blink': (('eye-left-closure', 1), ('eye-right-closure', 1)), 'smile': (('mouth-corner-puller', .75), ('mouth-elevation', .12), ('eye-left-slit', .3), ('eye-right-slit', .3))}  # these move while you play, so only the head has them
for k, l in FACE.items(): MD[k] = mh.to_b(sum(mh.target('expression/units/caucasian/' + n)*w for n, w in l))
nv = len(V); bones = [b for b in B if b != 'Root' ]; WM = np.zeros((nv, len(bones)), np.float32)
for bi, bn in enumerate(bones):
    if W.get(bn): a = np.array(W[bn]); WM[a[:, 0].astype(int), bi] = a[:, 1]
WM /= np.maximum(WM.sum(1, keepdims=True), 1e-6)

# ---- binding: any point -> triangle on the source surface -> weights and morph offsets
def tris(name):
    T = []
    for g, f, _ in mh.FACES:
        if g == name: T += [[f[0], f[1], f[2]], [f[0], f[2], f[3]]] if len(f) == 4 else [f]
    return np.array(T)
class Bind:
    def __init__(s, name, keep=None):
        s.T = tris(name)
        if keep is not None: s.T = s.T[keep(V[s.T].mean(1))]
        s.bvh = BVHTree.FromPolygons([tuple(x) for x in V], [tuple(map(int, t)) for t in s.T])
    def __call__(s, P):
        I = np.empty((len(P), 3), int); L = np.empty((len(P), 3))
        for k, p in enumerate(P):
            q, n, i, _ = s.bvh.find_nearest(Vector(p)); t = s.T[i]; a, b, c = V[t]; q = np.array(q); v0, v1, v2 = b-a, c-a, q-a
            d00, d01, d11, d20, d21 = v0@v0, v0@v1, v1@v1, v2@v0, v2@v1; de = d00*d11 - d01*d01 or 1e-12
            y, z = (d11*d20 - d01*d21)/de, (d00*d21 - d01*d20)/de; I[k] = t; L[k] = np.clip([1-y-z, y, z], 0, 1)
        L /= L.sum(1, keepdims=True)
        return (np.einsum('ij,ijk->ik', L, WM[I]), {k: np.einsum('ij,ijk->ik', L, d[I]) for k, d in MD.items()})
bt = Bind('helper-tights'); bb = Bind('body'); PARTS = {}
def add(o, bind=None, src=None, weights=None):
    """register a finished object; src = positions used for binding (defaults to its own)"""
    w, md = weights if weights else bind(src if src is not None else bl.verts(o))
    PARTS[o.name] = (o, (w, md if o.name == 'head' else {k: d*(k not in FACE) for k, d in md.items()}))

nk, hd, up, el, wr, th, kn, an = [J(b) for b in ('neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l')]
mir = lambda q: np.array([-q[0], q[1], q[2]]); WAIST = .135 if not FEM else .165
ids, tv, tf, _ = G.part(V, 'helper-tights'); suit = bl.mesh('suit', tv, tf); dg = bpy.context.evaluated_depsgraph_get(); sbvh = BVHTree.FromObject(suit, dg)
M_ = lambda n, c, r=.85, **k: bpy.data.materials.get(n) or bl.mat(n, c, r, **k)

# ---- cloth pieces
def clip_arm(o, p, d):
    """cut sleeves without touching the torso"""
    b = bmesh.new(); b.from_mesh(o.data)
    for s in (1, -1):
        pp, dd = (p, d) if s == 1 else (mir(p), mir(d)); f = [x for x in b.faces if x.calc_center_median().x * s > up[0] + .03]
        g = list({y for x in f for y in x.verts}) + list({y for x in f for y in x.edges}) + f
        r = bmesh.ops.bisect_plane(b, geom=g, plane_co=pp, plane_no=dd, dist=1e-4)
        kill = [x for x in b.faces if x.calc_center_median().x * s > up[0] + .03 and (np.array(x.calc_center_median()) - pp) @ dd > 0]
        bmesh.ops.delete(b, geom=kill, context='FACES')
    b.to_mesh(o.data); b.free(); o.data.update()
def trim(o, lim=.27):
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[f for f in b.faces if abs(f.calc_center_median().x) > lim], context='FACES'); b.to_mesh(o.data); b.free(); o.data.update()
def hem(o, it=8):
    b = bmesh.new(); b.from_mesh(o.data)
    for _ in range(it):
        new = {}
        for v in b.verts:
            if v.is_boundary:
                n = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
                if len(n) == 2: new[v] = v.co*.5 + (n[0] + n[1])*.25
        for v, c in new.items(): v.co = c
    b.to_mesh(o.data); b.free(); o.data.update()
def lowpoly(o, src, ratio):
    hem(o)
    hv = bl.verts(o).copy(); hi = o.copy(); hi.data = o.data.copy(); hi.name = o.name + '_hi'; bpy.context.collection.objects.link(hi)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; G.apply(o)
    from scipy.spatial import cKDTree
    return hi, src[cKDTree(hv).query(bl.verts(o))[1]]
def unwrap(o, angle=60, margin=.008):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    if o.data.uv_layers: 
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin); bpy.ops.object.mode_set(mode='OBJECT')
HI = {}
def cloth(name, planes, sleeve=None, grow=.06, pin=None, shapef=None, frames=45, ratio=.2, bend=.3, mass=.25):
    o = bl.mesh(name, tv, tf)
    if sleeve: clip_arm(o, *sleeve)
    if name in ('pants', 'shorts'): trim(o)
    G.cut(o, planes); src0 = o.copy(); src0.data = o.data.copy(); bpy.context.collection.objects.link(src0); G.subdivide(src0, 2); src = bl.verts(src0).copy(); bpy.data.objects.remove(src0)
    v = bl.verts(o).copy(); G.set_verts(o, shapef(v, G.normals(o))); G.subdivide(o, 2); v = bl.verts(o).copy(); q = v*38; v += (np.stack([np.sin(q[:, 1]*1.3 + q[:, 2]*.9 + 1), np.sin(q[:, 0]*1.1 - q[:, 2]*.7 + 2), 0*q[:, 0]], 1) + rng.normal(size=v.shape)*.5)*.0011; G.set_verts(o, v)
    G.drape(o, suit, np.clip(pin(v), 0, 1), frames, grow=grow, bend=bend, mass=mass); G.push_out(o, sbvh, .0035); o.data.shade_smooth()
    hi, s = lowpoly(o, src, ratio); unwrap(o); o.data.shade_smooth(); HI[name] = hi; add(o, bt, s); return o
neckP, neckN = np.array([0, nk[1] - .04, nk[2] - .004]), np.array([0, -.42, .9]); neckN /= np.linalg.norm(neckN)
d = (el - up) / np.linalg.norm(el - up); sl = up + (el - up) * (.62 if not FEM else .5)
def shf(v, n): return v + n * (.005 + .015 * np.clip((v[:, 2] - WAIST) / .1, 0, 1))[:, None]
polo = cloth('polo', [((0, 0, WAIST - .02), (0, 0, -1)), (neckP, neckN)], (sl, d), .045 if not FEM else .038,
             lambda v: (v[:, 2] < WAIST + .002) * 1. + (((v - neckP) @ neckN) > -.018), shf, 45, .2, .25)
def tailor(v):
    """Trousers are cut for a seat, not for two halves of one: across the hips the cloth goes straight from side to side,
    and from the fullest point it falls, it does not follow the leg back in."""
    v = v.copy(); mid = v[(np.abs(v[:, 0]) < .012)]; zc = mid[:, 2].min(); cy = th[1]
    dz, dx = .01, .012; zs = np.arange(WAIST + .02, kn[2], -dz); xs = np.arange(-.30, .3001, dx)
    from scipy.spatial import ConvexHull
    prof = {}
    for sgn in (1, -1):  # 1 back, -1 front
        own = np.full((len(zs), len(xs)), np.nan)
        for i, z in enumerate(zs):
            s = v[np.abs(v[:, 2] - z) < .016]
            if len(s) < 8: continue
            for part in ([s] if z > zc - .004 else [s[s[:, 0] > 0], s[s[:, 0] < 0]]):
                if len(part) < 4: continue
                try: h = part[ConvexHull(part[:, :2]).vertices][:, :2]
                except Exception: continue
                a, b = h, np.roll(h, -1, 0); x0, x1 = part[:, 0].min(), part[:, 0].max()
                for j, x in enumerate(xs):
                    if x < x0 or x > x1: continue
                    ok = (np.minimum(a[:, 0], b[:, 0]) <= x) & (np.maximum(a[:, 0], b[:, 0]) >= x) & (np.abs(a[:, 0] - b[:, 0]) > 1e-6)
                    if ok.any(): y = a[ok, 1] + (x - a[ok, 0])/(b[ok, 0] - a[ok, 0])*(b[ok, 1] - a[ok, 1]); own[i, j] = np.nanmax([own[i, j], (sgn*(y - cy)).max()])
        fall = own.copy(); slope = .20 if sgn > 0 else .34
        for i in range(1, len(zs)): fall[i] = np.where(np.isnan(own[i]), np.nan, np.fmax(own[i], fall[i-1] - slope*dz*(1 + 1.6*max(0, (zc - .12 - zs[i])/.2))))
        prof[sgn] = fall
    from scipy.interpolate import RegularGridInterpolator as RG_
    for sgn in (1, -1):
        a = prof[sgn]; b = np.where(np.isnan(a), 0, a); it = RG_((zs[::-1], xs), b[::-1], bounds_error=False, fill_value=0.)
        t = (sgn*(v[:, 1] - cy) > 0) & (v[:, 2] < WAIST + .012) & (v[:, 2] > kn[2] + .02); q = v[t]; want = it(np.c_[q[:, 2], np.clip(q[:, 0], -.29, .29)]); have = sgn*(q[:, 1] - cy)
        # how much of the way round to the back this point is: the side seam stays where it was
        zi = np.clip(np.round((zs[0] - q[:, 2])/dz).astype(int), 0, len(zs) - 1); mx = np.nanmax(np.where(np.isnan(a), 0, a), 1)[zi]; k = np.clip(have/np.maximum(mx*.45, 1e-3), 0, 1); k = k*k*(3 - 2*k); k *= np.clip((WAIST + .004 - q[:, 2])/.03, 0, 1)
        q[:, 1] += sgn*np.maximum(0, want - have)*k; v[t] = q
    low = np.clip(1 - np.abs(v[:, 0])/.045, 0, 1)*np.clip(1 - np.abs(v[:, 2] - zc)/.05, 0, 1); v[:, 2] -= .016*low; return v
def loosen(o, n=16):
    """the seat moves with the hips, not with one leg or the other"""
    w, md = PARTS[o.name][1]; v = bl.verts(o); E = np.array([e.vertices[:] for e in o.data.edges]); deg = np.bincount(E.ravel(), minlength=len(v)).clip(1)[:, None]
    zc = th[2] - .08; k = np.clip((v[:, 2] - (zc - .16))/.14, 0, 1)[:, None]*np.clip((WAIST + .012 - v[:, 2])/.02, 0, 1)[:, None]
    def go(a):
        a = a.astype(np.float64)
        for _ in range(n): s = np.zeros_like(a); np.add.at(s, E[:, 0], a[E[:, 1]]); np.add.at(s, E[:, 1], a[E[:, 0]]); a = a + (s/deg - a)*.6*k
        return a
    PARTS[o.name] = (o, (go(w).astype(np.float32), {q: go(x) for q, x in md.items()}))
def legs(knee, ankle, zcut, seat=.012):
    def f(v, n):
        z = v[:, 2]; s = np.sign(v[:, 0]); c = np.stack([np.interp(z, [an[2], kn[2], th[2]], [q[i] for q in (an, kn, th)]) for i in (0, 1)], 1); c[:, 0] *= s
        r = v[:, :2] - c; R = np.linalg.norm(r, axis=1); want = np.interp(z, [an[2], kn[2], kn[2] + .2, th[2] - .05], [ankle, knee, knee + .012, 0])
        w = np.clip((th[2] - .05 - z) / .12, 0, 1); nr = np.maximum(R + .01, want * w + (R + .009) * (1-w)); o = v.copy(); o[:, :2] = c + r * (nr / np.maximum(R, 1e-5))[:, None]
        t = z > th[2] - .1; o[t] += n[t] * .004; o = tailor(o); hm = np.clip((an[2] + .075 - o[:, 2])/.05, 0, 1); o[:, 1] -= .017*hm*np.clip((an[1] + .02 - o[:, 1])/.05, 0, 1); return o  # and the front of the hem breaks over the shoe
    return f
k_ = .9 if FEM else 1
pants = cloth('pants', [((0, 0, WAIST + .012), (0, 0, 1)), ((0, 0, an[2] + .012), (0, 0, -1))], None, .028, lambda v: (v[:, 2] > WAIST - .04) * 1., legs(.072 * k_, .061 * k_, 0), 50, .2, 1.2, .35)
shorts = cloth('shorts', [((0, 0, WAIST + .012), (0, 0, 1)), ((0, 0, kn[2] + (.07 if not FEM else .17)), (0, 0, -1))], None, .022, lambda v: (v[:, 2] > WAIST - .04) * 1., legs(.1 * k_, .1 * k_, 0), 40, .22, 1.2, .35)
loosen(pants); loosen(shorts)
# ---- helpers for modelled bits
def BV(o): return BVHTree.FromPolygons([tuple(x) for x in bl.verts(o)], [tuple(p.vertices) for p in o.data.polygons])
def ray(bvh, o, d, far=2.): h = bvh.ray_cast(Vector(o), Vector(d).normalized(), far); return np.array(h[0]) if h[0] else None
def grid(name, P, closed=False, uv=True):
    P = np.asarray(P); a, b = P.shape[:2]; f = []; U = []
    for i in range(a - 1):
        for j in range(b if closed else b - 1):
            q = [(i, j), (i, (j+1) % b), (i+1, (j+1) % b), (i+1, j)]; f.append([x*b + y for x, y in q]); U += [((j + (y != j)) / (b if closed else b-1) if True else 0, x/(a-1)) for (x, y) in q]
    return bl.mesh(name, P.reshape(-1, 3), f, U if uv else None)
def join(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]
def box(c, s, r=None, name='b'):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.scale = s; o.location = c
    if r is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = r
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
pbvh = BV(polo); tbvh = BV(pants); body_bvh = bb.bvh

# collar: grown out of the shirt's own neckline, folded over and laid on the shoulders
def neckline(o):
    b = bmesh.new(); b.from_mesh(o.data); p = np.array([v.co for v in b.verts if v.is_boundary and v.co.z > nk[2] - .12 and abs(v.co.x) < .12]); b.free(); return p
NP = neckline(polo); C = np.array([NP[:, 0].mean()*0, NP[:, 1].mean(), 0]); an_ = np.arctan2(NP[:, 0], -(NP[:, 1] - C[1])) % (2*math.pi); o_ = np.argsort(an_); an_, NP = an_[o_], NP[o_]
phis = np.linspace(.07, 2*math.pi - .07, 65); RG = np.stack([np.interp(phis, np.r_[an_ - 2*math.pi, an_, an_ + 2*math.pi], np.tile(NP[:, i], 3)) for i in range(3)], 1)
def sm(a, n):
    for _ in range(n): a[1:-1] = (a[:-2] + 2*a[1:-1] + a[2:])/4
    return a
RG = sm(RG, 6); rows = []
def on_shirt(p, dr):
    h = pbvh.find_nearest(Vector(p)); n = np.array(h[1]); return np.array(h[0]), n if n @ (dr + [0, 0, .6]) > 0 else -n
for p, q in zip(phis, RG):
    # the leaf walks down the shirt from the neckline: short round the back, long at the two points in front
    dr = np.array([math.sin(p), -math.cos(p), 0]); fr = (1 + math.cos(p))/2; pt = np.clip((fr - .80)/.2, 0, 1)**1.3; long_ = .037 + .026*pt; go = np.array([math.sin(p)*.6 + np.sign(math.sin(p))*.42*pt, -math.cos(p)*.35*(1 - pt), -1.])
    top = q + [0, 0, .020 - .010*fr] - dr*.003; fold = top + dr*.0055 + [0, 0, .0015]; r_ = [q - [0, 0, .006], top, fold]; at, n_ = on_shirt(q, dr); path = []
    for i in range(12): g = go - n_*(go @ n_); at, n_ = on_shirt(at + g/np.linalg.norm(g)*long_/12, dr); path.append((at, n_))
    for f_ in (2, 5, 8, 11): c_, n_ = path[f_]; r_.append(c_ + n_*np.interp(f_, [0, 11], [.0108, .0068 - .0014*pt]))
    rows.append(r_)
R_ = np.array(rows); sm(R_, 5); collar = grid('collar', R_.transpose(1, 0, 2)); collar.modifiers.new('s', 'SOLIDIFY').thickness = .0024; G.apply(collar)
# placket + buttons
pl = []
for i in range(9):
    z = nk[2] - .092 - i*.0135; r_ = []
    for x in (-.017, -.0165, 0, .0165, .017): h = ray(pbvh, (x, -.6, z), (0, 1, 0)); r_.append(h + [0, -.0032 if abs(x) < .0168 else .001, 0] if h is not None else (x, -.1, z))
    pl.append(r_)
placket = grid('placket', [r[::-1] for r in pl]); btn = []
for i in (1, 4, 7):
    c = np.array(pl[i][2]); bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=.0055, depth=.0025, location=c + [0, -.001, 0], rotation=(math.pi/2, 0, 0)); btn.append(bpy.context.active_object)
for q_ in btn: bpy.ops.object.select_all(action='DESELECT'); q_.select_set(True); bpy.context.view_layer.objects.active = q_; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
buttons = join('buttons', btn)
for o in (collar, placket, buttons): add(o, bt)
collar = None
# belt with buckle and loops, back pocket welts
def ring(z, off, n=64, bv=tbvh):
    out = []; c = np.array([0, th[1] + .0, z])
    for i in range(n):
        p = i/n*2*math.pi; dr = np.array([math.sin(p), -math.cos(p), 0]); h = ray(bv, c + dr*.5, -dr, .5); h = h if h is not None else c + dr*.15; out.append(h + dr*off)
    return np.array(out)
base = ring(WAIST - .012, .004); L = []
for dz, of in ((-.017, .000), (-.016, .0025), (.016, .0025), (.017, 0)): x = base.copy(); x[:, 2] = WAIST + .002 + dz; dr = x - [0, th[1], 0]; dr[:, 2] = 0; x += dr / np.linalg.norm(dr, axis=1)[:, None] * of; L.append(x)
belt = grid('belt', L, True); fr = np.array(L[1])[np.argmin(np.array(L[1])[:, 1])]; bk = []
for (x, z, sx, sz) in ((0, .015, .044, .005), (0, -.015, .044, .005), (.0195, 0, .005, .034), (-.0195, 0, .005, .034), (0, 0, .004, .03)): bk.append(box((x, fr[1] - .004, WAIST + .002 + z), (sx, .004, sz)))
buckle = join('buckle', bk); lp = []
for p in (.55, 2.2, math.pi, 2*math.pi - 2.2, 2*math.pi - .55):
    q = L[1][int(p/(2*math.pi)*64) % 64]; dr = np.array([math.sin(p), -math.cos(p), 0]); lp.append(box(q + dr*.002 + [0, 0, .016], (.011, .004, .046), Vector(dr).to_track_quat('Y', 'Z')))
loops = join('loops', lp); wl = []
for s in (-1, 1):
    P = []
    for dz in (.005, .004, -.004, -.005):
        r_ = []
        for i in range(9):
            x = s*(.045 + i*.0138*(.9 if FEM else 1)); z = WAIST - .085 + dz - abs(x)*.06; h = ray(tbvh, (x, .6, z), (0, -1, 0)); r_.append(h + [0, .0028 if abs(dz) < .0045 else -.001, 0])
        P.append(r_)
    wl.append(grid('w', P if s > 0 else [r[::-1] for r in P]))
welts = join('welts', wl)
for o in (belt, buckle, loops, welts): add(o, bt)

# shoes
F0 = V[tris('helper-tights')].mean(1); sh = []
fids, fv, ff, _ = G.part(V, 'helper-tights', lambda c: c[2] < an[2] + .05); shoe = bl.mesh('shoes', fv, ff); G.cut(shoe, [((0, .0, an[2] + .036), (0, -.15, 1))])
G.subdivide(shoe, 1); v = bl.verts(shoe).copy(); n = G.normals(shoe); gz = V[mh.group('body')][:, 2].min(); src = v.copy(); toe = v[:, 1].min(); heel = v[:, 1].max(); t = (heel - v[:, 1]) / (heel - toe)
v += n * (.007 + .004 * np.clip((t - .6)/.3, 0, 1))[:, None]; v[:, 2] = np.maximum(v[:, 2], gz + .002)
low = np.clip((t - .62)/.3, 0, 1); v[:, 2] = np.where(v[:, 2] > gz + .03, v[:, 2] + low*.004, v[:, 2]); G.set_verts(shoe, v); G.smooth(shoe, 4, .5); v = bl.verts(shoe).copy(); v[:, 2] = np.where(v[:, 2] < gz + .024, gz + .004 + (v[:, 2] - gz)*.15, v[:, 2]); G.set_verts(shoe, v)
soles = []
from scipy.spatial import ConvexHull
for s in (1, -1):
    w = v[(v[:, 0]*s > 0) & (v[:, 2] < gz + .035)]; h = w[ConvexHull(w[:, :2]).vertices]; c = h.mean(0); L_ = np.linalg.norm(np.roll(h, -1, 0) - h, axis=1).cumsum(); L_ = np.r_[0, L_]
    hh = np.vstack([h, h[:1]]); q = np.linspace(0, L_[-1], 41)[:-1]; o2 = np.stack([np.interp(q, L_, hh[:, i]) for i in (0, 1)], 1)
    ty = (heel - o2[:, 1])/(heel - toe); waist_ = 1 - .10*np.exp(-((ty - .42)/.14)**2); cx = c[0]; o2[:, 0] = cx + (o2[:, 0] - cx)*waist_; ce = o2.mean(0)
    rr = []
    for z, sc in ((-.024, .955), (-.023, 1.0), (-.012, 1.035), (.004, 1.03), (.010, 1.0), (.011, .9)): p3 = np.c_[ce + (o2 - ce)*sc, np.full(40, gz + z)]; p3[:, 2] += np.clip((ty - .8)/.2, 0, 1)**2 * .008 * (z < 0); rr.append(p3)
    g_ = grid('sole', rr, True); b = bmesh.new(); b.from_mesh(g_.data); b.verts.ensure_lookup_table(); b.faces.new([b.verts[i] for i in range(39, -1, -1)]); b.to_mesh(g_.data); b.free(); soles.append(g_)
sole = join('soles', soles); hb = BV(shoe); lc = []
for s in (1, -1):
    for i in range(5):
        y = an[1] - .062 - i*.017; w = .024 - i*.0012; P = []
        for j in range(7):
            x = s*an[0]*1.01 + (j/3 - 1)*w; h = ray(hb, (x, y, gz + .3), (0, 0, -1)); h = h if h is not None else np.array([x, y, gz + .06]); P.append([h + [0, dy, dz] for dy, dz in ((-.0035, 0), (0, .004), (.0035, 0))])
        lc.append(grid('l', np.array(P).transpose(1, 0, 2)))
laces = join('laces', lc)
for o in (shoe, sole, laces): add(o, bt)
unwrap(shoe)

# ---- head: hats and hair, built by casting rays at the scalp
bodyv = V[:13380]; eyeL = V[mh.group('helper-l-eye')].mean(0); brow = eyeL[2] + .03; crown = bodyv[:, 2].max(); front = bodyv[bodyv[:, 2] > eyeL[2]][:, 1].min(); back = bodyv[bodyv[:, 2] > eyeL[2]][:, 1].max()
HC = np.array([0, (front + back)/2 + .004, eyeL[2] + .035]); headb = Bind('body', lambda c: (c[:, 2] > nk[2] + .0) & (np.abs(c[:, 0]) < .12))
earless = Bind('body', lambda c: (c[:, 2] > nk[2]) & (np.abs(c[:, 0]) < (.072 if not FEM else .068) + .0*c[:, 2]))
def scalp(dr, off=0.):
    dr = np.array(dr, float); dr /= np.linalg.norm(dr); h = earless.bvh.ray_cast(Vector(HC + dr*.4), Vector(-dr), .5)
    r = .4 - h[3] if h[0] else np.linalg.norm(np.array([.078, .098, .115])*dr); return HC + dr*(r + off), dr
def sph(th_, ph): return np.array([math.sin(th_)*math.cos(ph), -math.cos(th_)*math.cos(ph), math.sin(ph)])  # th 0 = front
rim = lambda t: np.interp(math.cos(t), [-1, 0, 1], [-.30, -.02, .10])
def dome(name, off, n=72, m=16, extra=0):
    P = []
    for j in range(m):
        row = []
        for i in range(n):
            t = i/n*2*math.pi; r0 = rim(t); a = j/(m-1); ph = r0 + (math.pi/2 - .001 - r0)*a; p, dr = scalp(sph(t, ph), 0); rad = np.linalg.norm(p - HC); row.append(rad)
        P.append(row)
    P = np.array(P)
    for _ in range(6): P = (P + np.roll(P, 1, 1) + np.roll(P, -1, 1))/3
    for _ in range(3): P[1:-1] = (P[:-2] + P[1:-1]*2 + P[2:])/4
    V3 = []
    for j in range(m):
        row = []
        for i in range(n):
            t = i/n*2*math.pi; r0 = rim(t); a = j/(m-1); ph = r0 + (math.pi/2 - .001 - r0)*a; pan = abs(((t/(2*math.pi)*6 + .0) % 1) - .5)*2; puff = off + .006*math.sin(math.pi*min(1, a*1.15))*(1.2 if math.cos(t) > 0 else .7) - .0016*(pan > .93)
            row.append(HC + sph(t, ph)*(P[j][i] + puff + extra*a))
        V3.append(row)
    return np.array(V3)
D3 = dome('cap', .0075); cap = grid('cap', D3, True)
def brim(D3, name, reach, span, drop, bucket=False):
    N = 73 if bucket else 41; rows = []
    for k in range(7):
        a = k/6; row = []
        for i in range(N):
            t = (i/(N-1)*2 - 1)*(math.pi if bucket else span); ii = (t/(2*math.pi)*72) % 72; i0 = int(ii); f = ii - i0; b0 = D3[0][i0]*(1-f) + D3[0][(i0+1) % 72]*f
            if bucket: dr = np.array([math.sin(t), -math.cos(t), 0]); row.append(b0 + dr*reach*a + [0, 0, -drop*a*(1 + .15*math.cos(2*t)) + .002])
            else:
                e = math.cos(t/span*math.pi/2)**.55; x = t/span; row.append(b0 + np.array([math.sin(t)*.018*a, -reach*e*a, -drop*(x*x)*a*1.2 - .012*a*a*e - .0]) + [0, 0, .001])
        rows.append(row)
    o = grid(name, rows); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .003; G.apply(o); return o
b1 = brim(D3, 'brim', .072, 1.08, .02); bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=.007, location=D3[-1].mean(0)); knob = bpy.context.active_object; knob.scale = (1, 1, .5); bpy.ops.object.transform_apply(scale=True)
capb = join('capbrim', [b1, knob]); vis = []
for dz, of in ((-.0, 0), (.001, .007), (.030, .008), (.031, 0)):
    row = []
    for i in range(72): t = i/72*2*math.pi; a = D3[0][i]; b_ = D3[3][i]; f = dz/.05; p = a*(1-f) + b_*f; row.append(p + (p - HC)/np.linalg.norm(p - HC)*(of - .003))
    vis.append(row)
visor = join('visor', [grid('v', vis, True), brim(D3, 'vb', .070, 1.08, .02)])
D4 = dome('b', .009, extra=.006); bucket = join('bucket', [grid('bk', D4, True), brim(D4, 'bb', .052, 1, .030, True)])
for o in (cap, capb, visor, bucket): add(o, headb)

# hair cards: root, direction field, length -> ribbons
def cards(name, spec):
    vs, fs, uv = [], [], []
    for P, Wd, col in spec:  # P: (k,3) spine, Wd: widths+side vectors (k,3)
        k = len(P); b = len(vs)
        for i in range(k): vs += [P[i] - Wd[i], P[i] + Wd[i]]
        for i in range(k-1):
            fs.append([b+2*i, b+2*i+1, b+2*i+3, b+2*i+2]); u0, u1 = col/4 + .004, (col+1)/4 - .004; a, c = i/(k-1), (i+1)/(k-1); uv += [(u0, 1-a), (u1, 1-a), (u1, 1-c), (u0, 1-c)]
    o = bl.mesh(name, vs, fs, uv); return o
def hairline(t, ph):  # is this scalp direction covered by hair?
    c = math.cos(t); lo = np.interp(c, [-1, -.35, .02, .22, .45, .75, 1], [-.62, -.47, -.16, .02, .22, .31, .29]); return ph > lo
def flow(style, t, ph):
    dr = sph(t, ph)
    if style == 'short': f = np.array([dr[0]*.5, .75, -.45]) if ph > .3 else np.array([dr[0]*.15, .35, -.9])
    elif style == 'back': f = np.array([-dr[0]*.35, 1., -.15 if ph > .2 else .25])
    elif style == 'down': f = np.array([dr[0]*.45, .25*(1 if math.cos(t) < .3 else -.05), -1.])
    else: f = rng.normal(size=3) + dr*.6
    f = f - dr*(f @ dr)*.9; return f/np.linalg.norm(f)
def scalp_cards(style, n, length, width, lift, col, below=None, above=None, k=4, curl=0):
    out = []; c = 0
    while c < n:
        z = rng.uniform(-.7, 1); t = rng.uniform(-math.pi, math.pi); ph = math.asin(z)
        if not hairline(t, ph): continue
        if below is not None and ph > rim(t) + below: continue
        if above is not None and ph < rim(t) + above: continue
        p, dr = scalp(sph(t, ph), .001); L = length*rng.uniform(.75, 1.15); P = [p]; g = flow(style, t, ph); Wd = []
        for i in range(k):
            q = P[-1] + g*L/k + np.array([0, 0, -.18*L*(i/k)**1.5]) + rng.normal(size=3)*curl; dq = q - HC; dn = dq/np.linalg.norm(dq); s, _ = scalp(dn, 0); mn = np.linalg.norm(s - HC) + lift*(1 + i*.5)
            if np.linalg.norm(dq) < mn or style in ('short', 'back'): q = HC + dn*(mn + (0 if style != 'curl' else rng.uniform(0, lift)))
            P.append(q); g = flow(style, math.atan2(dn[0], -dn[1]), math.asin(np.clip(dn[2], -1, 1))) if style != 'curl' else flow(style, t, ph)
        P = np.array(P)
        for i in range(k+1):
            a = P[min(i+1, k)] - P[max(i-1, 0)]; nn = P[i] - HC; s = np.cross(a, nn); s /= np.linalg.norm(s) + 1e-9; Wd.append((s + dr*rng.normal()*.15)*width*(1 if i < k else .75))
        out.append((P, np.array(Wd), int(rng.choice(col)))); c += 1
    return out
if FEM:
    lower = scalp_cards('back', 260, .055, .011, .004, [0, 1], below=.10); upper = scalp_cards('back', 460, .06, .012, .005, [0, 1], above=.03)
    root = scalp((0, 1, .30), .012)[0]; tail = []
    for i in range(110):
        a = rng.uniform(0, 2*math.pi); r = .018*math.sqrt(rng.uniform()); o = np.array([math.cos(a)*r, 0, math.sin(a)*r]); L = rng.uniform(.75, 1.05); P = []
        for j in range(8):
            s = j/7*L; P.append(root + o*(.42 + 1.35*math.sin(math.pi*min(1, s*.9))) + np.array([.012*math.sin(s*6 + a)*min(1, s*4), -.004 + .062*math.sin(min(s*4.2, math.pi/2)) + .02*math.sin(s*2.0) - .05*s*s, .018*math.sin(s*3) - .30*s**1.35]) + [0, r*math.sin(a)*1.5*min(1, s*3), 0])
        P = np.array(P); sd = np.array([math.sin(a + 1.57), math.cos(a + 1.57), .1]); tail.append((P, np.array([sd*.013*(.36 if j == 0 else .55 if j == 1 else .8 if j == 2 else 1 - .5*j/7) for j in range(8)]), int(rng.integers(0, 3))))
    bpy.ops.mesh.primitive_torus_add(major_radius=.0125, minor_radius=.0052, major_segments=18, minor_segments=8, location=root + [0, .012, .003], rotation=(math.radians(82), 0, 0)); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); tie = bpy.context.active_object; tie.name = 'tie'; add(tie, headb)
    puff = []
    pc = scalp((0, .9, .62), .058)[0]
    for i in range(420):
        dr = rng.normal(size=3); dr /= np.linalg.norm(dr); P = [pc + dr*rng.uniform(.012, .04)]; 
        for j in range(3): P.append(P[-1] + dr*.017 + rng.normal(size=3)*.006)
        sd = np.cross(dr, rng.normal(size=3)); sd /= np.linalg.norm(sd); puff.append((np.array(P), np.array([sd*.017]*4), 3))
    bob = []
    for i in range(300):
        t = rng.uniform(.75, 2*math.pi - .75); p, dr = scalp(sph(t, rng.uniform(.0, .55)), .006); P = [p]
        for j in range(6): q = P[-1] + np.array([0, 0, -.034]) + dr*[.35, .35, 0]*.012*(1 if j < 3 else -.6) + [0, .002, 0]; P.append(q)
        sd = np.cross(dr, [0, 0, 1.]); sd /= np.linalg.norm(sd); bob.append((np.array(P), np.array([sd*.013*(1 if j < 5 else .7) for j in range(7)]), int(rng.integers(0, 3))))
    H = {'hairLow': lower, 'hairTop': upper, 'hairTail': tail, 'hairPuff': puff, 'hairBob': bob}
else:
    quiff = []
    for i in range(120):
        t = rng.uniform(-.95, .95); ph = np.interp(math.cos(t), [.45, .75, 1], [.22, .31, .29]) + rng.uniform(-.02, .16); p, dr = scalp(sph(t, ph), .001); g = np.array([dr[0]*.5 + rng.normal()*.12, .8, .55]); g /= np.linalg.norm(g); P = [p]
        for j in range(4):
            q = P[-1] + g*.011; g = g*.8 + np.array([0, .25, -.18]); g /= np.linalg.norm(g); dq = q - HC; dn = dq/np.linalg.norm(dq); sc, _ = scalp(dn, 0); P.append(HC + dn*max(np.linalg.norm(dq), np.linalg.norm(sc - HC) + .007 + .002*j))
        P = np.array(P); sd = np.cross(P[2] - P[0], dr); sd /= np.linalg.norm(sd); quiff.append((P, np.array([sd*.0105]*4 + [sd*.008]), int(rng.integers(0, 2))))
    H = {'hairLow': scalp_cards('short', 300, .026, .0095, .004, [0, 1], below=.10), 'hairTop': scalp_cards('short', 560, .036, .011, .008, [0, 1], above=.02) + quiff,
         'curlLow': scalp_cards('curl', 330, .030, .014, .006, [3], below=.10, k=2, curl=.003), 'curlTop': scalp_cards('curl', 620, .036, .016, .012, [3], above=.02, k=2, curl=.004)}
for n, s in H.items():
    o = cards(n, s); src = bl.verts(o).copy(); hi_ = bones.index('head'); wt = np.zeros((len(src), len(bones)), np.float32); wt[:, hi_] = 1; _, md = headb(np.where((np.linalg.norm(src - HC, axis=1) > .19)[:, None], root if FEM and n == 'hairTail' else src, src)); add(o, weights=(wt, md))
    # shade hair like a volume, not like flat cards
    nr = src - HC; nr /= np.linalg.norm(nr, axis=1)[:, None]
    if n == 'hairTail': q_ = src.reshape(len(s), 8, 2, 3); c_ = q_.mean((0, 2)); nr = (q_ - c_[None, :, None, :]).reshape(-1, 3) + [0, .012, .006]; nr /= np.linalg.norm(nr, axis=1)[:, None]
    if n == 'hairPuff': nr = (src - pc)/np.linalg.norm(src - pc, axis=1)[:, None]
    o.data.normals_split_custom_set_from_vertices([tuple(x) for x in nr])

# eyes and the visible parts of the body
def bodypart(name, keep, sub=0):
    F = [f for f in mh.FACES if f[0] == 'body' and keep(V[f[1]].mean(0), f[1])]; i_ = sorted({i for f in F for i in f[1]}); m = {a: b for b, a in enumerate(i_)}
    o = bl.mesh(name, V[i_], [[m[i] for i in f[1]] for f in F], [mh.VT[t] for f in F for t in f[2]]); add(o, weights=(WM[i_], {k: d[i_] for k, d in MD.items()})); return o
hl, hr = bones.index('hand_l'), bones.index('hand_r'); lh = [i for i, b in enumerate(bones) if b.endswith('_l') and b.split('_')[0] in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')]
gl = WM[:, lh].sum(1) > .55; cuffd = (wr - el)/np.linalg.norm(wr - el); armcut = up + (el - up)*(.42 if not FEM else .32)
bodypart('head', lambda c, f: c[2] > nk[2] - .075 and abs(c[0]) < .13)
trunk = [i for i, b in enumerate(bones) if b.split('_')[0] in ('pelvis', 'thigh', 'spine')]
bodypart('arms', lambda c, f: WM[f][:, trunk].sum(1).mean() < .5 and c[2] > th[2] - .12 and abs(c[0]) > up[0] and (np.array([abs(c[0]), c[1], c[2]]) - armcut) @ d > 0 and not (gl.take(f).all() and (c - wr) @ cuffd > .016))
F = [f for f in mh.FACES if f[0] == 'body' and V[f[1]].mean(0)[0] > 0 and (V[f[1]].mean(0) - wr) @ cuffd > -.05 and WM[f[1]][:, lh].sum(1).max() > .02]; i_ = sorted({i for f in F for i in f[1]}); m = {a: b for b, a in enumerate(i_)}
g_ = bl.mesh('glove', V[i_], [[m[i] for i in f[1]] for f in F], [mh.VT[t] for f in F for t in f[2]]); G.cut(g_, [(tuple(wr - cuffd*.006), tuple(-cuffd))]); src = bl.verts(g_).copy(); e_ = np.clip(1 - ((src - wr) @ cuffd + .006)/.012, 0, 1); G.set_verts(g_, src + G.normals(g_)*(.0016 + .0012*e_)[:, None]); add(g_, bb, src)
bodypart('legs', lambda c, f: c[2] < th[2] - (.10 if not FEM else .02) and c[2] > an[2] - .0)
ev, eu, ef, ei = [], [], [], []
for nme in ('helper-l-eye', 'helper-r-eye'):
    F = [f for f in mh.FACES if f[0] == nme]; i_ = sorted({i for f in F for i in f[1]}); m = {a: b + len(ev) for b, a in enumerate(i_)}; c = V[i_].mean(0)
    for f in F: ef.append([m[i] for i in f[1]]); eu += [((V[i][0] - c[0])/.030 + .5, (V[i][2] - c[2])/.030 + .5) if V[i][1] < c[1] + .004 else (.01, .01) for i in f[1]]
    ev += list(V[i_]); ei += i_
eyes = bl.mesh('eyes', ev, ef, eu); PARTS['eyes'] = (eyes, (headb(V[ei])[0], {k: q[ei]*(k not in FACE) for k, q in MD.items()}))
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extras.py')).read(), 'extras.py', 'exec'))
bpy.data.objects.remove(suit)
json.dump({'height': float(crown - gz), 'ground': float(gz - .024), 'sole': .024}, open(OUT + f'/{SEX}.json', 'w'))
np.savez_compressed(OUT + f'/{SEX}_parts.npz', **{f'{n}|w': p[1][0] for n, p in PARTS.items()}, **{f'{n}|{k}': x for n, p in PARTS.items() for k, x in p[1][1].items()}, bones=np.array(bones), heads=np.array([J(b) for b in bones]), tails=np.array([J(b, 'tail') for b in bones]), parents=np.array([B[b]['parent'] or '' for b in bones]))
for n, (o, _) in PARTS.items(): print(n, len(o.data.vertices), sum(len(p.vertices) - 2 for p in o.data.polygons))
cl = {'polo': (.03, .13, .085), 'collar': (.03, .13, .085), 'placket': (.03, .13, .085), 'pants': (.62, .53, .4), 'loops': (.6, .51, .38), 'welts': (.5, .42, .3), 'belt': (.12, .07, .04), 'buckle': (.8, .8, .8), 'shoes': (.85, .85, .83), 'soles': (.9, .9, .88), 'laces': (.95, .95, .95),
      'cap': (.85, .8, .68), 'capbrim': (.85, .8, .68), 'visor': (.9, .9, .9), 'glove': (.9, .9, .9), 'eyes': (.9, .9, .9), 'buttons': (.8, .8, .75)}
for n, (o, _) in PARTS.items():
    o.data.materials.clear(); o.data.materials.append(bl.mat(n, cl.get(n, (.035, .02, .012) if 'hair' in n or 'curl' in n else (.55, .33, .22)), .8 if n != 'buckle' else .3, float(n == 'buckle')))
bpy.ops.wm.save_as_mainfile(filepath=OUT + f'/{SEX}.blend')
SEW = {'sleeve': [float(x) for x in sl], 'arm': [float(x) for x in d], 'ankle': float(an[2])}
# a dial is only stored where it shows
hats_ = {'headL'}; far = {'stache': {'jaw', 'chin', 'full', 'mouthW', 'lips', 'headL', 'noseL', 'noseT', 'skew'}, 'bigBeard': {'jaw', 'chin', 'full', 'bones', 'mouthW', 'lips', 'headL'}, 'brows': {'browY', 'browD', 'headL', 'skew', 'eyeS'}, 'lash': {'eyeS', 'eyeG', 'eyeT', 'lids', 'headL', 'browD', 'skew'}, 'head': set(DIALS), 'eyes': set(DIALS)}
for n, (o, (w_, md_)) in PARTS.items():
    ok_ = far.get(n, hats_ if w_[:, bones.index('head')].mean() > .4 else set())
    for k in DIALS:
        if k not in ok_: md_[k] = np.zeros_like(md_[k])
import export; export.run(SEX, OUT, PARTS, HI, V, MD, bones, B, J, W, WAIST, SEW)
