"""Cut clothes from the fitted body suit, drape them with a cloth simulation."""
import bpy, bmesh, numpy as np, mh, bl
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def part(v, name, keep=None):
    F = [f for f in mh.FACES if f[0] == name]
    if keep is not None: F = [f for f in F if keep(v[f[1]].mean(0))]
    ids = sorted({i for f in F for i in f[1]}); m = {a: b for b, a in enumerate(ids)}
    uv = [mh.VT[t] for f in F for t in f[2]]
    return np.array(ids), v[ids].copy(), [[m[i] for i in f[1]] for f in F], uv

def cut(o, planes):
    """planes: (point, normal pointing to the side that is removed)"""
    b = bmesh.new(); b.from_mesh(o.data)
    for p, n in planes:
        bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=p, plane_no=n, clear_outer=True, dist=1e-4)
    b.to_mesh(o.data); b.free(); o.data.update()

def subdivide(o, n):
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; apply(o)

def apply(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

def set_verts(o, v): o.data.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); o.data.update()
def normals(o):
    a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)

def drape(o, body, pin, frames=45, grow=.05, mass=.25, bend=.4, tension=12, dist=.004):
    """pin: per-vertex weight 0..1. grow: how much looser than the start shape the cloth wants to be."""
    g = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pin):
        if w > 0: g.add([i], float(w), 'REPLACE')
    bpy.context.view_layer.objects.active = body
    c = body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = dist; body.collision.cloth_friction = 12
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings
    s.quality = 7; s.mass = mass; s.tension_stiffness = s.compression_stiffness = tension; s.shear_stiffness = tension * .4
    s.bending_stiffness = bend; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = -grow; s.air_damping = 2
    m.collision_settings.distance_min = dist; m.collision_settings.collision_quality = 3
    m.collision_settings.use_self_collision = False
    m.point_cache.frame_end = frames
    sc = bpy.context.scene; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    v = bl.verts(o, True).copy(); o.modifiers.clear(); body.modifiers.clear(); sc.frame_set(1); set_verts(o, v); return v

def push_out(o, bvh, d):
    """No vertex may sit closer than d to the body."""
    v = bl.verts(o).copy()
    for i, p in enumerate(v):
        h = bvh.find_nearest(Vector(p))
        if h[0] is None: continue
        s = (Vector(p) - h[0]).dot(h[1])
        if s < d: v[i] = np.array(Vector(p) + h[1] * (d - s))
    set_verts(o, v)

def smooth(o, it, f=.5, keep=None):
    b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table()
    vs = [x for x in b.verts if not x.is_boundary and (keep is None or not keep(x.co))]
    for _ in range(it): bmesh.ops.smooth_vert(b, verts=vs, factor=f, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    b.to_mesh(o.data); b.free(); o.data.update()
