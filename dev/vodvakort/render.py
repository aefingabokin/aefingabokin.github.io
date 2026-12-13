# Keyrt með: Blender -b --disable-autoexec Startup.blend --python render.py -- <out_dir> [samples]
import bpy, sys, os, math, mathutils
sys.path.insert(0, os.path.dirname(__file__))
from groups import group_of, skip
argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]; SAMPLES = int(argv[1]) if len(argv) > 1 else 64
os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene
for c in bpy.data.collections: c.hide_render = False
def unexclude(lc):
    lc.exclude = False; lc.hide_viewport = False
    for ch in lc.children: unexclude(ch)
unexclude(bpy.context.view_layer.layer_collection)
mus = bpy.data.collections['4: Muscular system']
keep = [o for o in mus.all_objects if o.type == 'MESH' and len(o.data.vertices) > 50 and not skip(o.name.rsplit('.', 1)[0])]
# Andlits- og höfuðleðursvöðvar víkja fyrir sléttu höfði (eins og gína), svo myndin verði ekki óhugnanleg
def zc(o):
    ws = [o.matrix_world @ mathutils.Vector(v) for v in o.bound_box]; return (min(w.z for w in ws) + max(w.z for w in ws)) / 2
keep = [o for o in keep if group_of(o.name.rsplit('.', 1)[0]) or zc(o) < 1.49]
import bmesh
me = bpy.data.meshes.new('YrHead'); bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=48, radius=1.0)
for v in bm.verts:
    x, y, z = v.co
    k = 1 - 0.28 * max(0, -z) ** 1.5          # mjórri að neðan (kjálki)
    f = 1 + 0.08 * max(0, -y) * max(0, -z)     # haka aðeins fram
    v.co = mathutils.Vector((x * 0.074 * k, y * 0.097 * (f if y < 0 else 1), z * 0.094))
bm.to_mesh(me); bm.free()
for p_ in me.polygons: p_.use_smooth = True
head = bpy.data.objects.new('YrHead.x', me); head.location = (0, 0.006, 1.585)
sc.collection.objects.link(head); keep.append(head); bpy.context.view_layer.update()
FEMALE = len(argv) > 2 and argv[2] == 'kona'
if FEMALE:
    # Kvenlíkami: hlutföllum karllíkansins breytt (mjórri axlir og mitti, breiðari mjaðmir, meiri rass) og brjóst bætt við.
    # Allt er samhverft um x = 0, svo vinstri og hægri hlið haldast eins og hendur lenda ekki inni í búknum.
    import bisect
    ZK = [0.00, 0.40, 0.55, 0.72, 0.84, 0.93, 1.02, 1.10, 1.20, 1.32, 1.42, 1.52, 1.70]
    SX = [0.94, 0.94, 0.97, 1.05, 1.09, 1.07, 0.92, 0.84, 0.86, 0.87, 0.85, 0.88, 0.94]
    def lerp(zk, v, z):
        if z <= zk[0]: return v[0]
        if z >= zk[-1]: return v[-1]
        i = bisect.bisect_right(zk, z) - 1; t = (z - zk[i]) / (zk[i + 1] - zk[i]); t = t * t * (3 - 2 * t)
        return v[i] + (v[i + 1] - v[i]) * t
    def bump(z, c, w): return math.exp(-((z - c) / w) ** 2)
    def deform(p):
        x, y, z = p
        sx = lerp(ZK, SX, z)
        sy = 1.0 - 0.07 * bump(z, 1.08, 0.10)                       # grennra mitti á dýptina
        if y > 0: sy += 0.22 * bump(z, 0.88, 0.09)                   # rassinn aftur
        if y > 0: sy -= 0.08 * bump(z, 1.28, 0.12)                   # minna bak
        return mathutils.Vector((x * sx, y * sy, z))
    done = set()
    for o in keep:
        if o.data in done or o.data.users > 1: o.data = o.data.copy()
        done.add(o.data)
        M = o.matrix_world; Mi = M.inverted()
        for v in o.data.vertices: v.co = Mi @ deform(M @ v.co)
    for side in (-1, 1):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1.0)
        for v in bm.verts:
            x, y, z = v.co
            fy = (1.0 - 0.62 * max(0.0, z)) if y < 0 else 0.5          # efri hlutinn hallar inn í brjóstvöðvann
            v.co = mathutils.Vector((x * 0.056, y * 0.050 * fy, z * (0.062 if z > 0 else 0.050)))
        me2 = bpy.data.meshes.new('YrBreast'); bm.to_mesh(me2); bm.free()
        for p_ in me2.polygons: p_.use_smooth = True
        br = bpy.data.objects.new(f'Sternocostal head of pectoralis major muscle.yb{side}', me2)
        br.location = (side * 0.088, -0.098, 1.25); sc.collection.objects.link(br); keep.append(br)
    head.scale = (0.94, 0.94, 0.95)
    bpy.context.view_layer.update()
keepset = set(keep)
for o in sc.objects: o.hide_render = o not in keepset
print('KEEP', len(keep))
# Útlínur líkamans (fyrir myndavél)
lo = mathutils.Vector((1e9,) * 3); hi = -lo
for o in keep:
    for v in o.bound_box:
        w = o.matrix_world @ mathutils.Vector(v); lo = mathutils.Vector(map(min, lo, w)); hi = mathutils.Vector(map(max, hi, w))
print('BBOX', tuple(lo), tuple(hi))
cx = (lo.x + hi.x) / 2; cz = (lo.z + hi.z) / 2; H = hi.z - lo.z
W_PX, H_PX = 480, 1100
cam_data = bpy.data.cameras.new('YrCam'); cam_data.type = 'ORTHO'; cam_data.ortho_scale = H * 1.04
cam = bpy.data.objects.new('YrCam', cam_data); sc.collection.objects.link(cam); sc.camera = cam
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W_PX, H_PX, 100
sc.render.film_transparent = True
sc.render.use_freestyle = False; sc.render.use_compositing = False; sc.render.use_sequencer = False
for vl in sc.view_layers: vl.use_freestyle = False
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
for o in list(sc.objects):
    if o.type == 'LIGHT': o.hide_render = True
w = bpy.data.worlds.new('YrWorld'); w.use_nodes = True; sc.world = w
bg = w.node_tree.nodes.get('Background'); bg.inputs[0].default_value = (0.02, 0.03, 0.05, 1); bg.inputs[1].default_value = 0.25
def light(name, kind, energy, loc, size=1.0):
    d = bpy.data.lights.new(name, kind); d.energy = energy
    if kind == 'AREA': d.size = size
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = loc
    tgt = mathutils.Vector((cx, 0, cz)); o.rotation_euler = (tgt - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
def place(view):
    s = -1 if view == 'front' else 1   # framhliðin snýr í -Y
    cam.location = (cx, s * 6, cz); cam.rotation_euler = (math.radians(90), 0, 0 if s < 0 else math.radians(180))
    for o in [x for x in sc.objects if x.name.startswith('YrL')]: bpy.data.objects.remove(o)
    light('YrLkey', 'AREA', 140, (cx - 2.0 * (-s), s * 3.0, cz + 2.2), 2.5)
    light('YrLfill', 'AREA', 40, (cx + 2.5 * (-s), s * 2.5, cz + 0.2), 3.0)
    light('YrLrimL', 'AREA', 160, (cx - 2.2, -s * 2.0, cz + 1.0), 1.2)
    light('YrLrimR', 'AREA', 160, (cx + 2.2, -s * 2.0, cz + 1.0), 1.2)
    light('YrLtop', 'AREA', 50, (cx, 0, cz + 2.5), 2.0)
shade = bpy.data.materials.new('YrShade'); shade.use_nodes = True
bsdf = shade.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value = (0.72, 0.72, 0.72, 1); bsdf.inputs['Roughness'].default_value = 0.42
for k in ('Coat Weight',):
    if k in bsdf.inputs: bsdf.inputs[k].default_value = 0.25
GCOL = {'chest': (1, 0, 0), 'back': (0, 1, 0), 'shoulders': (0, 0, 1), 'arms': (1, 1, 0), 'legs': (1, 0, 1), 'glutes': (0, 1, 1), 'core': (1, 1, 1), None: (0.2, 0.2, 0.2)}
idmat = {}
for g, c in GCOL.items():
    m = bpy.data.materials.new(f'YrId_{g}'); m.diffuse_color = (*c, 1); idmat[g] = m
orig = {o: [s.material for s in o.material_slots] for o in keep}
def set_mats(fn):
    for o in keep:
        if not o.material_slots: o.data.materials.append(None)
        for s in o.material_slots: s.link = 'OBJECT'; s.material = fn(o)
for view in ('front', 'back'):
    place(view)
    # 1) Skygging: allir vöðvar í ljósgráu, Cycles
    set_mats(lambda o: shade)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    try:
        sc.cycles.device = 'GPU'; bpy.context.preferences.addons['cycles'].preferences.compute_device_type = 'METAL'
        bpy.context.preferences.addons['cycles'].preferences.get_devices()
        for d in bpy.context.preferences.addons['cycles'].preferences.devices: d.use = True
    except Exception as e: print('GPU?', e)
    sc.render.filepath = os.path.join(OUT, f'shade_{view}.png'); bpy.ops.render.render(write_still=True)
    # 2) Vöðvahópar: flatir litir án jöfnunar (Workbench)
    set_mats(lambda o: idmat[group_of(o.name.rsplit('.', 1)[0])])
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'MATERIAL'
    sc.display.render_aa = 'OFF'; sc.display.shading.show_object_outline = False
    sc.render.filepath = os.path.join(OUT, f'id_{view}.png'); bpy.ops.render.render(write_still=True)
print('DONE')
