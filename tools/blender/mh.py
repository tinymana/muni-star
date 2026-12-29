"""MakeHuman (CC0) base mesh loader: applies shape targets, returns numpy arrays in metres, Z up, facing -Y."""
import gzip, json, os, numpy as np
D = os.environ.get('MPFB_DATA', '/home/claude/scratch/mpfb/src/mpfb/data')
T = D + '/targets/'

def load_obj():
    v, vt, faces, g = [], [], [], None
    for l in open(D + '/3dobjs/base.obj'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '):
            p = [q.split('/') for q in l.split()[1:]]
            faces.append((g, [int(q[0]) - 1 for q in p], [int(q[1]) - 1 for q in p]))
    return np.array(v), np.array(vt), faces

V0, VT, FACES = load_obj()

def target(name):
    out = np.zeros_like(V0)
    with gzip.open(T + name + '.target.gz', 'rt') as f:
        for l in f:
            if l.startswith('#') or not l.strip(): continue
            a = l.split(); out[int(a[0])] = [float(x) for x in a[1:4]]
    return out

def shape(parts):
    v = V0.copy()
    for n, w in parts.items():
        if w: v += target(n) * w
    return v

def to_b(v):  # decimetres Y-up -> metres Z-up
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) * 0.1

def rig():
    r = json.load(open(D + '/rigs/standard/rig.game_engine.json'))
    w = json.load(open(D + '/rigs/standard/weights.game_engine.json'))['weights']
    return r.get('bones', r), w

GROUPS = json.load(open(D + '/mesh_metadata/basemesh_vertex_groups.json'))
def group(n):
    s = []
    for a, b in GROUPS[n]: s += range(a, b + 1)
    return np.array(s)

def joint(vb, spec):
    st = spec['strategy']
    if st == 'CUBE': return vb[group(spec['cube_name'])].mean(0)
    if st == 'MEAN': return vb[spec['vertex_indices']].mean(0)
    if st == 'VERTEX': return vb[spec['vertex_index']]
    if st == 'XYZ':
        i = spec['vertex_indices']; return np.array([vb[i[0]][0], vb[i[1]][1], vb[i[2]][2]])
    raise ValueError(st)
