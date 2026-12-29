"""Models every prop and writes props.bin. Colour, roughness, metalness and occlusion are stored per vertex, so all props share one material."""
import sys, os, math, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, bl, numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
OUT = sys.argv[1]; bl.reset(); SC = bpy.context.scene; MATS = {}; CUR = []
def srgb(h): return tuple(int(h[i:i+2], 16)/255 for i in (1, 3, 5))
def M(c, r=.6, m=0.):
    k = (c, r, m)
    if k not in MATS: l = tuple(x/12.92 if x <= .04045 else ((x + .055)/1.055)**2.4 for x in srgb(c)); MATS[k] = bl.mat(f'{c}|{r}|{m}', l, r, m)
    return MATS[k]
def reg(o, mat): o.data.materials.clear(); o.data.materials.append(mat); CUR.append(o); return o
def done(o, bev=0, seg=2, sub=0, ang=35):
    if bev: m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(30)
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = sub
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(ang)); return o
def box(c, s, mat, bev=.01, rot=(0, 0, 0), seg=2, taper=None):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.scale = s; bpy.ops.object.transform_apply(scale=True)
    if taper:
        for v in o.data.vertices:
            if v.co.z > 0: v.co.x *= taper[0]; v.co.y = v.co.y*taper[1] + (taper[2] if len(taper) > 2 else 0)
    o.rotation_euler = [math.radians(a) for a in rot]; o.location = c; bpy.ops.object.transform_apply(location=True, rotation=True); return reg(done(o, min(bev, min(s)*.45), seg), mat)
def tube(P, r, mat, n=10, closed=False):
    P = [Vector(p) for p in P]; R = r if hasattr(r, '__len__') else [r]*len(P); rings = []; up = None
    for i, p in enumerate(P):
        a = P[(i-1) % len(P)] if (i or closed) else p; b = P[(i+1) % len(P)] if (i < len(P)-1 or closed) else p; d = (b - a).normalized()
        if up is None: up = d.orthogonal().normalized()
        up = (up - d*up.dot(d)).normalized(); s = d.cross(up); rings.append([p + (up*math.cos(t) + s*math.sin(t))*R[i] for t in np.linspace(0, 2*math.pi, n+1)[:-1]])
    v = [x for q in rings for x in q]; k = len(P); f = [[i % k*n + j, i % k*n + (j+1) % n, (i+1) % k*n + (j+1) % n, (i+1) % k*n + j] for i in range(k if closed else k-1) for j in range(n)]
    if not closed: f += [list(range(n))[::-1], [(k-1)*n + j for j in range(n)]]
    o = bl.mesh('t', v, f); return reg(done(o), mat)
def lathe(prof, mat, n=20, c=(0, 0, 0), rot=(0, 0, 0), ang=35):
    v = [(r*math.cos(t), r*math.sin(t), z) for r, z in prof for t in np.linspace(0, 2*math.pi, n+1)[:-1]]; k = len(prof)
    f = [[i*n + j, i*n + (j+1) % n, (i+1)*n + (j+1) % n, (i+1)*n + j] for i in range(k-1) for j in range(n)]; o = bl.mesh('l', v, f); o.rotation_euler = [math.radians(a) for a in rot]; o.location = c
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True); return reg(done(o, ang=ang), mat)
def loft(secs, mat, sub=1, closed_ring=True, caps=True):
    n = len(secs[0]); v = [p for s in secs for p in s]; f = [[i*n + j, i*n + (j+1) % n, (i+1)*n + (j+1) % n, (i+1)*n + j] for i in range(len(secs)-1) for j in range(n if closed_ring else n-1)]
    if caps: f += [list(range(n))[::-1], [(len(secs)-1)*n + j for j in range(n)]]
    o = bl.mesh('f', v, f); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return reg(done(o, sub=sub, ang=50), mat)
PARTS = {}
def save(name, ground=True):
    global CUR
    bpy.ops.object.select_all(action='DESELECT')
    for o in CUR: o.select_set(True)
    bpy.context.view_layer.objects.active = CUR[0]
    if len(CUR) > 1: bpy.ops.object.join()
    o = CUR[0]; o.name = name; CUR = []; me = o.data; me.calc_loop_triangles(); v = bl.verts(o); nr = np.empty(len(me.loops)*3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3)
    T = np.array([t.loops[:] for t in me.loop_triangles]); mi = np.array([t.material_index for t in me.loop_triangles]); L = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', L)
    ms = [m.name.split('|') for m in me.materials]; lm = np.zeros(len(L), int); lm[T.ravel()] = np.repeat(mi, 3)
    bv = BVHTree.FromPolygons([tuple(x) for x in v], [tuple(p.vertices) for p in me.polygons]); r = np.random.default_rng(1); D = r.normal(size=(28, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; size = np.ptp(v, 0).max(); dist = min(.6, size*.35)
    key = np.c_[L, np.round(nr*20), lm]; uq, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); P, N, mm = v[L[ix]], nr[ix], lm[ix]; A = np.ones(len(P)); z0 = v[:, 2].min()
    for i in range(len(P)):
        h = 0
        for d in D:
            q = d*np.sign(d @ N[i]) + N[i]*.4; q /= np.linalg.norm(q); g = bv.ray_cast(Vector(P[i] + N[i]*.004), Vector(q), dist)
            if g[0]: h += 1 - g[3]/dist*.5
            elif ground and q[2] < 0 and (P[i][2] - z0)/-q[2] < dist: h += .5
        A[i] = 1 - h/len(D)
    col = np.array([[*srgb(ms[k][0]), float(ms[k][1]), float(ms[k][2])] for k in mm]); PARTS[name] = dict(P=P, N=N, C=np.c_[col[:, :3], A], R=col[:, 3:], I=inv[T]); print(name, len(P), len(T)); o.location = (len(PARTS)*4, 0, 0)

W, CR, GR, BK, RB, ST, BG = '#f3f1ea', '#e9dfc6', '#1f4a34', '#191a1c', '#121213', '#b9bdc2', '#c9b48c'
# ---------------- cart (forward = -Y)
def sec(y, w, z0, z1, r=.5):  # rounded-rectangle section
    return [(-w, y, z0), (-w, y, z0*.4 + z1*.6), (-w*.86, y, z1), (0, y, z1 + .012), (w*.86, y, z1), (w, y, z0*.4 + z1*.6), (w, y, z0), (0, y, z0)]
body = M(W, .28); trim = M(GR, .35); black = M(BK, .55); seat = M('#cdbb98', .6); chrome = M(ST, .22, 1.)
loft([sec(-1.17, .40, .33, .47), sec(-1.12, .50, .28, .60), sec(-.92, .56, .27, .74), sec(-.72, .57, .30, .84), sec(-.60, .55, .34, .88), sec(-.56, .53, .36, .87)], body, 2)
box((0, -.575, .80), (1.0, .10, .22), black, .03, (18, 0, 0)); box((0, -1.16, .33), (.86, .10, .12), black, .04)
for s in (-1, 1):
    lathe([(0, .012), (.05, .010), (.058, 0), (.05, -.03)], M('#fff6dc', .08), 14, (s*.36, -1.125, .545), (72, 0, s*-14)); lathe([(.064, .004), (.064, -.03), (.056, -.03), (.056, .006)], chrome, 14, (s*.36, -1.123, .545), (72, 0, s*-14))
    P = [(s*(.60 + .0), -.84 + .30*math.cos(a), .24 + .31*math.sin(a)) for a in np.linspace(.0, math.pi, 13)]; loft([[(p[0] - s*.17, p[1], p[2]), (p[0], p[1], p[2]), (p[0], p[1] + .022*math.cos(a), p[2] + .022*math.sin(a)), (p[0] - s*.17, p[1] + .022*math.cos(a), p[2] + .022*math.sin(a))] for p, a in zip(P, np.linspace(0, math.pi, 13))], black, 0)
    P = [(s*.61, .72 + .30*math.cos(a), .24 + .31*math.sin(a)) for a in np.linspace(.0, math.pi, 13)]; loft([[(p[0] - s*.17, p[1], p[2]), (p[0], p[1], p[2]), (p[0], p[1] + .022*math.cos(a), p[2] + .022*math.sin(a)), (p[0] - s*.17, p[1] + .022*math.cos(a), p[2] + .022*math.sin(a))] for p, a in zip(P, np.linspace(0, math.pi, 13))], black, 0)
    box((s*.57, .0 - .08, .30), (.07, 1.0, .07), black, .02)
box((0, -.18, .285), (1.10, .86, .05), M('#2c2d2f', .9), .01)
for i in range(9): box((0, -.52 + i*.085, .314), (1.0, .022, .008), M('#3a3b3e', .9), .002)
loft([sec(.26, .53, .28, .60), sec(.32, .56, .26, .64), sec(.62, .575, .26, .70), sec(.96, .56, .28, .70), sec(1.10, .52, .32, .64), sec(1.14, .46, .36, .54)], body, 2)
for s in (-1, 1): box((s*.262, .42, .755), (.50, .50, .13), seat, .05, (3, 0, 0), 4); box((s*.262, .70, 1.02), (.50, .11, .44), seat, .045, (-10, 0, 0), 4)
for s in (-1, 1):
    tube([(s*.55, .22, .66), (s*.585, .24, .86), (s*.585, .32, .90), (s*.585, .58, .90), (s*.57, .68, .80)], .016, black); tube([(s*.50, -.66, .84), (s*.515, -.50, 1.30), (s*.52, -.36, 1.80)], .017, M('#e4e3de', .35)); tube([(s*.53, .74, .68), (s*.535, .80, 1.2), (s*.53, .78, 1.80)], .017, M('#e4e3de', .35))
tube([(-.50, -.655, .86), (.50, -.655, .86)], .012, black); tube([(-.515, -.36, 1.78), (.515, -.36, 1.78)], .014, black)
R_ = [[(-w, y, z), (-w*.97, y, z + .045), (0, y, z + .07), (w*.97, y, z + .045), (w, y, z), (0, y, z + .012)] for y, w, z in ((-.74, .52, 1.79), (-.70, .60, 1.80), (-.1, .625, 1.82), (.7, .62, 1.82), (1.04, .60, 1.80), (1.08, .52, 1.79))]; loft(R_, body, 2)
box((0, -.62, .60), (.5, .02, .18), M('#26272a', .8), .01, (12, 0, 0)); tube([(-.26, -.60, .72), (-.26, -.46, .90)], .022, black)
box((.12, -.50, .335), (.09, .03, .13), black, .01, (-35, 0, 0)); box((-.02 - .10, -.50, .335), (.07, .03, .11), black, .01, (-35, 0, 0))
box((0, 1.03, .50), (.92, .30, .05), black, .015); tube([(-.45, 1.17, .62), (.45, 1.17, .62)], .014, chrome); tube([(-.46, 1.10, 1.12), (.46, 1.10, 1.12)], .014, black)
for s in (-1, 1): box((s*.44, 1.165, .56), (.10, .02, .05), M('#a31d14', .2), .008)
for bx, bc, c2 in ((-.24, GR, CR), (.24, '#22315a', '#d9d4c6')):
    b0 = Vector((bx, 1.05, .53)); ax = Vector((0, .10, 1)).normalized()
    def ov(t, a, b): return [tuple(b0 + ax*t + Vector((a*math.cos(q), b*math.sin(q), 0))) for q in np.linspace(0, 2*math.pi, 13)[:-1]]
    loft([ov(0, .10, .085), ov(.03, .125, .105), ov(.40, .115, .10), ov(.62, .12, .105), ov(.80, .13, .115), ov(.86, .135, .12)], M(bc, .75), 1); loft([ov(.80, .138, .123), ov(.87, .142, .127), ov(.875, .125, .11)], M(BK, .6), 1); pc = b0 + ax*.30 + Vector((0, .115, 0)); box(pc, (.16, .06, .26), M(c2, .75), .02)
    r = np.random.default_rng(4 if bx < 0 else 9)
    for i in range(10):
        p = b0 + ax*.6 + Vector((r.uniform(-.08, .08), r.uniform(-.06, .06), 0)); L_ = r.uniform(.36, .56); e = p + ax*L_ + Vector((r.uniform(-.03, .03), r.uniform(-.02, .02), 0)); tube([p, e], .0055, chrome, 6)
        if i < 3: q = [tuple(e + Vector((0, 0, z))) for z in (-.10, -.06, 0, .05, .075)]; tube(q, [.022, .030, .040, .038, .012], M((c2, bc, '#7b2338')[i], .85), 9)
        else: box(e, (.055, .018, .05), M('#8f949a', .25, 1.), .006, (r.uniform(-10, 10), r.uniform(-25, 25), r.uniform(0, 180)))
save('cart')
lathe([(0, -.10), (.13, -.10), (.215, -.10), (.232, -.075), (.236, 0), (.232, .075), (.215, .10), (.135, .10), (.13, .085)], M(RB, .92), 28, rot=(0, 90, 0)); lathe([(.135, .088), (.125, .09), (.115, .06), (.05, .055), (.045, .085), (0, .088)], M('#d9dbde', .3, .9), 20, rot=(0, 90, 0))
for i in range(5): a = i/5*2*math.pi; box((.068, .078*math.cos(a), .078*math.sin(a)), (.012, .03, .03), M('#3a3c3f', .5), .004)
for i in range(26): a = i/26*2*math.pi; box((0, .236*math.cos(a), .236*math.sin(a)), (.17, .016, .010), M(RB, .95), .002, (math.degrees(a) - 90, 0, 0))
save('wheel', False)
a = np.linspace(0, 2*math.pi, 25)[:-1]; tube([(.17*math.cos(t), .17*math.sin(t), 0) for t in a], .0145, black, 8, True); lathe([(0, .012), (.045, .008), (.05, -.02), (.02, -.05)], black, 14)
for t in (0, 2.1, 4.2): tube([(0, 0, -.01), (.165*math.cos(t + 1.57), .165*math.sin(t + 1.57), 0)], .010, chrome, 6)
save('steering', False)

# ---------------- clubs: origin where the hands meet, shaft along -Z, clubface toward +X, toe toward +Y
def club(name, L, kind, sh='#9aa0a6'):
    tube([(0, 0, .135), (0, 0, .13), (0, 0, -.05), (0, 0, -.15)], [.0125, .0142, .0118, .0098] if kind != 'putt' else [.015, .0165, .015, .012], M('#1b1c1e', .85), 10); tube([(0, 0, -.14), (0, 0, -L + .05)], [.0076, .0048], M(sh, .25, .9) if kind != 'wood' else M('#22252a', .25, .3), 8)
    if kind == 'wood':
        S = []
        for y, w, h, dx in ((-.012, .022, .020, .0), (.004, .058, .034, -.022), (.035, .092, .047, -.040), (.070, .098, .050, -.045), (.098, .074, .042, -.036), (.114, .034, .024, -.018)): S.append([(dx + w/2*math.cos(q)*(1 if math.cos(q) < 0 else .62), y, -L + .030 + h/2*math.sin(q)*(1 if math.sin(q) > 0 else .75)) for q in np.linspace(0, 2*math.pi, 15)[:-1]])
        k = 1 if L > .98 else .78; S = [[(x*k, y*k, -L + .03 + (z + L - .03)*k) for x, y, z in s] for s in S]; loft(S, M('#0e1013', .16, .35), 1); box((.0085*k, .052*k, -L + .031), (.004, .074*k, .036*k), M('#b9bec4', .3, .9), .0015, (0, -9, 0)); tube([(0, 0, -L + .07), (0, .002, -L + .035)], [.0068, .0075], M(BK, .4), 8)
        box((-.03*k, .052*k, -L + .030 + .0255*k), (.028*k, .004, .001), M('#dfff00', .5), .0004)
    elif kind == 'iron':
        n = 9; S = []
        for i in range(n): t = i/(n-1); y = -.006 + t*.076; h = .024 + .032*math.sin(min(1, t*1.15 + .08)*math.pi*.62); b = .0; th = .010 - .004*t; S.append([(.004, y, -L + .004), (.004 - h*.42, y, -L + .004 + h), (.001 - h*.42 - th*.45, y, -L + .003 + h), (-.012 - th*.6, y, -L + .003)])
        loft(S, M('#c4c9ce', .24, 1.), 0); tube([(0, 0, -L + .075), (0, -.001, -L + .012)], [.0062, .0070], M('#c4c9ce', .24, 1.), 10)
        for i in range(8): z = .010 + i*.0042; box((.0046 - z*.42, .034, -L + .004 + z), (.0008, .050, .0010), M('#6d7278', .5, 1.), 0, (0, -23, 0))
    else:
        box((-.012, .010, -L + .014), (.028, .118, .026), M('#30343a', .28, .85), .005); box((-.036, .010, -L + .010), (.034, .060, .016), M('#30343a', .3, .85), .006); box((.0025, .010, -L + .014), (.002, .110, .021), M('#e8e8e4', .4), .0005); box((-.030, .010, -L + .0186), (.036, .0025, .001), M('#dfff00', .5), .0003)
    save(name, False)
club('driver', 1.02, 'wood'); club('wood', .97, 'wood'); club('iron', .85, 'iron'); club('wedge', .82, 'iron'); club('putter', .80, 'putt')
# ---------------- tee box and course furniture
dg = M('#24513a', .5); wd = M('#8a6440', .8); wd2 = M('#75522f', .82)
for i in range(3): box((0, .06 + i*.13 - .14, .45), (1.5, .11, .035), M(('#8a6440', '#7d5936', '#93703f')[i], .8), .008)
for i in range(3): box((0, .235 + i*.035, .62 + i*.13), (1.5, .03, .11), M(('#7d5936', '#93703f', '#8a6440')[i], .8), .008, (-14, 0, 0))
for s in (-1, 1): box((s*.6, .02, .22), (.06, .36, .05), dg, .012); box((s*.6, -.12, .22), (.06, .05, .44), dg, .012); box((s*.6, .22, .44), (.06, .05, .90), dg, .012, (-12, 0, 0))
save('bench')
tube([(0, 0, 0), (0, 0, .82)], .028, dg, 12); lathe([(0, 0), (.10, 0), (.115, .02), (.115, .26), (.10, .29), (.03, .31), (.03, .36), (.045, .38), (.045, .42), (0, .43)], M('#b3231a', .35), 20, (0, 0, .82)); tube([(.10, 0, 1.0), (.16, 0, 1.0)], .012, chrome); box((0, .16, .62), (.26, .05, .16), M(W, .6), .01); save('washer')
lathe([(0, 0), (.21, 0), (.24, .03), (.26, .72), (.27, .74), (.25, .76)], M('#3f4a36', .7), 18); lathe([(.265, .76), (.22, .84), (.10, .88), (0, .885)], dg, 18)
for i in range(18): a = i/18*2*math.pi; box((.252*math.cos(a), .252*math.sin(a), .39), (.018, .06, .68), wd if i % 2 else wd2, .005, (0, 0, math.degrees(a)))
save('bin')
for s in (-1, 1): box((s*.42, 0, .62), (.08, .08, 1.24), wd2, .01)
box((0, 0, .98), (.92, .055, .62), wd, .012); box((0, -.0285, .98), (.82, .006, .52), M('#163d29', .6), .003); box((0, 0, 1.33), (1.06, .16, .05), wd2, .012); save('sign')
lathe([(0, .055), (.03, .052), (.05, .035), (.055, .012), (.045, 0), (0, 0)], M('#dfff00', .3), 18); save('teemark')
lathe([(0, .0), (.0018, .012), (.0022, .040), (.0055, .050), (.0058, .053), (.004, .0525), (0, .051)], M('#f5ead0', .5), 10); save('tee', False)
tube([(0, 0, 0), (0, 0, 1.45)], .012, wd, 8); box((0, 0, 1.47), (.46, .03, .03), wd, .005)
for i in range(12): tube([(-.21 + i*.038, 0, 1.46), (-.21 + i*.038, -.075, 1.45)], .004, M('#4b4e52', .5, .8), 5)
save('rake')
# range: mats, dividers, ball baskets, target flags
box((0, 0, .012), (1.55, 1.55, .024), M('#2c6b3a', .95), .006); box((0, 0, .008), (1.64, 1.64, .016), M('#202123', .9), .004); tube([(.35, -.30, .02), (.35, -.30, .07)], .008, M('#e8e8e0', .8), 8); save('mat')
r = np.random.default_rng(3); lathe([(0, 0), (.11, 0), (.135, .19), (.14, .195), (.13, .19), (.106, .01)], M('#c9281e', .5), 16); tube([(-.137, 0, .19), (-.10, 0, .30), (.10, 0, .30), (.137, 0, .19)], .004, chrome, 6)
for i in range(46): a = r.uniform(0, 6.28); q = .10*math.sqrt(r.uniform()); bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=.0214, location=(q*math.cos(a), q*math.sin(a), .17 + .035*(1 - q/.1) + r.uniform(-.01, .01))); reg(done(bpy.context.active_object), M('#f2efe2', .4))
save('basket')
for s in (-1, 1): box((s*1.0, 0, .26), (.05, 1.5, .05), dg, .01); box((s*1.0, .7, .13), (.05, .05, .26), dg, .008); box((s*1.0, -.7, .13), (.05, .05, .26), dg, .008)
save('divider')
# rocks
for k in range(3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=.5); o = bpy.context.active_object; r = np.random.default_rng(20 + k); pl = [(lambda n: (n/np.linalg.norm(n), r.uniform(.30, .44)))(r.normal(size=3)) for _ in range(13)]; v = bl.verts(o).copy()
    for n, d in pl: e = v @ n - d; v -= np.maximum(e, 0)[:, None]*n
    v += np.sin(v*17 + k)[:, [1, 2, 0]]*.012; v *= [1.25, 1, .72]; o.data.vertices.foreach_set('co', v.astype(np.float32).ravel()); o.data.update(); reg(done(o, ang=28), M(('#9a8c78', '#857a6b', '#a89a84')[k], .95)); save(f'rock{k}')
# ---------------- clubhouse
st, tl, dk, gl, ww = M('#efe6d2', .9), M('#b4573a', .8), M('#5b4330', .75), M('#33424b', .08, .3), M('#f7f4ea', .6)
def roof(cx, cy, w, d, z, h, ov=.9):
    w += ov*2; d += ov*2; rl = max(w - d, 0)/2 + .01; v = [(-w/2, -d/2, 0), (w/2, -d/2, 0), (w/2, d/2, 0), (-w/2, d/2, 0), (-rl, 0, h), (rl, 0, h)]; o = bl.mesh('r', [(x + cx, y + cy, q + z) for x, y, q in v], [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)], smooth=False); reg(done(o), tl); sl = math.atan2(h, d/2); n = int(w/.30)
    for sg in (-1, 1):
        for i in range(n):
            x = -w/2 + .15 + i*(w - .3)/max(n-1, 1); t0 = max(0, (abs(x) - rl)/max(w/2 - rl, .01)); y1 = sg*(d/2)*t0; tube([(cx + x, cy + sg*d/2, z + .05), (cx + x, cy + y1, z + h*(1 - t0) + .05)], .075, M(('#b4573a', '#a84f33', '#c06544')[i*7 % 3], .8), 5)
    for sg in (-1, 1):
        for i in range(int(d/.30)):
            y = -d/2 + .15 + i*(d - .3)/max(int(d/.3) - 1, 1); t0 = abs(y)/(d/2); tube([(cx + sg*w/2, cy + y, z + .05), (cx + sg*(rl + (w/2 - rl)*t0), cy + y, z + h*(1 - t0) + .05)], .075, M(('#b4573a', '#a84f33', '#c06544')[i*5 % 3], .8), 5)
    tube([(cx - rl, cy, z + h + .05), (cx + rl, cy, z + h + .05)], .12, M('#a84f33', .8), 7); box((cx, cy, z - .08), (w - .1, d - .1, .14), dk, .01)
box((0, 0, 1.7), (22, 9, 3.4), st, .03); box((0, 0, .12), (23, 10, .24), M('#b9a88c', .9), .02); roof(0, 0, 22, 9, 3.45, 2.2); box((8, -6.0, 1.9), (7, 5, 3.8), st, .03); roof(8, -6.0, 7, 5, 3.85, 1.7, .7)
for i in range(6): x = -10.5 + i*2.55; box((x, -7.0, 1.45), (.34, .34, 2.9), st, .03); box((x, -7.0, .16), (.48, .48, .32), M('#d9ccb2', .9), .02)
box((-4.1, -5.75, 2.98), (13.8, 3.2, .16), dk, .02); box((-4.1, -5.75, .10), (14.2, 3.4, .2), M('#b08d6c', .85), .02)
for i in range(24): tube([(-10.8 + i*.58, -4.4, 3.30), (-10.8 + i*.58, -7.6, 3.02)], .16, M(('#b4573a', '#a84f33', '#c06544')[i*7 % 3], .8), 5)
for x in (-9.2, -6.6, -4.0): box((x, -4.53, 1.75), (1.7, .06, 1.5), gl, .01); box((x, -4.55, 1.75), (.06, .08, 1.5), ww, .01); box((x, -4.55, 2.53), (1.86, .10, .10), ww, .01); box((x, -4.55, .97), (1.86, .14, .10), ww, .01); [box((x + s*.90, -4.55, 1.75), (.10, .08, 1.6), ww, .01) for s in (-1, 1)]
box((-.6, -4.53, 1.35), (1.9, .06, 2.3), dk, .02); [box((-.6 + s*.45, -4.57, 1.45), (.70, .04, 1.7), gl, .01) for s in (-1, 1)]
for x in (6.4, 9.6): box((x, -8.53, 1.9), (1.4, .06, 1.7), gl, .01); box((x, -8.56, 2.78), (1.56, .10, .10), ww, .01); box((x, -8.56, 1.02), (1.56, .14, .10), ww, .01); box((x, -8.85, 2.72), (1.7, .74, .05), M('#24513a', .8), .01, (28, 0, 0))
for s in (-1, 1): [box((s*11.03, y, 1.8), (.06, 1.3, 1.4), gl, .01) for y in (-2, 1.5)]
box((-3, 1.0, 5.6), (.9, .9, 1.6), st, .03); save('clubhouse')
# starter shack and cart barn
box((0, 0, 1.25), (2.6, 2.2, 2.5), M('#dfe3d4', .85), .02); roof(0, 0, 2.6, 2.2, 2.52, .9, .35); box((0, -1.12, 1.55), (1.7, .06, .9), gl, .01); box((0, -1.25, 1.06), (1.9, .34, .06), wd, .01); [box((s*.92, -1.13, 1.55), (.09, .09, 1.05), dg, .01) for s in (-1, 1)]; box((0, -1.13, 2.05), (1.93, .09, .09), dg, .01); save('starter')
for i in range(7): [box((x, -3 + i*1.0, 1.25), (.14, .14, 2.5), wd2, .01) for x in (-5, 5)]
box((0, 0, 2.62), (11, 7.2, .14), M('#6b7168', .7), .02, (0, 4, 0)); box((0, 3.05, 1.3), (10.2, .12, 2.4), M('#c9c2ad', .9), .01); save('barn')

blob, head, off = [], [], 0
def put(a):
    global off
    b = a.tobytes(); b += b'\0'*(-len(b) % 4); blob.append(b); o = off; off += len(b); return o
for n, p in PARTS.items():
    lo, hi = p['P'].min(0), p['P'].max(0); q = np.round((p['P'] - lo)/np.maximum(hi - lo, 1e-6)*65535).astype(np.uint16); I = p['I'].astype(np.uint32 if len(q) > 65535 else np.uint16)
    head.append(dict(n=n, nv=len(q), ni=I.size, lo=lo.tolist(), hi=hi.tolist(), pos=put(q), nrm=put(np.round(p['N']*127).astype(np.int8)), col=put(np.round(np.clip(p['C'], 0, 1)*255).astype(np.uint8)), mr=put(np.round(p['R']*255).astype(np.uint8)), idx=put(I), wide=int(I.dtype == np.uint32)))
h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); open(OUT + '/props.bin', 'wb').write(np.uint32(len(h)).tobytes() + h + b''.join(blob)); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/props.blend')
