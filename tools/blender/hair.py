"""Fits MakeHuman's own hair and eyebrows (CC0, part of the MakeHuman release) to our two golfers and packs them for the game.
usage: hair.py SEX MODELS OUT. MODELS is the proxies folder with hair/ and eyebrows/ in it. One small file for each style, fetched when somebody has it.
Every hair is tied to three points on the same base body the golfers are made from, so it follows each face and skull by itself."""
import sys, os, json, numpy as np
from PIL import Image
sys.argv, (SEX, SRC, DST) = [sys.argv[0], sys.argv[1], '/tmp/hairbuild'], sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__)); exec(compile(open(here + '/golfer.py').read().split('# ---- binding')[0], 'golfer.py', 'exec'))
os.makedirs(DST, exist_ok=True); nk, hd = J('neck_01'), J('head'); body = V[:13380]; eyeL = V[mh.group('helper-l-eye')].mean(0); earz = eyeL[2] - .012
KEEP = ['headL', 'ears', 'browD', 'old', 'faceA', 'faceB', 'faceC', 'heavy', 'slim', 'muscle', 'jaw', 'full', 'bones']
def load(kind, n):
    d = json.load(open(f'{SRC}/{kind}/{n}/{n}.json')); R = np.array(d['ref_vIdxs']); w = np.array(d['weights'], float); o = np.array(d['offsets'], float); F, U, f, i = [], [], d['faces'], 0; uv = np.array(d['uvs'][0], float).reshape(-1, 2)
    while i < len(f):
        t = f[i]; i += 1; k = 4 if t & 1 else 3; F.append(f[i:i+k]); i += k + (1 if t & 2 else 0)
        if t & 8: U.append(f[i:i+k]); i += k
        else: U.append([0]*k)
    return {'R': R, 'w': w, 'P': np.einsum('ij,ijk->ik', w, V[R]) + np.stack([o[:, 0], -o[:, 2], o[:, 1]], 1)*.1, 'F': F, 'U': U, 'uv': uv, 'O': np.arange(len(R))}
def bind(q, A): return np.einsum('ij,ijk->ik', q['w'], A[q['R']])
def islands(q):
    p = np.arange(len(q['P']))
    def root(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for f in q['F']:
        for b in f[1:]: p[root(b)] = root(f[0])
    r = np.array([root(a) for a in range(len(p))]); return np.unique(r, return_inverse=True)[1].ravel()
def keep(q, ok):
    """only the faces whose corners are all wanted"""
    j = [k for k, f in enumerate(q['F']) if all(ok[a] for a in f)]; ids = sorted({a for k in j for a in q['F'][k]}); m = {a: b for b, a in enumerate(ids)}
    return {**q, 'R': q['R'][ids], 'w': q['w'][ids], 'P': q['P'][ids], 'F': [[m[a] for a in q['F'][k]] for k in j], 'U': [q['U'][k] for k in j]}
def weights(q, hang):
    wt = bind(q, WM); A = np.zeros((len(bones),)*2)
    for i, b in enumerate(bones):  # nothing pulls on hair but the head, the neck and the top of the back
        to = b if b in ('head', 'neck_01', 'spine_03') else 'spine_03' if any(s in b for s in ('clavicle', 'arm', 'spine', 'hand')) else 'head'; A[i, bones.index(to)] = 1
    wt = wt @ A; wt /= np.maximum(wt.sum(1, keepdims=True), 1e-6); h = np.zeros(len(bones)); h[bones.index('head')] = 1
    f = np.clip((nk[2] + .06 - q['P'][:, 2])/.09, 0, 1)[:, None]*(.8 if hang else 0); return h*(1 - f) + wt*f
def normals(q, round_):
    P = q['P']; N = np.zeros_like(P)
    for f in q['F']:
        a, b, c = P[f[0]], P[f[1]], P[f[2]]; n = np.cross(b - a, c - a)
        if len(f) == 4: n = n + np.cross(c - a, P[f[3]] - a)
        for i in f: N[i] += n
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; c = np.c_[np.zeros(len(P)), np.full(len(P), hd[1] - .01), np.maximum(P[:, 2] - .03, nk[2])]; c[:, 2] = np.minimum(c[:, 2], eyeL[2] + .03); r = P - c; r /= np.linalg.norm(r, axis=1)[:, None]
    N *= np.where((N*r).sum(1) < 0, -1, 1)[:, None]; N = N*(1 - round_) + r*round_; return N/np.linalg.norm(N, axis=1)[:, None]
def write(name, parts, hang=False, dials=KEEP):
    """parts: (name, mesh, how round to shade it, whose picture it wears)"""
    blob, off, out = [], [0], []
    def put(a): b = a.tobytes(); b += b'\0'*(-len(b) % 4); blob.append(b); s = off[0]; off[0] += len(b); return s
    for pn, q, round_, pic in parts:
        P, L = q['P'], np.array([a for f in q['F'] for a in f]); LU = np.array([a for f in q['U'] for a in f]); uv = q['uv'][LU]; tri = []; o = 0
        for f in q['F']: tri += [o, o+1, o+2] + ([o, o+2, o+3] if len(f) == 4 else []); o += len(f)
        key = np.c_[L, np.round(uv*8192).astype(int)]; uq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); rs = uq[:, 0].astype(np.uint16); ru = np.clip(np.round(uq[:, 1:]/8192*65535), 0, 65535).astype(np.uint16)
        lo, hi = P.min(0), P.max(0); pq = np.round((P - lo)/np.maximum(hi - lo, 1e-6)*65535).astype(np.uint16); wt = weights(q, hang); ix = np.argsort(-wt, 1)[:, :4]; ww = np.take_along_axis(wt, ix, 1); w8 = np.round(ww/ww.sum(1, keepdims=True)*255).astype(int); w8[:, 0] += 255 - w8.sum(1)
        N = q.get('N'); N = normals(q, round_) if N is None else N
        p = {'n': pn, 't': pic, 'nv': len(P), 'nr': len(rs), 'ni': len(tri), 'lo': lo.tolist(), 'hi': hi.tolist(), 'pos': put(pq), 'jt': put(ix.astype(np.uint8)), 'wt': put(w8.astype(np.uint8)), 'ao': put(np.full(len(P), 255, np.uint8)), 'src': put(rs), 'uv': put(ru), 'idx': put(inv[np.array(tri)].astype(np.uint16)), 'nrm': put(np.round(N*127).astype(np.int8))}
        ms, mo = [], []
        for k in MD:
            d = bind(q, MD[k]) if k in dials else None; s = np.abs(d).max() if d is not None else 0; ms.append(float(max(s, 1e-6))); mo.append(put(np.round(d/s*127).astype(np.int8)) if s > 3e-4 else -1)
        p['ms'], p['mo'] = ms, mo; out.append(p); print(f'{name:8s} {pn:10s} {len(P):5d} points {len(tri)//3:6d} triangles', 'z', np.round(P[:, 2].min(), 3), 'to', np.round(P[:, 2].max(), 3), flush=True)
    h = json.dumps({'morphs': list(MD), 'parts': out}, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); open(f'{DST}/{SEX}_{name}.bin', 'wb').write(np.uint32(len(h)).tobytes() + h + b''.join(blob))
def picture(kind, n, size=512, name=None):
    """what is left of the paint once its color is out: how light each strand is, and where there is hair at all"""
    import glob
    a = np.asarray(Image.open(sorted(glob.glob(f'{SRC}/{kind}/{n}/textures/*'))[0]).convert('RGBA'), np.float32)/255; al = a[..., 3]; g = a[..., :3] @ [.35, .45, .2]; on = al > .5; lo, md, hi = np.percentile(g[on], [2, 50, 98]); g = np.where(g < md, .5*(g - lo)/max(md - lo, 1e-3), .5 + .5*(g - md)/max(hi - md, 1e-3)); g = np.clip(g, 0, 1)
    from scipy.ndimage import distance_transform_edt as edt
    i = edt(~on, return_distances=False, return_indices=True); g = np.where(on, g, g[i[0], i[1]]); return np.stack([g]*3 + [al], -1)
def save(a, name, size=512): im = Image.fromarray((a*255).round().astype(np.uint8), 'RGBA'); im = im.resize((size, size), Image.LANCZOS) if im.size[0] != size else im; im.save(f'{DST}/{name}.webp', quality=82, alpha_quality=90, method=6, exact=True)
from mathutils import Vector
from mathutils.bvhtree import BVHTree
skin_ = BVHTree.FromPolygons([tuple(x) for x in V], [tuple(map(int, f[1])) for f in mh.FACES if f[0] == 'body'])
def spine(x, z):
    h = skin_.ray_cast(Vector((x, .6, z)), Vector((0, -1, 0)), 1.2); return h[0][1] if h[0] else None
def drape(q, was):
    """what hangs down the back lies on the shirt, wherever it ended up"""
    P = q['P'].copy()
    for i in np.flatnonzero(P[:, 2] < nk[2] + .045):
        x = np.clip(P[i, 0], -.11, .11); a, b = spine(x, was[i, 2]), spine(x, P[i, 2]); 
        if a is None or b is None or P[i, 1] < hd[1]: continue
        k = np.clip((nk[2] + .045 - P[i, 2])/.05, 0, 1); d = np.clip(was[i, 1] - a, .010, .026) + .020; P[i, 1] = P[i, 1]*(1 - k) + (b + d)*k
    return {**q, 'P': P}
def squash(q, z0, k, side=1., back=0.):
    """shorter below z0, with its tips kept"""
    P = q['P'].copy(); d = np.maximum(z0 - P[:, 2], 0); P[:, 2] += d*(1 - k); f = np.clip(d/.10, 0, 1); P[:, 0] *= 1 - (1 - side)*f; P[:, 1] += back*f; return drape({**q, 'P': P}, q['P'])
def at(P, k=3):
    """tie loose points to the skull behind them"""
    from scipy.spatial import cKDTree
    top = np.flatnonzero(body[:, 2] > eyeL[2]); d, i = cKDTree(body[top]).query(P, k=k); w = 1/(d + 1e-3); return top[i], w/w.sum(1, keepdims=True)
FEM = SEX == 'female'
for n, s, r in (('short', 'short02', .35), ('curly', 'short01', .4), ('back', 'short04', .35), ('pixie', 'short03', .45), ('bob', 'bob02', .5), ('swept', 'bob01', .5), ('braid', 'Braid01', .4), ('afro', 'afro01', .7)):
    q = load('hair', s); write(n, [('hair', q, r, n)], hang=n == 'braid')
    if FEM: save(picture('hair', s), n)
q = load('hair', 'long01'); write('long', [('hair', squash(q, nk[2] + .06, .72 if FEM else .50, .92), .5, 'long')], hang=True)
def short_(q, z0, k, side):
    """cut to the collar: every strand keeps its place in the pile, and the pile keeps the shape it has higher up"""
    P = q['P'].copy(); zs = np.linspace(P[:, 2].min(), P[:, 2].max(), 40); top_ = np.array([P[np.abs(P[:, 2] - z) < .014][:, 1].max() if (np.abs(P[:, 2] - z) < .014).any() else np.nan for z in zs]); ok = ~np.isnan(top_); prof = lambda z: np.interp(z, zs[ok], top_[ok])
    z = P[:, 2].copy(); d = np.maximum(z0 - z, 0); P[:, 2] += d*(1 - k); f = np.clip(d/.10, 0, 1); P[:, 1] = np.where(d > 0, prof(P[:, 2]) - np.clip(prof(z) - P[:, 1], 0, .03), P[:, 1]); P[:, 0] *= 1 - (1 - side)*f; return {**q, 'P': P}
m = keep(q, (q['P'][:, 1] > hd[1] - .005) & (q['P'][:, 2] < eyeL[2] + .012)); z_ = np.clip((m['P'][:, 2] - nk[2] - .03)/(eyeL[2] - nk[2] - .03), 0, 1); m['P'][:, 0] *= 1 - .22*z_; m['P'][:, 1] = hd[1] + (m['P'][:, 1] - hd[1])*(1 - .22*z_); write('mullet', [('hair', load('hair', 'short02'), .35, 'short'), ('hairLong', short_(m, nk[2] + .10, .30, .80), .5, 'long')], hang=True)
# tied back: the cap of hair is one mesh, and whatever hangs from the tie is another, because that part swings
t = load('hair', 'ponytail01'); I = islands(t); far = [i for i in range(I.max() + 1) if t['P'][I == i][:, 2].min() < nk[2] + .035 and t['P'][I == i][:, 1].min() > hd[1] + .03]
loose = np.isin(I, far); capped, tail = keep(t, ~loose), keep(t, loose); top_ = tail['P'][tail['P'][:, 2] > tail['P'][:, 2].max() - .02]; tie = top_.mean(0); print('tied at', tie.round(3), 'cap', capped['P'].min(0).round(3), capped['P'].max(0).round(3))
write('tail', [('hair', capped, .4, 'tail'), ('hairTail', tail, .3, 'tail')])
def coil(c, R, r, turns, n=56, m=9):
    """hair wound round on itself into a bun"""
    ax = c - np.array([0, hd[1] - .01, eyeL[2] + .03]); ax /= np.linalg.norm(ax); u = np.cross(ax, [1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(ax, u); P, F, U, uv = [], [], [], []
    for i in range(n):
        s = i/(n - 1); a = s*turns*2*np.pi; rad = R*(1 - .80*s**1.1); h = .75*r + 1.35*r*s; k = r*(1.05 - .15*s)*min(1, .55 + 5*s); d = u*np.cos(a) + v*np.sin(a)
        for j in range(m): b = j/(m - 1)*2*np.pi; P.append(c + d*(rad + k*np.cos(b)) + ax*(h + k*.85*np.sin(b))); uv.append([.04 + .20*abs(j/(m - 1)*2 - 1), .95 - .75*((s*turns*.55) % 1)])
    for i in range(n - 1):
        for j in range(m - 1): f = [i*m + j, i*m + j + 1, i*m + m + j + 1, i*m + m + j]; F.append(f); U.append(f)
    P = np.array(P); R_, w = at(P); m_ = c + ax*r; N = P - m_; N /= np.linalg.norm(N, axis=1)[:, None]; return {'P': P, 'F': F, 'U': U, 'uv': np.array(uv), 'R': R_, 'w': w, 'N': N}
write('bun', [('hair', capped, .4, 'tail'), ('hairBun', coil(tie + [0, -.006, .012], .027, .0165, 2.1), .0, 'long')])
a = load('hair', 'afro01'); c = a['P'].mean(0); x = np.deg2rad(-62); M_ = np.array([[1, 0, 0], [0, np.cos(x), -np.sin(x)], [0, np.sin(x), np.cos(x)]]); P = (a['P'] - c) @ M_.T*.60 + tie + [0, .030, .040]; R_, w = at(P); N = P - P.mean(0); N /= np.linalg.norm(N, axis=1)[:, None]
write('puff', [('hair', capped, .4, 'tail'), ('hairPuff', {**a, 'P': P, 'R': R_, 'w': w, 'N': N}, .8, 'afro')])
if FEM: save(picture('hair', 'long01'), 'long'); save(picture('hair', 'ponytail01'), 'tail')
# ---- eyebrows, eight pairs on one picture. Ours sit where the brow is, which is higher than on the head they were drawn for
def lift(q):
    P = q['P'].copy(); P[:, 0] *= .93; P[:, 2] += .0135 if not FEM else .0150
    for i, p_ in enumerate(P):
        h = skin_.ray_cast(Vector((p_[0]*1.25, -.5, p_[2])), Vector((-p_[0]*.25, .5 + hd[1], 0)).normalized(), 1); P[i] = np.array(h[0]) + np.array(h[1])*.0011
    d, k = cKDTree(body).query(P, k=3); w = 1/(d + 5e-4); return {**q, 'P': P, 'R': k, 'w': w/w.sum(1, keepdims=True)}
from scipy.spatial import cKDTree
A = np.zeros((512, 1024, 4), np.float32); A[..., :3] = .4
for j, b in enumerate(('001', '002', '004', '006', '008', '009', '010', '012')):
    q = lift(load('eyebrows', 'eyebrow' + b)); x, y = j % 4, j//4; q['uv'] = (q['uv']*.98 + .01 + [x, 1 - y])/[4, 2]; write(f'brow{j}', [('brows', q, .3, 'brows')], dials=list(DIALS) + ['old', 'faceA', 'faceB', 'faceC', 'heavy', 'slim'])
    if FEM: a = picture('eyebrows', 'eyebrow' + b); a = np.asarray(Image.fromarray((a*255).astype(np.uint8), 'RGBA').resize((256, 256), Image.LANCZOS), np.float32)/255; A[y*256:y*256+256, x*256:x*256+256] = a
if FEM: Image.fromarray((A*255).round().astype(np.uint8), 'RGBA').save(f'{DST}/brows.webp', quality=82, alpha_quality=90, method=6, exact=True)
# ---- eyelashes: they close with the eye
q = load('eyelashes', 'eyelashes02'); I = islands(q); top = np.zeros(len(I), bool); zc = q['P'][:, 2]
for i in range(I.max() + 1): top[I == i] = zc[I == i].mean() > eyeL[2] - .001
print('lash', [(int((I == i).sum()), round(float(zc[I == i].mean() - eyeL[2]), 4)) for i in range(I.max() + 1)])
lk = (keep(q, top)); low_ = keep(q, ~top); a = picture('eyelashes', 'eyelashes02'); a[..., :3] = .5; a[..., 3] *= .95 if FEM else .62; save(a, f'lash_{SEX}', 256)
write('lash', [('lash', lk, .2, f'lash_{SEX}')], dials=list(MD))
# ---- a mustache: the bushiest eyebrow we have, grown over the lip in a few layers
if not FEM:
    nose = body[(np.abs(body[:, 0]) < .004) & (body[:, 2] < eyeL[2]) & (body[:, 2] > eyeL[2] - .06)]; tip = nose[np.argmin(nose[:, 1])]; mz = tip[2] - .0205; P, F, U, uv = [], [], [], []
    for side in (1, -1):
        for lay, (out, grow) in enumerate(((.0012, 1.), (.0030, .96), (.0046, .86), (.0056, .70))):
            b0 = len(P); n, m = 11, 5
            for i in range(n):
                u = i/(n - 1); x = side*(.0008 + .0325*u*grow); mid = mz - .0010 - .0125*u**1.9; h = (.0072 - .0030*u)*grow
                for j in range(m):
                    v = j/(m - 1)*2 - 1; z = mid + v*h; q = skin_.ray_cast(Vector((x, -.4, z)), Vector((0, 1, 0)), 1); p_, n_ = np.array(q[0]), np.array(q[1]); P.append(p_ + n_*(out*(1 - .75*abs(v)**2.5)*(1 - .55*u**3) + .0006))
                    uv.append([.262 + .215*(u*.95 + .03*lay*(1 - u)), .178 - .142*(j/(m - 1))])
            for i in range(n - 1):
                for j in range(m - 1): f = [b0 + i*m + j, b0 + i*m + j + 1, b0 + i*m + m + j + 1, b0 + i*m + m + j]; F.append(f); U.append(f)
    P = np.array(P); d, k = cKDTree(body).query(P, k=3); w = 1/(d + 5e-4); write('stache', [('stache', {'P': P, 'F': F, 'U': U, 'uv': np.array(uv), 'R': k, 'w': w/w.sum(1, keepdims=True)}, .3, 'brows')], dials=list(MD))
