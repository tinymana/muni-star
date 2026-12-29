"""Foliage atlas (modelled leaves rendered in Cycles), turf textures (modelled blades), and the tree meshes that use them."""
import sys, os, math, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bl, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
OUT = sys.argv[1]; R = np.random.default_rng(11); TMP = OUT + '/tmp_'
def setup(size, ortho):
    s = bl.reset(); s.view_settings.view_transform = 'Standard'; s.render.film_transparent = True; s.cycles.samples = 40; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c); c.data.type = 'ORTHO'; c.data.ortho_scale = ortho; c.location = (0, 0, 10); c.data.clip_end = 30; s.camera = c; s.render.resolution_x = s.render.resolution_y = size; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; return s
def nmat():
    m = bpy.data.materials.new('N'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); g = n.nodes.new('ShaderNodeNewGeometry'); v = n.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = (.5,)*3; v.inputs[2].default_value = (.5,)*3; e = n.nodes.new('ShaderNodeEmission'); o = n.nodes.new('ShaderNodeOutputMaterial')
    n.links.new(g.outputs['Normal'], v.inputs[0]); n.links.new(v.outputs[0], e.inputs[0]); n.links.new(e.outputs[0], o.inputs[0]); return m
def render(name):
    s = bpy.context.scene; s.render.filepath = TMP + name + '_c.png'; bpy.ops.render.render(write_still=True); s.view_settings.view_transform = 'Raw'; s.view_layers[0].material_override = nmat(); s.cycles.samples = 12; s.cycles.use_denoising = False; s.render.filepath = TMP + name + '_n.png'; bpy.ops.render.render(write_still=True)
    c, n = np.asarray(Image.open(TMP + name + '_c.png'), np.float32)/255, np.asarray(Image.open(TMP + name + '_n.png'), np.float32)/255; return c, n
class Mesh:
    def __init__(s): s.v, s.f, s.c = [], [], []; s.n = 0
    def add(s, v, f, col): s.v.append(np.asarray(v)); s.f += [[i + s.n for i in q] for q in f]; s.c += [col]*len(f); s.n += len(v)
    def obj(s, rough=.5):
        o = bl.mesh('m', np.concatenate(s.v), s.f); a = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'CORNER'); k = np.repeat(np.array([[*c, 1] for c in s.c], np.float32), [len(q) for q in s.f], 0); a.data.foreach_set('color', k.ravel())
        m = bpy.data.materials.new('leaf'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; t = nt.nodes.new('ShaderNodeVertexColor'); t.layer_name = 'col'; nt.links.new(t.outputs[0], b.inputs['Base Color']); o.data.materials.append(m); return o
def rot(a, ax): ax = ax/np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + math.sin(a)*K + (1 - math.cos(a))*K@K
def frame(d, up): d = d/np.linalg.norm(d); s = np.cross(d, up); s /= np.linalg.norm(s) + 1e-9; return np.stack([d, s, np.cross(s, d)], 1)
def leaf(L, W, fold=.25, curl=.25, sickle=0., n=6):
    v, f = [], []
    for i in range(n+1): t = i/n; w = W*math.sin(math.pi*min(1, t*.96 + .02)**.8)**.9*.5; x = L*t; z = -curl*L*t*t; y = sickle*L*math.sin(t*math.pi*.5)**2; v += [(x, y - w, z + w*fold*2), (x, y, z), (x, y + w, z + w*fold*2)]
    for i in range(n): a = i*3; f += [(a, a+1, a+4, a+3), (a+1, a+2, a+5, a+4)]
    return np.array(v), f
def twig(M, P, r0, r1, col):
    P = np.array(P); n = 5; v, f = [], []
    for i, p in enumerate(P): d = P[min(i+1, len(P)-1)] - P[max(i-1, 0)]; F = frame(d, np.array([0, 0, 1.01])); r = r0 + (r1 - r0)*i/(len(P)-1); v += [p + F[:, 1]*math.cos(a)*r + F[:, 2]*math.sin(a)*r for a in np.linspace(0, 2*math.pi, n+1)[:-1]]
    for i in range(len(P)-1): f += [(i*n + j, i*n + (j+1) % n, (i+1)*n + (j+1) % n, (i+1)*n + j) for j in range(n)]
    M.add(v, f, col)
def J(c, a=.18): k = R.normal()*a; return tuple(max(.003, x*(1 + k + R.normal()*a*.35)) for x in c)
def branch(M, p, ang, L, depth, lf, col, tw, spread=.7, nl=9, droop=0., z=0.):
    P = [np.array(p, float)]; a = ang; k = 7
    for i in range(k): a += R.normal()*.10; d = np.array([math.cos(a), math.sin(a) - droop*(i/k), R.normal()*.18 + z]); P.append(P[-1] + d/np.linalg.norm(d)*L/k)
    twig(M, P, .010*L + .002, .002, tw)
    if depth > 0:
        for i in range(2, k+1): [branch(M, P[i], a + s*spread*R.uniform(.7, 1.3), L*R.uniform(.42, .62), depth-1, lf, col, tw, spread, nl, droop, z) for s in ((-1, 1) if i % 2 else (1 if R.uniform() < .5 else -1,))]
    else:
        for i in range(1, k+1):
            for _ in range(max(1, nl//k + (R.uniform() < .6))):
                v, f = lf(); d = np.array([math.cos(a + R.normal()*1.1), math.sin(a + R.normal()*1.1) - droop*1.6, R.normal()*.45]); F = frame(d, np.array([R.normal()*.5, R.normal()*.5, 1.])); M.add(P[i] + v@F.T, f, J(col()))
TI = {}
def tile(name, build, ortho):
    setup(512, ortho); M = Mesh(); build(M); M.obj(); TI[name] = render(name); print(name, M.n, 'alpha', TI[name][0][..., 3].mean().round(2))
G1, G2 = (.115, .185, .045), (.17, .235, .06)
oakc = lambda: G1 if R.uniform() < .7 else G2; oakl = lambda: leaf(R.uniform(.075, .11), R.uniform(.035, .05), .2, .2)
eucc = lambda: ((.15, .20, .085), (.20, .25, .11), (.24, .22, .09))[R.choice(3, p=[.55, .35, .10])]; eucl = lambda: leaf(R.uniform(.15, .23), R.uniform(.020, .030), .15, .15, R.choice([-1, 1])*R.uniform(.15, .3))
def oak(M):
    for i in range(6): a = i/6*6.283 + R.normal()*.3; branch(M, (0, 0, 0), a, .62, 2, oakl, oakc, (.12, .09, .06), .75, 7)
def euc(M):
    for i in range(7): x = R.uniform(-.4, .4); branch(M, (x*.35, .62, R.uniform(-.1, .1)), -math.pi/2 + x*1.3, .72, 1, eucl, eucc, (.30, .22, .15), .5, 10, .25)
def fan(M, dead=False):
    n = 46; c0 = np.array([0, -.30, 0]); twig(M, [(0, -1.0, 0), (0, -.62, .02), (0, -.30, 0)], .016, .012, (.30, .30, .10) if not dead else (.36, .26, .14))
    for i in range(n):
        t = i/(n-1)*2 - 1; a = math.pi/2 + t*2.35; L = (1.10 - .28*abs(t)**2)*R.uniform(.92, 1.04)*(1 if not dead else R.uniform(.75, 1)); dr = R.uniform(.15, .5)*(1 if not dead else 1.8); P = []; k = 7
        for j in range(k+1): s = j/k; b = a + (R.normal()*.05 if dead else 0)*s; q = c0 + np.array([math.cos(b), math.sin(b), 0])*L*s*(1 - .10*s*dr); q[1] -= .22*dr*max(0, s - .55)**2*3; q[2] = .05*(1 if i % 2 else -1)*min(1, s*3) - .12*dr*s*s; P.append(q)
        side = np.array([-math.sin(a), math.cos(a), 0]); v, f = [], []
        for j, q in enumerate(P): s = j/k; w = .042*min(1, s*3.4 + .12)*(1 - max(0, s - .5)*1.9)**1; v += [q - side*w, q + [0, 0, -.014], q + side*w]
        for j in range(k): a_ = j*3; f += [(a_, a_+1, a_+4, a_+3), (a_+1, a_+2, a_+5, a_+4)]
        M.add(v, f, J((.13, .20, .05) if not dead else (.34, .25, .13), .14))
def boug(M):
    bc = lambda: ((.62, .035, .16), (.72, .07, .22), (.14, .22, .06))[R.choice(3, p=[.42, .22, .36])]; bl_ = lambda: leaf(R.uniform(.055, .08), R.uniform(.045, .06), .35, .1)
    for i in range(7): branch(M, (0, 0, 0), i/7*6.283 + R.normal()*.2, .60, 2, bl_, bc, (.2, .15, .08), .75, 8)
def grassy(M):
    for i in range(150): x = R.normal()*.10; a = math.pi/2 + R.normal()*.42 + x*1.6; L = R.uniform(.9, 1.7); v, f = leaf(L, R.uniform(.012, .022), .3, 0, R.normal()*.18, 8); F = np.stack([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]], 1); M.add(np.array([x, -.98, R.uniform(-.1, .1)]) + v@F.T, f, J((.30, .28, .10) if R.uniform() < .55 else (.20, .24, .08)))
def purple(M):
    grassy2 = 120
    for i in range(grassy2): x = R.normal()*.14; a = math.pi/2 + R.normal()*.35 + x*1.4; L = R.uniform(.7, 1.1); v, f = leaf(L, .018, .3, 0, R.normal()*.15, 6); F = np.stack([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]], 1); M.add(np.array([x, -.98, 0]) + v@F.T, f, J((.17, .22, .09)))
    for i in range(34):
        x = R.normal()*.16; a = math.pi/2 + R.normal()*.25 + x; L = R.uniform(1.1, 1.75); P = [np.array([x, -.98, .1]) + np.array([math.cos(a), math.sin(a), 0])*L*t for t in np.linspace(0, 1, 6)]; twig(M, P, .006, .004, (.2, .24, .1))
        for j in range(46): t = R.uniform(.62, 1); v, f = leaf(.035, .022, .2, .2, 0, 3); b = R.uniform(0, 6.28); F = frame(np.array([math.cos(b), math.sin(b)*.6 + .5, R.normal()*.5]), np.array([0, 0, 1.1])); M.add(P[0] + (P[-1] - P[0])*t + v@F.T, f, J((.30, .20, .52), .2))
tile('oak', oak, 2.0); tile('oak2', oak, 2.0); tile('euc', euc, 2.0); tile('euc2', euc, 2.0); tile('fan', fan, 2.0); tile('dead', lambda M: fan(M, True), 2.0); tile('boug', boug, 2.0)
# last tile: left half ornamental grass / right half barks
tile('grassy', grassy, 2.0); tile('purple', purple, 2.0)
def noise(N, sx, sy, seed): a = gaussian_filter(np.random.default_rng(seed).normal(size=(N, N)), (sy, sx), mode='wrap'); return (a - a.mean())/a.std()
def bark(kind):
    N = 512
    if kind == 'oak': h = -np.abs(noise(N, 5, 24, 1)) - .5*np.abs(noise(N, 3, 9, 2)); h = (h - h.mean())/h.std(); c = np.array([.42, .34, .27])*(1 + .22*h[..., None]) + noise(N, 40, 40, 3)[..., None]*.02
    elif kind == 'euc': p = noise(N, 26, 60, 4) + .5*noise(N, 9, 30, 5); e = np.clip((p - .35)/.10, 0, 1); h = e*1.3 + .12*noise(N, 3, 14, 6); c = np.array([.76, .68, .56])*(1 - e[..., None]) + np.array([.50, .40, .31])*e[..., None]; c *= 1 + .05*noise(N, 4, 22, 7)[..., None]; c += np.array([.05, .02, -.02])*noise(N, 60, 60, 8)[..., None]
    else: y = np.arange(N)[:, None]/N*26; h = np.abs((y + .15*noise(N, 60, 6, 9)) % 1 - .5)*2 + .25*noise(N, 2, 10, 10); c = np.array([.47, .40, .32])*(.72 + .32*h[..., None])
    gy, gx = np.gradient(h); n = np.dstack([-gx*2.2, gy*2.2, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return np.dstack([np.clip(c, 0, 1), np.ones((N, N))]), np.dstack([n*.5 + .5, np.ones((N, N))])
for k in ('oak', 'euc', 'palm'): TI['bark_' + k] = bark(k)
order = ['oak', 'oak2', 'euc', 'euc2', 'fan', 'dead', 'boug', 'grassy', 'purple', 'bark_oak', 'bark_euc', 'bark_palm']; AC, AN = np.zeros((1536, 2048, 4), np.float32), np.zeros((1536, 2048, 3), np.float32)
for i, n in enumerate(order):
    c, m = TI[n]; y, x = i//4*512, i % 4*512; a = c[..., 3]; idx = distance_transform_edt(a < .6, return_distances=False, return_indices=True); AC[y:y+512, x:x+512, :3] = c[..., :3][idx[0], idx[1]]; AC[y:y+512, x:x+512, 3] = a; AN[y:y+512, x:x+512] = m[..., :3][idx[0], idx[1]]
Image.fromarray((np.clip(AC, 0, 1)*255).astype(np.uint8)).save(OUT + '/foliage.webp', quality=86, method=6, exact=True); Image.fromarray((np.clip(AN, 0, 1)*255).astype(np.uint8)).save(OUT + '/foliage_n.webp', quality=82, method=6)

# ---- turf tiles
def turf(name, size, count, L, W, cols, lean, N=1024, patch=0):
    setup(N, size); vs, fs, cs = [], [], []; k = 4; n = 0
    for i in range(count):
        p = R.uniform(-size/2, size/2, 2); a = R.uniform(0, 6.283); l = L*R.uniform(.6, 1.15); w = W*R.uniform(.7, 1.2); le = lean*R.uniform(.4, 1.3); d = np.array([math.cos(a), math.sin(a)]); s = np.array([-d[1], d[0]]); c = J(cols[R.choice(len(cols), p=[.52, .30, .18] if len(cols) == 3 else None)], .16); b = []
        for j in range(k+1): t = j/k; o = p + d*l*math.sin(le*t); z = l*math.cos(le*t)*t; ww = w*(1 - t**2*.9)*.5; b += [(*(o - s*ww), z), (*(o + s*ww), z + w*.2)]
        b = np.array(b); Sx = {0} | ({1} if p[0] < -size/2 + l else set()) | ({-1} if p[0] > size/2 - l else set()); Sy = {0} | ({1} if p[1] < -size/2 + l else set()) | ({-1} if p[1] > size/2 - l else set())
        for sx in Sx:
            for sy in Sy: vs.append(b + [sx*size, sy*size, 0]); fs += [(n+2*j, n+2*j+1, n+2*j+3, n+2*j+2) for j in range(k)]; cs += [c]*k; n += len(b)
    M = Mesh(); M.v = vs; M.f = fs; M.c = cs; M.n = n; M.obj(); q = size; g = bl.mesh('soil', [(-q, -q, -.001), (q, -q, -.001), (q, q, -.001), (-q, q, -.001)], [(0, 1, 2, 3)]); g.data.materials.append(bl.mat('soil', (.055, .05, .02), 1)); c, m = render(name)
    m = m[..., :3]*2 - 1; m = np.dstack([m[..., 0], m[..., 1], np.abs(m[..., 2])]); m[..., :2] *= .8; m[..., 2] += .45; m /= np.linalg.norm(m, axis=2, keepdims=True); lum = c[..., :3]; Image.fromarray((np.clip(lum, 0, 1)*255).astype(np.uint8)).save(f'{OUT}/{name}_c.webp', quality=84, method=6); Image.fromarray(((m*.5 + .5)*255).astype(np.uint8)).save(f'{OUT}/{name}_n.webp', quality=80, method=6); print(name, 'mean', lum.mean((0, 1)).round(3))
g = [(.12, .22, .045), (.17, .27, .06), (.25, .27, .09)]
turf('rough', 1.1, 21000, .085, .0050, g, 1.25); turf('fair', .55, 30000, .016, .0028, [(.13, .24, .05), (.18, .29, .065), (.21, .29, .08)], .85, 1024)
N = 1024; h = noise(N, 1.0, 1.0, 1)*.35 + noise(N, 3, 3, 2)*.4 + np.sin((np.arange(N)[:, None]/N*2*math.pi*22) + noise(N, 40, 40, 3)*1.6)*.9; gy, gx = np.gradient(h); n = np.dstack([-gx*.55, gy*.55, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); Image.fromarray(((n*.5 + .5)*255).astype(np.uint8)).save(OUT + '/sand_n.webp', quality=84, method=6)
