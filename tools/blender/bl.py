"""Small Blender helpers."""
import bpy, numpy as np, math
from mathutils import Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 24
    s.cycles.use_denoising = True; s.render.threads_mode = 'AUTO'; return s
def mesh(name, v, faces, uv=None, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float,x)) for x in v], [], [tuple(f) for f in faces]); m.update()
    if uv is not None:
        l = m.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uv, dtype=np.float32).ravel())
    if smooth: m.shade_smooth()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o
def mat(name, color=(.8,.8,.8), rough=.8, metal=0, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for a, x in k.items(): b.inputs[a.replace('_',' ')].default_value = x
    return m
def verts(o, evaluated=False):
    m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh() if evaluated else o.data
    a = np.empty(len(m.vertices)*3, np.float32); m.vertices.foreach_get('co', a); return a.reshape(-1,3)
def light(sun=4, world=(.55,.65,.85), ws=.7, rot=(55,0,40)):
    L = bpy.data.lights.new('sun','SUN'); L.energy = sun; L.angle=.03; L.color=(1,.9,.78); o = bpy.data.objects.new('sun', L); o.rotation_euler = [math.radians(a) for a in rot]
    bpy.context.collection.objects.link(o); w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(*world,1); w.node_tree.nodes['Background'].inputs[1].default_value=ws
def shot(path, pos, look, res=(500,800), lens=60, ortho=None, spp=24):
    s = bpy.context.scene; c = bpy.data.objects.get('cam')
    if not c: c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c)
    s.camera = c; c.location = pos; c.rotation_euler = (Vector(look)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); c.data.lens = lens
    c.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho: c.data.ortho_scale = ortho
    s.render.resolution_x, s.render.resolution_y = res; s.cycles.samples = spp; s.render.filepath = path; bpy.ops.render.render(write_still=True)
