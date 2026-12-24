"""Small pictures of things that fly, for the Atmosphere lesson. Needs Blender's Python module (pip install bpy) and Pillow.

  python tools/atmosphere/fliers.py <airliner|balloon|station|satellite> <out.png> [width] [samples]

Everything is modeled here from simple shapes. They are illustrations of the kind of thing that flies at each height, not
models of one real aircraft or spacecraft. The station follows the broad layout of the ISS: one long truss, eight solar
wings, white radiators and a line of modules.
"""
import sys, math
import bpy
from mathutils import Vector

what, out = sys.argv[1], sys.argv[2]; width = int(sys.argv[3]) if len(sys.argv) > 3 else 640; samples = int(sys.argv[4]) if len(sys.argv) > 4 else 64
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene

def mat(name, color, rough=.5, metal=0., glow=0., alpha=1., coat=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; i = b.inputs
    i['Base Color'].default_value = (*color, 1); i['Roughness'].default_value = rough; i['Metallic'].default_value = metal; i['Alpha'].default_value = alpha; i['Coat Weight'].default_value = coat
    if glow: i['Emission Color'].default_value = (*color, 1); i['Emission Strength'].default_value = glow
    return m
def put(o, m, smooth=True):
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o
def cyl(a, b, r1, m, r2=None, n=48):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r1 if r2 is None else r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); put(o, m)
    e = o.modifiers.new('edge', 'EDGE_SPLIT'); e.split_angle = math.radians(40); return o
def ball(c, s, m): bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, location=c); o = bpy.context.object; o.scale = s; return put(o, m)
def box(c, s, m, rot=(0, 0, 0), bevel=.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = s; put(o, m, False)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o
def solid(points, faces, m, thick=0.):
    me = bpy.data.meshes.new('s'); me.from_pydata(points, [], faces); me.update(); o = bpy.data.objects.new('s', me); scene.collection.objects.link(o); o.data.materials.append(m)
    if thick: s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; b = o.modifiers.new('b', 'BEVEL'); b.width = thick * .35; b.segments = 3
    return o
def lathe(profile, m, axis='X', n=96):
    """profile: (position along the axis, radius)"""
    v, f = [], []
    for x, r in profile:
        for i in range(n):
            a = 2 * math.pi * i / n; c, s = r * math.cos(a), r * math.sin(a); v.append((x, c, s) if axis == 'X' else (c, s, x))
    for j in range(len(profile) - 1):
        for i in range(n): k = (i + 1) % n; f.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    return put(solid(v, f, m), m)

def airliner():
    white, dark = mat('white', (.86, .87, .88), .28, 0, 0, 1, .6), mat('dark', (.03, .035, .045), .3); gold = mat('gold', (.72, .45, .13), .3, .5); grey = mat('grey', (.42, .44, .47), .35, .5)
    prof = [(-3.7, .02), (-3.66, .07), (-3.5, .15), (-3.1, .24), (-2.5, .335), (-1.8, .39), (-1.2, .4), (2.2, .4), (2.7, .385), (3.05, .345), (3.35, .27), (3.55, .185), (3.66, .1), (3.7, .01)]
    lathe(prof, white)
    for s in (-1, 1):
        solid([(1.0, s * .3, -.17), (-.55, s * .3, -.17), (-1.55, s * 3.55, .2), (-1.1, s * 3.55, .2)], [(0, 1, 2, 3)], grey, .075)                    # wing
        solid([(-1.55, s * 3.53, .2), (-1.12, s * 3.53, .2), (-1.62, s * 3.72, .58), (-1.82, s * 3.72, .58)], [(0, 1, 2, 3)], gold, .04)               # winglet
        solid([(-2.75, s * .12, .13), (-3.3, s * .12, .13), (-3.75, s * 1.3, .26), (-3.45, s * 1.3, .26)], [(0, 1, 2, 3)], white, .05)                 # tailplane
        cyl((.55, s * 1.25, -.42), (-.35, s * 1.25, -.4), .2, white, .15); cyl((.56, s * 1.25, -.42), (.5, s * 1.25, -.42), .165, dark); cyl((-.3, s * 1.25, -.4), (-.52, s * 1.25, -.395), .1, grey, .04); box((.0, s * 1.25, -.22), (.6, .05, .16), white)
        for i in range(27): box((2.35 - i * .165, s * .392, .1), (.062, .03, .1), dark, bevel=.02)
        solid([(3.12, s * .3, .16), (3.38, s * .18, .13), (3.3, s * .16, .235), (3.06, s * .22, .275)], [(0, 1, 2, 3)], dark, .03)
    solid([(-2.35, 0, .3), (-3.45, 0, .2), (-3.95, 0, 1.38), (-3.5, 0, 1.38)], [(0, 1, 2, 3)], gold, .06)
    return (1.7, -7.6, 2.4), (-.05, 0, .28), 8.6, .42

def balloon():
    skin = mat('skin', (.88, .88, .86), .32, 0, 0, 1, .5); i = skin.node_tree.nodes['Principled BSDF'].inputs; i['Transmission Weight'].default_value = .35; i['Subsurface Weight'].default_value = .4
    red, white, line = mat('red', (.80, .16, .035), .55), mat('box', (.88, .88, .86), .5), mat('line', (.75, .72, .66), .6); dark = mat('d', (.05, .06, .08), .4)
    prof = [(1.6 * math.cos(a) * (1 if a < math.pi / 2 else 1.32), 1.42 * math.sin(a) * (1 if a < math.pi / 2 else (1 - .16 * (-math.cos(a)) ** 2))) for a in [math.pi * k / 48 for k in range(1, 48)]]
    lathe([(z + 1.9, r) for z, r in prof][::-1], skin, 'Z'); cyl((0, 0, -.2), (0, 0, -.42), .055, skin)
    cyl((0, 0, -.4), (0, 0, -1.2), .012, line); lathe([(-1.72, .5), (-1.62, .485), (-1.48, .41), (-1.34, .27), (-1.24, .09), (-1.2, .015)], red, 'Z')
    for k in range(10): a = k * math.pi / 5; cyl((.48 * math.cos(a), .48 * math.sin(a), -1.72), (0, 0, -2.5), .007, line)
    cyl((0, 0, -2.5), (0, 0, -3.25), .012, line); box((0, 0, -3.45), (.36, .3, .44), white, bevel=.05); box((.0, -.155, -3.42), (.2, .02, .16), dark); cyl((.13, 0, -3.3), (.42, 0, -3.02), .012, dark)
    return (2.4, -8.5, .6), (0, 0, -.05), 7.6, 1.9

def panel(cx, cy, cz, w, h, cell, frame, nx, ny, normal='Z'):
    box((cx, cy, cz), (w, h, .02), frame)
    for i in range(nx):
        for j in range(ny): box((cx - w / 2 + (i + .5) * w / nx, cy - h / 2 + (j + .5) * h / ny, cz + .012), (w / nx * .9, h / ny * .86, .012), cell)

def station():
    cell, frame = mat('cell', (.085, .11, .30), .22, .35, 0, 1, .8), mat('frame', (.62, .43, .19), .35, .7); truss, white = mat('truss', (.62, .63, .65), .4, .6), mat('white', (.86, .87, .88), .4); foil = mat('foil', (.70, .70, .72), .3, .7)
    for z in (-.09, .09):
        for y in (-.09, .09): cyl((-4.7, y, z), (4.7, y, z), .022, truss, n=12)
    for k in range(48):
        x = -4.7 + k * .2; s = 1 if k % 2 else -1; cyl((x, -.09, s * .09), (x + .2, -.09, -s * .09), .012, truss, n=8); cyl((x, .09, -s * .09), (x + .2, .09, s * .09), .012, truss, n=8); cyl((x, s * .09, .09), (x + .2, -s * .09, .09), .012, truss, n=8)
    for x in (-4.35, -3.0, 3.0, 4.35):
        for s in (-1, 1): panel(x, s * 1.95, .0, .92, 3.3, cell, frame, 2, 15); cyl((x, s * .1, 0), (x, s * 3.62, 0), .03, truss, n=12)
    for x in (-1.45, 1.45): panel(x, 1.25, -.05, .8, 1.9, white, foil, 3, 8)
    cyl((0, -.35, -.38), (0, 1.75, -.38), .235, foil); cyl((0, -.5, -.38), (0, -1.5, -.38), .25, white); cyl((0, -1.6, -.38), (0, -2.35, -.38), .2, foil, .16); cyl((-1.05, 1.05, -.38), (1.15, 1.05, -.38), .23, white)
    cyl((0, .4, -.38), (0, .4, -1.05), .15, foil); cyl((0, 1.75, -.38), (0, 1.95, -.38), .235, foil, .12); box((0, 0, -.16), (.7, .5, .22), foil, bevel=.03)
    for s in (-1, 1): panel(s * .85, -1.95, -.38, 1.2, .42, cell, frame, 6, 2)
    return (4.2, -8.6, 7.4), (0, .05, -.1), 11.6, .60

def satellite():
    cell, frame = mat('cell', (.07, .10, .31), .2, .35, 0, 1, .8), mat('frame', (.72, .73, .76), .35, .7); gold = mat('gold', (.80, .49, .13), .28, .9); white, dark = mat('w', (.87, .88, .9), .4), mat('d', (.04, .045, .06), .4)
    box((0, 0, 0), (1.0, 1.0, 1.35), gold, bevel=.04); box((0, 0, .72), (.86, .86, .1), white, bevel=.02); box((0, -.51, .1), (.55, .03, .6), dark, bevel=.02)
    for s in (-1, 1): panel(s * 2.15, 0, 0, 2.5, 1.02, cell, frame, 7, 3); cyl((s * .5, 0, 0), (s * .92, 0, 0), .04, frame, n=16)
    dish = lathe([(z, max(.004, math.sqrt(z * 1.15))) for z in [k * .02 for k in range(0, 15)]], white, 'Z'); dish.location = (0, 0, -1.12); dish.rotation_euler = (math.radians(200), math.radians(12), 0)
    cyl((0, 0, -.65), (0, 0, -.95), .05, frame, n=16); cyl((.3, .3, .75), (.3, .3, 1.25), .012, frame, n=8)
    return (2.6, -7.6, 4.0), (0, 0, -.05), 7.6, .58

eye, look, span, ratio = {'airliner': airliner, 'balloon': balloon, 'station': station, 'satellite': satellite}[what]()
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = span if ratio <= 1 else span; o = bpy.data.objects.new('c', cam); scene.collection.objects.link(o); scene.camera = o
o.location = Vector(look) + (Vector(eye) - Vector(look)).normalized() * 30; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(look) - o.location).to_track_quat('-Z', 'Y')
# light: the Sun from the upper left of the picture, blue light from the Earth below, a little sky
R = o.rotation_quaternion
def lamp(kind, direction, energy, color, size): l = bpy.data.lights.new(kind, 'SUN'); l.energy = energy; l.color = color; l.angle = size; p = bpy.data.objects.new(kind, l); p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = (R @ Vector(direction)).to_track_quat('Z', 'Y'); scene.collection.objects.link(p)
lamp('sun', (-.65, .75, .55), 4.6, (1, .95, .87), .02); lamp('earth', (.15, -1, .35), 1.25, (.42, .64, 1), .8); lamp('rim', (.8, .35, -.6), 1.6, (.7, .82, 1), .2)
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.30, .40, .56, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .34
r = scene.render; r.engine = 'CYCLES'; scene.cycles.samples = samples; scene.cycles.use_denoising = True; r.film_transparent = True; r.resolution_x = width; r.resolution_y = round(width * ratio); r.filepath = out; r.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'; r.threads_mode = 'FIXED'; r.threads = 2
bpy.ops.render.render(write_still=True)
