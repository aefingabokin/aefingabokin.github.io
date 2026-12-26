# Plöturnar og stöngin efst á heimasíðunni (myndir/lod/*.webp), teiknaðar í Blender.
# /Applications/Blender.app/Contents/MacOS/Blender -b -P plotur.py -- <úttaksmappa> <hlutir, t.d. 25,20,bar> <sýni> <kvarði>
# Gefur gegnsæjar .png sem er svo breytt í .webp (gæði 86).
import bpy, math, sys
from mathutils import Vector
out=sys.argv[sys.argv.index('--')+1]; which=sys.argv[sys.argv.index('--')+2].split(','); S=int(sys.argv[sys.argv.index('--')+3]); PX=float(sys.argv[sys.argv.index('--')+4])
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
FONT=bpy.data.fonts.load('/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf')
def mat(n,c,rough,metal=0,coat=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.25
    return m
steel=mat('steel',(.72,.72,.75),.24,1); dark=mat('dark',(.05,.05,.055),.38,1); white=mat('white',(.9,.89,.86),.45)
def lathe(prof,mats,pick,seg=220):
    v=[];f=[];mi=[]; n=len(prof)
    for s in range(seg):
        a=2*math.pi*s/seg
        for x,r in prof: v.append((x,r*math.cos(a),r*math.sin(a)))
    for s in range(seg):
        t=(s+1)%seg
        for i in range(n-1): f.append((s*n+i,s*n+i+1,t*n+i+1,t*n+i)); mi.append(pick((prof[i][1]+prof[i+1][1])/2,(prof[i][0]+prof[i+1][0])/2))
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); me.validate(); o=bpy.data.objects.new('l',me); sc.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    for p,k in zip(me.polygons,mi): p.material_index=k; p.use_smooth=True
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    try: bpy.ops.object.shade_auto_smooth(angle=math.radians(32))
    except Exception as e: print('smooth',e)
    o.select_set(False); return o
def fil(cx,cr,r,a0,a1,n=7): return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)),cr+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
def glyph(ch,size,x,r,ang,m,ext=.0011):
    c=bpy.data.curves.new('t','FONT'); c.body=ch; c.font=FONT; c.size=size; c.extrude=ext; c.bevel_depth=.0002; c.align_x='CENTER'; c.align_y='CENTER'
    o=bpy.data.objects.new('t',c); sc.collection.objects.link(o); c.materials.append(m)
    # flötur texta snýr í +x, „upp“ er út frá miðju
    up=Vector((0,math.sin(ang)*1.0,math.cos(ang))); nx=Vector((1,0,0)); rt=up.cross(nx)
    from mathutils import Matrix
    M=Matrix((rt,up,nx)).transposed().to_4x4(); M.translation=Vector((x,0,0))+up*r; o.matrix_world=M; bpy.context.view_layer.update(); return o
def ring(txt,size,x,r,mid,m,track=1.12):
    ws=[]
    for ch in txt:
        c=bpy.data.curves.new('w','FONT'); c.body=ch+ch if ch!=' ' else 'n'; c.font=FONT; c.size=size; o=bpy.data.objects.new('w',c); sc.collection.objects.link(o); bpy.context.view_layer.update(); ws.append(o.dimensions.x/(2 if ch!=' ' else 1.6)); bpy.data.objects.remove(o)
    tot=sum(ws)*track/r; a=mid-tot/2
    for ch,w in zip(txt,ws):
        d=w*track/r
        if ch!=' ': glyph(ch,size,x,r,a+d/2,m)
        a+=d
def plate(kg,R,t,col):
    rub=mat('rub',col,.5,0,.12); f=.007
    prof=[(0,.0258),(0,.052),(.003,.056),(.003,R*.70),(0,R*.74)]+fil(f,R-f,f,180,90)+fil(t-f,R-f,f,90,0)+[(t,R*.755),(t-.0015,R*.745),(t-.008,R*.72),(t-.009,R*.70),(t-.009,.064),(t-.007,.061),(t-.001,.0585),(t,.057),(t,.030),(t-.0015,.0275),(t-.0015,.0258),(0,.0258)]
    lathe(prof,[rub,steel],lambda r,x:1 if r<.0605 and x>t*.5 or r<.0262 else 0)
    if FRONT: return
    if R>.2:
        for k in range(2): ring('ÆFINGABÓKIN',.026,t+.0002,R*.872,k*math.pi,white,1.25)
        for k in range(2): ring(str(kg),.082,t-.0088,.112,math.pi/2+k*math.pi,white,.98)
        for k in range(2): ring('KG',.026,t-.0088,.112,k*math.pi,white,1.1)
    else: 
        for k in range(2): ring(str(kg).replace('.',','),.034,t-.0088 if R*.7>.075 else t,.074,k*math.pi,white,1.05)
def light(loc,to,sx,sy,e,c):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=e; l.color=c; o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light((.6,-1.0,1.7),(0,0,0),1.6,.7,46,(1,.96,.92)); light((1.9,-.2,.35),(0,0,0),.25,1.8,16,(.82,.78,1)); light((-.9,-1.6,.2),(0,0,0),.3,2.0,20,(1,.72,.74)); light((.8,1.0,1.1),(0,0,0),1.2,.3,30,(.5,.95,.92)); light((.9,-1.2,-1.1),(0,0,0),1.6,.5,5,(.55,.42,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; N=nt.nodes; bg=N['Background']; out_=N['World Output']
b2=N.new('ShaderNodeBackground'); b2.inputs[0].default_value=(.02,.016,.028,1); lp=N.new('ShaderNodeLightPath'); mx=N.new('ShaderNodeMixShader'); tc=N.new('ShaderNodeTexCoord'); sp=N.new('ShaderNodeSeparateXYZ'); cr=N.new('ShaderNodeValToRGB'); mp=N.new('ShaderNodeMath'); mp.operation='MULTIPLY_ADD'; mp.inputs[1].default_value=.5; mp.inputs[2].default_value=.5
nt.links.new(tc.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs[2],mp.inputs[0]); nt.links.new(mp.outputs[0],cr.inputs[0]); nt.links.new(cr.outputs[0],bg.inputs[0])
e=cr.color_ramp.elements; e[0].position=.0; e[0].color=(.10,.05,.13,1); e[1].position=1; e[1].color=(.55,.55,.6,1)
for p,c in ((.40,(.03,.02,.045,1)),(.52,(.05,.05,.07,1)),(.60,(.85,.84,.86,1)),(.70,(.22,.22,.26,1))): x=e.new(p); x.color=c
nt.links.new(lp.outputs['Is Glossy Ray'],mx.inputs[0]); nt.links.new(b2.outputs[0],mx.inputs[1]); nt.links.new(bg.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],out_.inputs[0])
az,el=math.radians(50),math.radians(11); d=Vector((math.cos(el)*math.cos(az),-math.cos(el)*math.sin(az),math.sin(el)))
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); sc.collection.objects.link(cam); sc.camera=cam; cd.type='ORTHO'; cam.location=d*6; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); bpy.context.view_layer.update()
R3=cam.matrix_world.to_3x3(); rt=R3@Vector((1,0,0)); up=R3@Vector((0,1,0)); print('ASX',rt.x,up.x)
sc.render.engine='CYCLES'; sc.cycles.samples=S; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
FRONT=len(sys.argv)>sys.argv.index('--')+5
if FRONT: cam.location=(6,0,0); cam.rotation_euler=(math.pi/2,0,math.pi/2)
base=set(sc.objects)
P={'25':(25,.225,.062,(.34,.008,.02)),'20':(20,.225,.053,(.008,.035,.27)),'15':(15,.225,.043,(.56,.27,.008)),'10':(10,.225,.035,(.006,.14,.06)),'5':(5,.115,.027,(.72,.72,.7)),'2':(2.5,.095,.02,(.42,.012,.02))}
for k in which:
    for o in list(sc.objects):
        if o not in base: bpy.data.objects.remove(o)
    if k=='bar':
        lathe([(-2.4,0),(-2.4,.014),(-.034,.014)],[steel],lambda r,x:0); lathe([(-.034,.014),(-.034,.034)]+[(-.030,.037),(-.004,.037),(0,.034),(0,.0248)],[steel],lambda r,x:0)
        lathe([(0,.0248),(.404,.0248),(.410,.0236),(.412,.021),(.412,.013),(.409,.012),(.409,0)],[steel],lambda r,x:0); W,H=2.5,.56
    elif k=='las':
        lathe([(0,.0255),(0,.043),(.004,.047),(.030,.047),(.034,.043),(.034,.030),(.046,.030),(.046,.0255)],[dark,steel],lambda r,x:1 if x>.031 else 0); W=H=.2
    else: plate(*P[k]); W=H=P[k][1]*2.18
    r=sc.render; r.resolution_x=int(W*PX); r.resolution_y=int(H*PX); cd.ortho_scale=max(W,H); r.filepath=f'{out}/{k}{'f' if FRONT else ''}.png'; bpy.ops.render.render(write_still=True); print('BUID',k)
