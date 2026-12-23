"""Blender scenes for /science/structures/. Procedural models, not scans or photographs.
  python -m venv v && v/bin/pip install bpy pillow
  v/bin/python render.py comb|sandwich|materials OUT.png [width] [samples]
"""
import bpy, bmesh, math, random, sys
from mathutils import Vector
which, out = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1600
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 96
random.seed(6)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = SPP
S.cycles.use_denoising = True; S.cycles.max_bounces = 10; S.cycles.transmission_bounces = 8
S.render.resolution_x = W; S.render.resolution_y = int(W * 10 / 16)
S.render.filepath = out; S.view_settings.view_transform = 'AgX'
try: S.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.018, .021, .03, 1)
def studio(sky, ground=(.05, .05, .055)):
    """Soft grey studio for reflections and fill; the camera still sees the dark backdrop."""
    n = world.node_tree; bg = n.nodes['Background']; out_ = n.nodes['World Output']
    b2 = n.nodes.new('ShaderNodeBackground'); mix = n.nodes.new('ShaderNodeMixShader'); lp = n.nodes.new('ShaderNodeLightPath')
    g = n.nodes.new('ShaderNodeTexCoord'); sep = n.nodes.new('ShaderNodeSeparateXYZ'); ramp = n.nodes.new('ShaderNodeValToRGB')
    n.links.new(g.outputs['Generated'], sep.inputs[0]); n.links.new(sep.outputs['Z'], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = (*ground, 1); ramp.color_ramp.elements[1].color = (*sky, 1); ramp.color_ramp.elements[1].position = .7
    n.links.new(ramp.outputs[0], b2.inputs[0]); n.links.new(lp.outputs['Is Camera Ray'], mix.inputs[0])
    n.links.new(b2.outputs[0], mix.inputs[1]); n.links.new(bg.outputs[0], mix.inputs[2]); n.links.new(mix.outputs[0], out_.inputs[0])

def mat(name, color, metal=0, rough=.4, noise=0, scale=8, aniso=0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    if noise:
        t = n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
        c = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping')
        if aniso: mp.inputs['Scale'].default_value = (1, aniso, 1)
        n.links.new(c.outputs['Object'], mp.inputs[0]); n.links.new(mp.outputs[0], t.inputs['Vector'])
        u = n.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = noise; u.inputs['Distance'].default_value = .02
        n.links.new(t.outputs[0], u.inputs['Height']); n.links.new(u.outputs[0], b.inputs['Normal'])
    return m
def area(loc, target, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.size = size; l.color = color
    o = bpy.data.objects.new('a', l); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
def camera(loc, target, lens, fstop=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); S.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.camera = o
    if fstop: c.dof.use_dof = True; c.dof.focus_distance = (Vector(target) - Vector(loc)).length; c.dof.aperture_fstop = fstop
def obj(name, verts, faces, m, smooth=False, bevel=0, slots=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.validate()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(m)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o
def floor(z, color=(.03, .032, .038), rough=.38):
    obj('floor', [(-60, -60, z), (60, -60, z), (60, 60, z), (-60, 60, z)], [(0, 1, 2, 3)], mat('floor', color, 0, rough, .05, 3))
def corner(cx, cy, r, i): a = math.radians(60 * i + 30); return (cx + r * math.cos(a), cy + r * math.sin(a))

def core(cols, rows, l, t, h, m, origin=(0, 0, 0), keep=lambda x, y: True, jitter=0):
    """Hexagon tubes along Z: every wall is a closed thin box, so cut edges show the true wall thickness."""
    ox, oy, oz = origin; walls = {}; w = math.sqrt(3) * l
    for r in range(rows):
        for c in range(cols):
            cx, cy = (c + .5 * (r % 2)) * w - cols * w / 2, r * 1.5 * l - rows * .75 * l
            if not keep(cx, cy): continue
            P = [corner(cx, cy, l, i) for i in range(6)]
            for i in range(6):
                a, b = P[i], P[(i + 1) % 6]; walls[tuple(sorted(((round(a[0], 3), round(a[1], 3)), (round(b[0], 3), round(b[1], 3)))))] = 1
    v, f = [], []
    for a, b in walls:
        d = Vector((b[0] - a[0], b[1] - a[1])).normalized(); n = Vector((-d.y, d.x)) * t / 2; e = d * t * .28
        pts = [(a[0] - e.x + n.x, a[1] - e.y + n.y), (b[0] + e.x + n.x, b[1] + e.y + n.y), (b[0] + e.x - n.x, b[1] + e.y - n.y), (a[0] - e.x - n.x, a[1] - e.y - n.y)]
        k = len(v); v += [(x + ox, y + oy, oz) for x, y in pts] + [(x + ox, y + oy, oz + h) for x, y in pts]
        f += [(k, k+1, k+2, k+3), (k+4, k+5, k+6, k+7), (k, k+1, k+5, k+4), (k+1, k+2, k+6, k+5), (k+2, k+3, k+7, k+6), (k+3, k, k+4, k+7)]
    me = bpy.data.meshes.new('core'); me.from_pydata(v, [], f); o = bpy.data.objects.new('core', me); S.collection.objects.link(o); me.materials.append(m)
    return o

if which == 'comb':
    wax = mat('wax', (.95, .62, .20), 0, .42, .28, 7, Subsurface_Weight=.55, Subsurface_Scale=.12, Coat_Weight=.15)
    cap = mat('cap', (.80, .52, .20), 0, .55, .6, 9, Subsurface_Weight=.5, Subsurface_Scale=.1)
    honey = mat('honey', (1, .55, .07), 0, .03, 0, 1, Transmission_Weight=.92, IOR=1.49, Coat_Weight=.4)
    R, COLS, ROWS, D = 1, 19, 15, 3.4
    jit = {}
    def J(p):
        k = (round(p[0], 2), round(p[1], 2))
        if k not in jit: jit[k] = (p[0] + random.gauss(0, .022), p[1] + random.gauss(0, .022))
        return jit[k]
    N = 8  # points per side
    def ring(P, C, off, rnd):
        """Rounded hexagon: walls thicken at the corners, as in worn natural comb."""
        pts = []
        for i in range(6):
            a, b = Vector(P[i]), Vector(P[(i + 1) % 6])
            for j in range(N):
                p = a.lerp(b, j / N); q = p - C; ang = math.atan2(q.y, q.x)
                inr = min((Vector(P[k]) - C).length for k in range(6)) * .866
                circ = C + q.normalized() * inr
                pts.append(p.lerp(circ, rnd) - q.normalized() * off)
        return pts
    v, f = [], []; hv, hf, cv, cf = [], [], [], []
    def loft(V, F, rings):
        k = len(V); n = len(rings[0])
        for r in rings: V += r
        for a in range(len(rings) - 1):
            for i in range(n):
                j = (i + 1) % n; F.append((k + a*n + i, k + a*n + j, k + (a+1)*n + j, k + (a+1)*n + i))
        return k + (len(rings) - 1) * n
    for r in range(ROWS):
        for c in range(COLS):
            cx, cy = (c + .5 * (r % 2) - COLS / 2) * math.sqrt(3), (r - ROWS / 2) * 1.5
            P = [J(corner(cx, cy, R, i)) for i in range(6)]; C = Vector((sum(p[0] for p in P) / 6, sum(p[1] for p in P) / 6))
            bump = .05 + random.random() * .04
            z = lambda pts, h: [(p.x, p.y, h) for p in pts]
            rings = [z(ring(P, C, 0, 0), bump * .2), z(ring(P, C, .03, .12), bump), z(ring(P, C, .075, .3), bump * .9), z(ring(P, C, .10, .36), -.06),
                     z(ring(P, C, .07, .22), -.35), z(ring(P, C, .055, .14), -1.4), z(ring(P, C, .055, .1), -D)]
            last = loft(v, f, rings); n = 6 * N; apex = len(v); v.append((C.x, C.y, -D - .35))
            f += [(last + i, last + (i + 1) % n, apex) for i in range(n)]
            u = cx * .55 + cy * .9 + random.gauss(0, 1.6)
            if u > 6.2:   # capped store
                h0 = -.05; rr = [z(ring(P, C, .06, .3), h0)] + [[(C.x + (p.x - C.x) * s, C.y + (p.y - C.y) * s, h0 + .13 * (1 - s*s) + random.gauss(0, .008)) for p in ring(P, C, .06, .3)] for s in (.8, .55, .3, .08)]
                q = loft(cv, cf, rr); cf.append(tuple(q + i for i in range(n)))
            elif u > -5.5:
                h = -.22 - random.random() * .5 if u > -1 else -1.1 - random.random()
                rr = [z(ring(P, C, .05, .3), h + .05)] + [[(C.x + (p.x - C.x) * s, C.y + (p.y - C.y) * s, h + .05 * s ** 6) for p in ring(P, C, .05, .3)] for s in (.93, .8, .5, .1)]
                q = loft(hv, hf, rr); hf.append(tuple(q + i for i in range(n)))
                low = loft(hv, hf, [z(ring(P, C, .05, .3), h + .05), z(ring(P, C, .06, .15), -D + .05)]); hf.append(tuple(low + i for i in range(n)))
    comb = obj('wax', v, f, wax, True); comb.modifiers.new('s', 'SUBSURF').render_levels = 1
    obj('honey', hv, hf, honey, True); obj('cap', cv, cf, cap, True)
    obj('spine', [(-40, -40, -D - .4), (40, -40, -D - .4), (40, 40, -D - .4), (-40, 40, -D - .4)], [(0, 1, 2, 3)], wax)
    area((-9, 9, 9), (0, 0, 0), 6, 2300, (1, .93, .82)); area((11, -3, 6), (0, 0, 0), 5, 520, (.75, .85, 1)); area((0, 0, -3.65), (0, 0, 5), 24, 1500, (1, .62, .22))
    studio((.75, .68, .55), (.3, .16, .05)); camera((-3.2, -10.5, 9.8), (.2, -.5, 0), 48, 1.1)

elif which == 'sandwich':
    alu = mat('foil', (.80, .82, .85), 1, .24, .12, 5, 14); skin = mat('skin', (.70, .72, .75), 1, .3, .10, 3, 40)
    glue = mat('glue', (.32, .11, .015), 0, .25, .2, 12, Transmission_Weight=.3)
    L, H, x0, y0 = .42, 2.0, 7.2, 4.2
    core(28, 16, L, .032, H, alu, keep=lambda x, y: abs(x) < x0 and abs(y) < y0)
    def plate(xa, xb, ya, yb, z, t, m): 
        obj('p', [(x, y, q) for q in (z, z + t) for x, y in ((xa, ya), (xb, ya), (xb, yb), (xa, yb))], [(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], m, bevel=.012)
    plate(-x0 - .3, x0 + .3, -y0 - .3, y0 + .3, -.17, .13, skin); plate(-x0 - .3, x0 + .3, -y0 - .3, y0 + .3, -.04, .04, glue)
    plate(-x0 - .3, -.6, -y0 - .3, y0 + .3, H + .04, .13, skin); plate(-x0 - .3, -.45, -y0 - .3, y0 + .3, H, .04, glue)
    floor(-.2); area((-7, 10, 11), (0, 0, 1), 7, 2300, (1, .95, .88)); area((12, 2, 7), (0, 0, 1), 5, 1300, (.7, .84, 1)); area((-3, -13, 5), (0, 0, 1), 8, 700)
    studio((.62, .66, .74)); camera((10.5, -14.5, 9.6), (.9, -.2, .5), 44, 4)

else:
    M = [mat('wax', (.83, .47, .10), 0, .42, .25, 6, Subsurface_Weight=.5, Subsurface_Scale=.1), mat('pla', (.02, .32, .42), 0, .36, .5, 1.5, 60),
         mat('alu', (.80, .82, .85), 1, .25, .1, 5, 14), mat('steel', (.36, .37, .39), 1, .33, .2, 7), mat('ti', (.52, .47, .44), 1, .38, .25, 14)]
    M[1].node_tree.nodes['Mapping'].inputs['Scale'].default_value = (.2, .2, 40)
    for i, m in enumerate(M):
        o = core(7, 7, .4, .075, 1.5, m, origin=((i - 2) * 5.0, 0, 0), keep=lambda x, y: math.hypot(x + .15, y + .3) < 2.0)
    floor(0); area((-9, 9, 12), (0, 0, 0), 8, 3300, (1, .95, .88)); area((14, 1, 8), (0, 0, 0), 6, 1900, (.72, .85, 1)); area((0, -14, 7), (0, 0, 0), 12, 1300)
    studio((.8, .84, .92)); camera((0, -19, 15.5), (0, .1, .3), 31)
bpy.ops.render.render(write_still=True)
