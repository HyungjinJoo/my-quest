# 말랑한 장난감 모형을 만드는 도구. 좌표는 앱의 SVG 그림과 같은 자리(300 x 334 칸)를 쓴다
import bpy, math
from mathutils import Vector, Matrix
S=.01
X=lambda x:(x-150)*S
Z=lambda y:(320-y)*S
def lin(h,a=1):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c)+(a,)
MATS={}
def mat(c,rough=.42,sss=.12,coat=.25,emit=0,sheen=0):
    k=(c,rough,sss,coat,emit,sheen)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(c); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; i=b.inputs
    i['Base Color'].default_value=lin(c); i['Roughness'].default_value=rough
    i['Subsurface Weight'].default_value=sss; i['Subsurface Radius'].default_value=(.3,.15,.1); i['Subsurface Scale'].default_value=.35
    i['Coat Weight'].default_value=coat; i['Coat Roughness'].default_value=.22; i['Sheen Weight'].default_value=sheen
    if emit: i['Emission Color'].default_value=lin(c); i['Emission Strength'].default_value=emit
    MATS[k]=m; return m
INK=lambda:mat('#2a1a40',.12,0,1)
FLAT=lambda c:mat(c,.55,.05,.05)
root=None
def reset(samples=32,w=640,h=812):
    global root
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.max_bounces=6; s.render.film_transparent=True; s.render.resolution_x=w; s.render.resolution_y=h; s.render.threads_mode='AUTO'
    s.view_settings.view_transform='Khronos PBR Neutral'; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    return s
def group(yaw=0,loc=(0,0,0),scale=1):
    global root
    root=bpy.data.objects.new('root',None); bpy.context.collection.objects.link(root)
    root.rotation_euler=(0,0,math.radians(yaw)); root.location=loc; root.scale=(scale,)*3; return root
def add(me,m):
    o=bpy.data.objects.new(me.name,me); bpy.context.collection.objects.link(o)
    if m: o.data.materials.append(m)
    o.parent=root; return o
def mesh(v,f,m,sub=0):
    me=bpy.data.meshes.new('m'); me.from_pydata(v,[],f); me.update()
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=add(me,m)
    if sub: o.modifiers.new('s','SUBSURF').render_levels=sub
    return o
def blob(c,r,m,n=2,rot=None,seg=48,taper=None):
    """타원체. n 이 2보다 크면 조금 네모난 통통한 모양"""
    v=[];f=[];R=seg//2
    for j in range(R+1):
        t=math.pi*j/R
        for i in range(seg):
            p=2*math.pi*i/seg; d=[math.sin(t)*math.cos(p),math.sin(t)*math.sin(p),math.cos(t)]
            k=sum(abs(q)**n for q in d)**(-1/n); q=Vector([d[a]*k*r[a] for a in range(3)])
            if taper: w=taper(q.z/r[2]); q.x*=w; q.y*=w
            if rot: q=rot@q
            v.append(q+Vector(c))
    for j in range(R):
        for i in range(seg): a=j*seg+i;b=j*seg+(i+1)%seg; f.append((a,a+seg,b+seg,b))
    return mesh(v,f,m)
def el(x,y,rx,ry,d,rz,m,rotdeg=0,n=2):
    """SVG 자리 x,y 에 타원체. d = 앞뒤 자리(작을수록 앞), rz = 두께"""
    return blob((X(x),d,Z(y)),(rx*S,rz,ry*S),m,n,Matrix.Rotation(math.radians(rotdeg),3,'Y') if rotdeg else None,32)
def tube(pts,r,m,res=12):
    """pts 를 부드럽게 잇는 관. r 은 숫자나 점마다의 굵기"""
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=8; cu.use_fill_caps=True
    sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1); rs=r if isinstance(r,(list,tuple)) else [r]*len(pts)
    for b,p,q in zip(sp.bezier_points,pts,rs): b.co=p; b.radius=q; b.handle_left_type=b.handle_right_type='AUTO'
    sp.resolution_u=res; o=add(cu,m)
    for p,q in ((pts[0],rs[0]),(pts[-1],rs[-1])): blob(p,(q,)*3,m,seg=16)
    return o
def plate(pts,thick,round_,m,at,rot=0,scale=1,tilt=0):
    """납작한 모양(별, 하트)을 통통하게. pts 는 SVG 방향의 점"""
    cu=bpy.data.curves.new('p','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=thick; cu.bevel_depth=round_; cu.bevel_resolution=6
    sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p,(x,y) in zip(sp.points,pts): p.co=(x*S,-y*S,0,1)
    sp.use_cyclic_u=True; o=add(cu,m); o.rotation_euler=(math.radians(90+tilt),0,0); o.rotation_euler.rotate_axis('Z',math.radians(-rot)); o.location=at; o.scale=(scale,)*3; return o
STARP=[(0,-20),(6,-7),(20,-5),(10,5),(13,19),(0,12),(-13,19),(-10,5),(-20,-5),(-6,-7)]
def star(at,scale,c='#ffc928',rot=0,tilt=0): return plate(STARP,.025,.055,mat(c,.25,.1,.6),at,rot,scale,tilt)
class Skin:
    """머리나 몸처럼 둥근 겉면. 그 위에 눈, 무늬를 붙일 자리를 알려 준다"""
    def __init__(s,cx,cy,rx,ry,d,rz,m,n=2.3,taper=None):
        s.c=Vector((X(cx),d,Z(cy))); s.r=(rx*S,rz,ry*S); s.n=n; s.taper=taper; s.o=blob(s.c,s.r,m,n,None,80,taper)
    def y(s,x,z):
        k=s.taper((z-s.c.z)/s.r[2]) if s.taper else 1
        a=abs((x-s.c.x)/(s.r[0]*k))**s.n+abs((z-s.c.z)/s.r[2])**s.n
        return s.c.y-s.r[1]*k*max(0,1-a)**(1/s.n)
    def at(s,x,y,lift=0):
        p=Vector((X(x),0,Z(y))); p.y=s.y(p.x,p.z); return p+s.normal(p)*lift
    def normal(s,p):
        e=.01; f=lambda x,z:s.y(x,z)
        g=Vector(((f(p.x+e,p.z)-f(p.x-e,p.z))/(2*e),-1,(f(p.x,p.z+e)-f(p.x,p.z-e))/(2*e))); return g.normalized()
    def patch(s,x,y,rx,ry,t,m,lift=0,rot=0,n=2,bend=.85):
        """겉면에 붙는 납작한 타원"""
        p=s.at(x,y,lift); q=Vector((0,-1,0)).lerp(s.normal(s.at(x,y)),bend).normalized()
        M=Vector((0,-1,0)).rotation_difference(q).to_matrix()@Matrix.Rotation(math.radians(rot),3,'Y')
        return blob(p,(rx*S,t,ry*S),m,n,M,32)
    def line(s,pts,r,m,lift=0):
        """겉면을 따라 그리는 선. 점 사이를 잘게 나눠 겉면에 붙인다"""
        out=[]
        for (a,b),(c,d) in zip(pts,pts[1:]):
            for k in range(4): out.append(s.at(a+(c-a)*k/4,b+(d-b)*k/4,lift))
        out.append(s.at(*pts[-1],lift)); return tube(out,r,m,4)
def q(p0,p1,p2,n=8): return [tuple((1-t)**2*a+2*t*(1-t)*b+t*t*c for a,b,c in zip(p0,p1,p2)) for t in [i/n for i in range(n+1)]]
def both(f): f(lambda x:x,1); f(lambda x:300-x,-1)
def light(name,loc,target,size,power,color='#ffffff'):
    l=bpy.data.lights.new(name,'AREA'); l.size=size; l.energy=power; l.color=lin(color)[:3]
    o=bpy.data.objects.new(name,l); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def studio(catcher=True):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=lin('#cfe4ff'); w.node_tree.nodes['Background'].inputs[1].default_value=.8
    light('key',(-4,-5.5,7),(0,0,1.6),3,640,'#fff3dd'); light('fill',(5,-5,2.5),(0,0,1.5),5,150,'#d5e6ff'); light('rim',(3.6,4.5,5),(0,0,2),2.5,420,'#ffffff')
    if catcher:
        bpy.ops.mesh.primitive_plane_add(size=30); p=bpy.context.object; p.is_shadow_catcher=True
def camera(view,tilt=7,dist=16):
    """view = SVG viewBox (x, y, w, h)"""
    x,y,w,h=view; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); s=bpy.context.scene; s.camera=o
    t=Vector((X(x+w/2),0,Z(y+h/2))); a=math.radians(tilt); o.location=t+Vector((0,-dist*math.cos(a),dist*math.sin(a))); o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler()
    c.sensor_fit='HORIZONTAL'; c.sensor_width=36; c.lens=36*dist/(w*S); return o
def render(path):
    bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
def decal(k,x,y,rx,ry,m,t=.03,rot=0,n=2,lift=0):
    """겉면을 그대로 따라가는 얇은 무늬"""
    R,A=14,56; v=[k.at(x,y,t+lift)]; f=[]; c,s_=math.cos(math.radians(rot)),math.sin(math.radians(rot))
    for j in range(1,R+1):
        r=j/R
        for i in range(A):
            a=2*math.pi*i/A; u,w=math.cos(a),math.sin(a); g=(abs(u)**n+abs(w)**n)**(-1/n); u,w=u*g*rx*r,w*g*ry*r
            v.append(k.at(x+u*c-w*s_,y+u*s_+w*c,lift+t*math.sqrt(max(0,1-r**4))-(.02 if j==R else 0)))
    for i in range(A): f.append((0,1+(i+1)%A,1+i))
    for j in range(R-1):
        for i in range(A): a=1+j*A+i;b=1+j*A+(i+1)%A; f.append((a,b,b+A,a+A))
    o=mesh(v,f,m); return o
def cone(x,y,rx,ry,d,rz,m,rot=0,tip=.12,n=2.2):
    """끝이 뾰족하고 둥근 귀 모양. x,y 는 가운데"""
    return blob((X(x),d,Z(y)),(rx*S,rz,ry*S),m,n,Matrix.Rotation(math.radians(rot),3,'Y'),40,lambda t:tip+(1-tip)*(1-max(-1,min(1,t)))/2*1.25 if t>-.6 else tip+(1-tip))
def torus(c,rx,ry,r,m,n=48):
    """눕힌 고리"""
    return tube([(c[0]+rx*math.sin(a),c[1]-ry*math.cos(a),c[2]) for a in [2*math.pi*i/n for i in range(n+1)]],r,m,3)
