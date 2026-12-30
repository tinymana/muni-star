"""Bakes fold normals and occlusion, writes the compact .bin the game loads."""
import bpy, numpy as np, json, gzip, math, bl
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def bake_normal(lo, hi, path, size):
    s = bpy.context.scene; img = bpy.data.images.new('n_' + lo.name, size, size, alpha=False); img.colorspace_settings.name = 'Non-Color'
    m = lo.data.materials[0]; nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; nt.nodes.active = n
    for o in bpy.data.objects: o.hide_render = o not in (lo, hi)
    bpy.ops.object.select_all(action='DESELECT'); hi.hide_set(False); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo; hi.data.shade_smooth()
    s.cycles.samples = 4; bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=.012, max_ray_distance=.03, margin=8)
    img.filepath_raw = path; img.file_format = 'PNG'; img.save(); nt.nodes.remove(n)
def occlusion(parts, ground):
    vs, fs = [], []
    for o in parts:
        b = len(vs); vs += [tuple(x) for x in bl.verts(o)]; fs += [tuple(i + b for i in p.vertices) for p in o.data.polygons]
    z = ground; return BVHTree.FromPolygons(vs, fs)
def ao(o, bvh, n=40, dist=.22):
    r = np.random.default_rng(1); D = r.normal(size=(n, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; v = bl.verts(o); nr = np.empty(len(v)*3, np.float32); o.data.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3); out = np.ones(len(v))
    for i in range(len(v)):
        d = D*np.sign(D @ nr[i])[:, None] + nr[i]*.5; hit = 0
        for q in d:
            h = bvh.ray_cast(Vector(v[i] + nr[i]*.003), Vector(q).normalized(), dist)
            if h[0]: hit += 1 - h[3]/dist*.6
        out[i] = 1 - hit/n
    return out
ALL = {}
def run(SEX, OUT, PARTS, HI, V, MD, bones, B, J, W, WAIST, SEW):
    ALL.update(PARTS)
    for n, h in HI.items(): bake_normal(PARTS[n][0], h, f'{OUT}/{SEX}_{n}_n.png', 1024)
    base = [PARTS[n][0] for n in ('polo', 'pants', 'collar', 'head', 'arms', 'belt', 'shoes', 'soles')]; bvh = occlusion(base, 0); own = occlusion([PARTS['legs'][0]], 0); bare = occlusion([o for o in base if o.name not in ('pants', 'shoes')] + [PARTS['legs'][0]], 0); mk = list(MD)
    CORE = set('polo pants shorts collar placket buttons belt buckle loops welts shoes soles laces cap capbrim visor bucket tie hairLow hairTop curlLow curlTop hairTail hairPuff hairBob head arms glove legs eyes brows lash'.split())
    write(SEX, OUT, {n: p for n, p in PARTS.items() if n in CORE}, '', bones, B, J, W, WAIST, SEW, mk, own, bare, bvh); write(SEX, OUT, {n: p for n, p in PARTS.items() if n not in CORE}, '_x', bones, B, J, W, WAIST, SEW, mk, own, bare, bvh)
def write(SEX, OUT, PARTS, TAG, bones, B, J, W, WAIST, SEW, mk, own, bare, bvh):
    blob, head = [], {'bones': [{'n': b, 'p': bones.index(B[b]['parent']) if B[b]['parent'] in bones else -1, 'h': [round(float(x), 5) for x in J(b)], 't': [round(float(x), 5) for x in J(b, 'tail')]} for b in bones], 'morphs': mk, 'waist': WAIST, 'sew': SEW, 'parts': []}; off = 0
    def put(a):
        nonlocal off
        b = a.tobytes(); b += b'\0'*(-len(b) % 4); blob.append(b); o = off; off += len(b); return o
    for n, (o, (wt, md)) in PARTS.items():
        me = o.data; me.calc_loop_triangles(); v = bl.verts(o); L = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', L); tri = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('loops', tri)
        uv = np.zeros((len(L), 2), np.float32)
        if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv.ravel()) if False else None; a = np.empty(len(L)*2, np.float32); (me.uv_layers[0].data.foreach_get('uv', a), None) if me.uv_layers else None; uv = a.reshape(-1, 2) if me.uv_layers else uv
        key = np.c_[L, np.round(uv*4096).astype(int)]; uq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); rs = uq[:, 0].astype(np.uint16); ru = np.clip(np.round(uq[:, 1:]/4096*65535), 0, 65535).astype(np.uint16)
        lo, hi = v.min(0), v.max(0); q = np.round((v - lo)/np.maximum(hi - lo, 1e-6)*65535).astype(np.uint16); ix = np.argsort(-wt, 1)[:, :4]; ww = np.take_along_axis(wt, ix, 1); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-6); w8 = np.round(ww*255).astype(int); w8[:, 0] += 255 - w8.sum(1)
        A = ao(o, own if n == 'legs' else bare if n in ('shorts', 'shoes', 'laces') else occlusion([q[0] for m, q in ALL.items() if m in ('pants', 'head', 'arms', n)], 0) if n in ('shirtOut', 'hoodie') else bvh) if not ('hair' in n or 'curl' in n) else np.ones(len(v)); hair = 'hair' in n or 'curl' in n
        p = {'n': n, 'nv': len(v), 'nr': len(rs), 'ni': len(tri), 'lo': lo.tolist(), 'hi': hi.tolist(), 'pos': put(q), 'jt': put(ix.astype(np.uint8)), 'wt': put(w8.astype(np.uint8)), 'ao': put(np.round(A*255).astype(np.uint8)), 'src': put(rs), 'uv': put(ru), 'idx': put(inv[tri].astype(np.uint16))}
        if hair:
            c = np.empty(len(L)*3, np.float32); me.corner_normals.foreach_get('vector', c); c = c.reshape(-1, 3); nn = np.zeros((len(v), 3)); nn[L] = c; p['nrm'] = put(np.round(nn*127).astype(np.int8))
        ms, mo = [], []
        for k in mk: s = max(np.abs(md[k]).max(), 1e-6); ms.append(float(s)); mo.append(put(np.round(md[k]/s*127).astype(np.int8)) if s > 2e-4 else -1)
        p['ms'], p['mo'] = ms, mo; head['parts'].append(p)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); open(f'{OUT}/{SEX}{TAG}.bin', 'wb').write(np.uint32(len(h)).tobytes() + h + b''.join(blob))
