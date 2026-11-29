import bpy, bmesh, math, re, sys
SRC='/workspace/hive-tour-src/web/hive_route.glb'; OUT='/workspace/tour-build/decimated.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC, merge_vertices=True)
KEEP = re.compile(r'^(DOOR_|STATIC_MAT_(StoneFloor|StoneTier|StepDiffuser|Glass|GeoGlass|Screen|Soil|CharcoalStone)$)')
COLLAPSE = [(re.compile(r'^SEAT_Master'),0.28),(re.compile(r'^SEAT_EndArm'),0.35),(re.compile(r'^Clump_'),0.3),
            (re.compile(r'^STATIC_MAT_Ridge_'),0.25),(re.compile(r'^Boulder_'),0.5),(re.compile(r'^STATIC_MAT_Ground$'),0.45),
            (re.compile(r'^STATIC_MAT_Walnut$'),0.33),(re.compile(r'^STATIC_MAT_(Graphite|CeilingBacking|Diffuser|InlayJoint)$'),0.55),(re.compile(r'^STATIC_MAT_(Brass|BrassPolished|StoneWall)$'),0.7)]
def tris(me): return sum(len(p.vertices)-2 for p in me.polygons)
done=set(); report=[]
dg=bpy.context.evaluated_depsgraph_get()
for ob in list(bpy.data.objects):
    if ob.type!='MESH': continue
    me=ob.data
    if me.name in done: continue
    done.add(me.name)
    name=ob.name.split('.')[0] if ob.name.startswith(('Clump','SEAT')) else ob.name
    base=me.name
    if KEEP.match(ob.name) or (ob.parent and ob.parent.name.startswith('DOOR_')): continue
    before=tris(me)
    # 1) exact: merge coplanar faces (keeps UV islands and materials), then re-triangulate
    bm=bmesh.new(); bm.from_mesh(me)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.5), verts=bm.verts[:], edges=bm.edges[:], delimit={'UV','MATERIAL','NORMAL','SHARP'})
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free()
    # 2) lossy collapse for repeats / distant / organic
    ratio=next((r for rx,r in COLLAPSE if rx.match(ob.name) or rx.match(base)),None)
    if ratio:
        tmp=bpy.data.objects.new('tmp_dec', me); bpy.context.scene.collection.objects.link(tmp)
        m=tmp.modifiers.new('d','DECIMATE'); m.decimate_type='COLLAPSE'; m.ratio=ratio; m.use_collapse_triangulate=True
        dg=bpy.context.evaluated_depsgraph_get(); ev=tmp.evaluated_get(dg)
        nm=bpy.data.meshes.new_from_object(ev)
        bm=bmesh.new(); bm.from_mesh(nm); bm.to_mesh(me); bm.free()
        bpy.data.objects.remove(tmp); bpy.data.meshes.remove(nm)
    report.append((ob.name, before, tris(me)))
tot=0; seen={}
for ob in bpy.data.objects:
    if ob.type=='MESH': tot+=tris(ob.data)
for r in sorted(report,key=lambda r:-r[1])[:30]: print('DEC',*r)
print('TOTAL_AFTER', tot)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=False, export_materials='EXPORT', export_image_format='AUTO')
