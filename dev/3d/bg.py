# 배경. v/bin/python bg.py <폭> <샘플> town sky in1 in2 in3 in4 → out/bg-이름.png. 칸 크기는 앱과 같은 1200 x 820
import sys,os,random,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gear import *
import lib
def sky(a,b,h,light_=1.0):
    """화면 위 색 a 에서 지평선 h(0~1, 아래에서) 색 b 로"""
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; n=t.nodes; bgc=n['Background']
    tc=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); r=n.new('ShaderNodeValToRGB'); mx=n.new('ShaderNodeMixShader'); lp=n.new('ShaderNodeLightPath'); amb=n.new('ShaderNodeBackground')
    t.links.new(tc.outputs['Window'],sp.inputs[0]); t.links.new(sp.outputs[1],r.inputs[0]); t.links.new(r.outputs[0],bgc.inputs[0])
    r.color_ramp.elements[0].position=h; r.color_ramp.elements[0].color=lin(b); r.color_ramp.elements[1].position=1; r.color_ramp.elements[1].color=lin(a)
    amb.inputs[0].default_value=lin('#dbe9ff'); amb.inputs[1].default_value=.85*light_
    t.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); t.links.new(amb.outputs[0],mx.inputs[1]); t.links.new(bgc.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],n['World Output'].inputs[0])
def sun(power=3.2,color='#fff0d2',ang=12):
    l=bpy.data.lights.new('sun','SUN'); l.energy=power; l.angle=math.radians(ang); l.color=lin(color)[:3]; o=bpy.data.objects.new('sun',l); bpy.context.collection.objects.link(o); o.rotation_euler=Vector((.62,.55,-.85)).to_track_quat('-Z','Y').to_euler()
CAM=None;F=35/36
class Cam:
    def __init__(s,z,hor):
        s.p=Vector((0,-12,z)); pitch=math.atan((hor-410)/1200/F); s.a=pitch # 지평선이 가운데보다 아래면 위를 본다
        c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); bpy.context.scene.camera=o; c.lens=35; c.sensor_width=36; o.location=s.p; o.rotation_euler=(math.pi/2+pitch,0,0)
    def ray(s,x,y):
        u,v=(x-600)/1200/F,(410-y)/1200/F; c,k=math.cos(s.a),math.sin(s.a); return Vector((u,c-v*k,k+v*c)).normalized()
    def hit(s,x,y,g):
        d=s.ray(x,y); t=4.
        while t<90:
            p=s.p+d*t
            if p.z<=g(p.x,p.y): return p,t
            t+=.02+t*.004
        return None,t
def ground(g,c1,c2,rough=.9):
    """가까운 곳은 c1, 먼 곳은 c2 색인 땅"""
    v=[];f=[];NX,NY=150,170
    for j in range(NY+1):
        y=-9+70*(j/NY)**1.7
        for i in range(NX+1): x=(i/NX*2-1)*(12+.95*(y+12)); v.append((x,y,g(x,y)))
    for j in range(NY):
        for i in range(NX): a=j*(NX+1)+i; f.append((a,a+1,a+NX+2,a+NX+1))
    m=bpy.data.materials.new('땅'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Sheen Weight'].default_value=.3
    tc=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); mr=n.new('ShaderNodeMapRange'); r=n.new('ShaderNodeValToRGB'); no=n.new('ShaderNodeTexNoise'); mth=n.new('ShaderNodeMath'); mth.operation='MULTIPLY_ADD'
    l.new(tc.outputs['Object'],sp.inputs[0]); mr.inputs[1].default_value=-3; mr.inputs[2].default_value=22; l.new(sp.outputs[1],mr.inputs[0]); no.inputs['Scale'].default_value=.55; l.new(tc.outputs['Object'],no.inputs['Vector'])
    l.new(no.outputs[0],mth.inputs[0]); mth.inputs[1].default_value=.35; l.new(mr.outputs[0],mth.inputs[2]); l.new(mth.outputs[0],r.inputs[0]); r.color_ramp.elements[0].position=.15; r.color_ramp.elements[1].position=1.1; r.color_ramp.elements[0].color=lin(c1); r.color_ramp.elements[1].color=lin(c2); l.new(r.outputs[0],b.inputs['Base Color'])
    return mesh(v,f,m)
def puff(x,y,px,cam,d=30,c='#ffffff',seed=0,):
    """몽실몽실 구름. px = 화면에서의 폭"""
    random.seed(seed); p=cam.p+cam.ray(x,y)*d; s=px/1200/F*d/3.2; m=mat(c,.9,.1,0,.22,.3)
    for a,z,r in((-1.1,-.1,.52),(-.55,.18,.72),(.1,.42,.9),(.72,.16,.68),(1.2,-.1,.5),(-.2,-.1,.75),(.45,-.15,.7),(0,.1,.8)): o=blob(p+Vector((a*s,random.uniform(-.25,.1)*s,z*s)),(r*s,r*s*.8,r*s*.82),m,seg=32); o.visible_shadow=False; o.visible_diffuse=False
def at(cam,g,x,y): 
    p=None
    while not p: p,t=cam.hit(x,y,g); y+=4 # 지평선 너머면 보이는 땅까지 내린다
    return p,t/F/1200 # 자리와, 화면 1칸에 해당하는 길이
def tree(p,k,c,h=170,seed=0):
    random.seed(seed); s=k*h; tube([p+Vector((0,0,-.05*s)),p+Vector((.02*s,0,.25*s)),p+Vector((0,0,.5*s))],[.075*s,.055*s,.05*s],mat('#b0764f',.7)); m=mat(c,.75,.15,0,0,.4); q=p+Vector((0,0,.68*s)); blob(q,(.3*s,.28*s,.3*s),m)
    for a,z,r in((-.2,-.08,.2),(.21,-.06,.19),(-.1,.17,.2),(.13,.15,.18),(0,-.12,.22)): blob(q+Vector((a*s,-.10*s,z*s)),(r*s,)*3,m,seg=32)
def bush(p,k,c,w=80):
    s=k*w; m=mat(c,.8,.12,0,0,.4); [blob(p+Vector((a*s,b*s,z*s)),(r*s,r*s*.9,r*s*.9),m,seg=32) for a,b,z,r in((-.32,0,.13,.24),(0,-.05,.22,.32),(.33,0,.12,.23))]
def grass(cam,g,n,c,seed=1,ymin=560,size=19,skip=lambda x,y:False):
    random.seed(seed); base=blob((0,0,0),(.13,.05,.5),mat(c,.8,.1,0,0,.3),2,None,10,lambda t:max(.05,(1-t)/2)); base.location=(0,-60,0)
    for _ in range(n):
        x=random.uniform(-30,1230); y=ymin+(840-ymin)*random.random()**.8
        if skip(x,y): continue
        p,k=at(cam,g,x,y)
        if not p: continue
        for a in(-.45,0,.45): o=bpy.data.objects.new('풀',base.data); bpy.context.collection.objects.link(o); s=k*size*(1.25 if a==0 else .9)*random.uniform(.8,1.2); o.scale=(s,)*3; o.location=p+Vector((a*s*.5,0,s*.35)); o.rotation_euler=(0,a,0)
def ffl(p,k,c,s=36,mid='#ffffff'):
    z=k*s; st=p+Vector((0,0,z*.9)); tube([p,st],z*.05,mat('#35a862',.7)); flower(st,z*4.2,c,mid); [blob(p+Vector((a*z*.3,0,z*.22)),(z*.28,z*.07,z*.12),mat('#3cb96d',.7),2,Matrix.Rotation(-a*.5,3,'Y'),16) for a in(-1,1)]
def home(p,k,c,h=200,yaw=0):
    s=k*h; R=Matrix.Rotation(math.radians(yaw),3,'Z'); P=lambda x,y,z:p+R@Vector((x*s,y*s,z*s)); w=mat('#fff0d8',.7); blob(P(0,0,.25),(.25*s,.23*s,.34*s),w,3); r=mat(c,.4,.12,.3)
    blob(P(0,0,.55),(.5*s,.46*s,.42*s),r,2.2,None,64,lambda t:1 if t>-.2 else max(.3,1+(t+.2)*1.1))
    for x,z,q in((-.24,.72,.075),(.08,.82,.085),(.3,.62,.06),(-.03,.60,.05)):
        u=max(0,1-abs(x/.5)**2.2-abs((z-.55)/.42)**2.2)**(1/2.2); blob(P(x,-.46*u,z),(q*s,.028*s,q*s*.8),mat('#ffffff',.5),2,R@Vector((0,-1,0)).rotation_difference(Vector((x,-u*.55,(z-.55)*1.2)).normalized()).to_matrix(),24)
    blob(P(0,-.225,.12),(.085*s,.03*s,.15*s),mat('#a56a4a',.6),3); blob(P(.045,-.26,.12),(.012*s,)*3,mat('#ffc928',.2),seg=12); [blob(P(x,-.215,.24),(.045*s,.02*s,.05*s),mat('#ffdf70',.3,0,.3,.9),4) for x in(-.155,.155)]
    blob(P(0,-.32,.0),(.13*s,.09*s,.03*s),mat('#e8d2ac',.8),2.5)
def mound(x,y,px,ht,cam,d,c):
    """먼 산. 화면 x 에 폭 px, 꼭대기 y"""
    q=cam.p+cam.ray(x,y)*d; w=px/1200/F*d/2; h=ht/1200/F*d; blob(q-Vector((0,0,h)),(w,w*.7,h),mat(c,.85,.1,0,0,.4),2.1,None,64)
def rainbow(cam,d=44):
    q=cam.p+cam.ray(600,770)*d; u=d/1200/F
    for i,c in enumerate(['#ff6f92','#ffb13d','#ffe552','#6fdc90','#6bb6ff']): r=(560-i*31)*u; tube([q+Vector((r*math.sin(a),0,r*math.cos(a))) for a in [-1.75+3.5*j/40 for j in range(41)]],15.5*u,mat(c,.55,.2,.1,.12),4)
def town(kind):
    cam=Cam(2.6,545 if kind=='town' else 590); g=lambda x,y:.35*math.sin(x*.28+1)*math.cos(y*.22)+.25*math.sin(y*.33+.8)+1.3*max(0,min(1,(y+4)/28))**1.3-max(0,y-24)**2*.02
    sky('#3fa9ff','#d6f3ff',.36); sun(); ground(g,'#4fc46a','#a4e06a')
    if kind=='sky': rainbow(cam)
    for a in((150,500,560,170,46,'#ffa9c6'),(1030,470,640,200,48,'#ffb7cf'),(560,530,620,120,52,'#8fdcb0'),(330,545,420,90,44,'#9be38a'),(840,545,460,90,44,'#8fdf86')): mound(a[0],a[1]+(0 if kind=='town' else 35),a[2],a[3],cam,a[4],a[5])
    puff(110,225,200,cam,30,seed=1); puff(1060,215,230,cam,30,seed=2); puff(380,330,120,cam,34,seed=3); puff(770,300,105,cam,36,seed=5)
    if kind=='town':
        # 마을로 난 길
        pts=[]
        for x,y in((560,850),(600,800),(640,750),(600,700),(540,668),(560,640),(620,622)): p,k=at(cam,g,x,y); pts.append((p,k))
        for (p,k),(q_,l) in zip(pts,pts[1:]):
            for j in range(24): c=p.lerp(q_,j/24); e=k+(l-k)*j/24; c.z=g(c.x,c.y); blob(c+Vector((0,0,-.01)),(52*e,60*e,7*e),mat('#ffe6b0',.85,.05,0,0,.2),2.1,None,32)
        for x,y,h,c,w in((462,640,150,'#ff6338',14),(650,622,120,'#3f9bff',-6),(1000,655,185,'#ffb01f',-16),(330,612,92,'#9458fa',10)): p,k=at(cam,g,x,y); home(p,k,c,h,w)
        for x,y,h,c in((60,655,170,'#46bf6c'),(170,622,120,'#ff94b8'),(250,606,95,'#58cf8a'),(820,618,110,'#ff94b8'),(745,610,85,'#46bf6c'),(1150,640,165,'#46bf6c'),(880,606,80,'#ffc14d')): p,k=at(cam,g,x,y); tree(p,k,c,h,int(x))
    else:
        for x,y,h,c in((70,690,210,'#46bf6c'),(180,655,140,'#ff94b8'),(1130,690,215,'#46bf6c'),(1010,655,140,'#ffc14d'),(330,638,90,'#58cf8a'),(860,638,95,'#ff94b8')): p,k=at(cam,g,x,y); tree(p,k,c,h,int(x))
    for x,y,c in((75,775,'#ff7fa8'),(135,805,'#ffc928'),(450,790,'#ffc928'),(1050,780,'#ff7fa8'),(1120,810,'#8fb8ff'),(735,700,'#ff7fa8'),(900,720,'#ffffff'),(260,690,'#ffffff'),(980,735,'#ffc928')): p,k=at(cam,g,x,y); ffl(p,k,c,40 if y>760 else 26,'#ffe066' if c=='#ffffff' else '#ffffff')
    for x,y,w in((20,790,110),(1185,790,120),(400,665,50),(1090,690,60)): p,k=at(cam,g,x,y); bush(p,k,'#3db566',w)
    grass(cam,g,260,'#3fb85f',skip=lambda x,y:kind=='town' and 500<x<700)
FARX=((70,392,150),(190,362,110),(330,350,105),(470,338,80),(620,335,78),(770,350,110),(900,345,90),(1010,362,115),(1130,385,150))
NEARX=((45,812,150),(600,836,110),(1160,815,150))
def inside(w):
    cam=Cam(6.2,300 if w!=4 else 320); g=lambda x,y:.22*math.sin(x*.33+1)*math.cos(y*.27)+.15*math.sin(y*.4)+4.7*max(0,(min(y,17)+7)/24)**1.25-max(0,y-17)**2*.04
    if w==1:
        sky('#3fa9ff','#d6f3ff',.64); sun(); ground(g,'#52c56c','#a8e36c'); [mound(*a[:4],cam,a[4],a[5]) for a in((150,205,520,190,42,'#ffa9c6'),(1020,185,620,210,44,'#ffb7cf'),(590,255,640,120,46,'#8fdcb0'))]
        for i,(x,y,h) in enumerate(FARX): p,k=at(cam,g,x,y); tree(p,k,['#ff94b8','#46bf6c','#ffbf47','#58cf8a'][i%4],h,i)
        for x,y,h in NEARX: p,k=at(cam,g,x,y); bush(p,k,'#3db566',h)
        for x,y,c in((120,800,'#ff7fa8'),(480,800,'#ffc928'),(720,812,'#ffffff'),(1060,806,'#ff7fa8'),(250,420,'#ffffff'),(700,420,'#ffc928')): p,k=at(cam,g,x,y); ffl(p,k,c,36 if y>700 else 22,'#ffe066' if c=='#ffffff' else '#ffffff')
        grass(cam,g,300,'#45bd63',3,420)
    if w==2:
        sky('#38a6ff','#dcf7ff',.64); sun(); sea=mat('#25b5dc',.12,0,.5); G=lambda x,y:.16*math.sin(x*.33+1)*math.cos(y*.27)+4.1*max(0,(min(y,9)+7)/16)**1.2-max(0,y-9)*.5; ground(G,'#f5c873','#ffe6a6')
        v=[];f=[]
        for j in range(60):
            for i in range(90): x=(i/89*2-1)*45;y=9+j*.9; v.append((x,y,3.72+.07*math.sin(y*2.4+math.sin(x*.5))+.04*math.sin(x*1.4)))
        for j in range(59):
            for i in range(89): a=j*90+i; f.append((a,a+1,a+91,a+90))
        mesh(v,f,sea); mound(170,315,330,60,cam,46,'#5fcf94'); mound(1010,300,420,70,cam,46,'#6fd6a0')
        for i,(x,y,h) in enumerate(((60,430,190),(215,405,130),(1000,408,140),(1140,440,200))):
            p,k=at(cam,G,x,y); s=k*h; t=p+Vector(((-1)**i*.14*s,0,.72*s)); tube([p,p+Vector(((-1)**i*.02*s,0,.38*s)),t],[.055*s,.042*s,.036*s],mat('#c08a55',.7)); L=mat('#34b86f',.6,.1,0,0,.2)
            for a in range(7):
                b=a*2*math.pi/7+.3; d=Vector((math.cos(b),math.sin(b)*.9,0)); tube([t,t+d*.17*s+Vector((0,0,.07*s)),t+d*.34*s+Vector((0,0,-.03*s)),t+d*.42*s+Vector((0,0,-.15*s))],[.03*s,.05*s,.042*s,.008*s],L)
            [blob(t+Vector((a*.05*s,-.05*s,-.05*s)),(.045*s,)*3,mat('#8a5433',.6),seg=16) for a in(-1,1)]
        for x,y,c in((600,425,'#ff7fa8'),(760,430,'#3f9bff')):
            p,k=at(cam,G,x,y); s=k*80; tube([p,p+Vector((0,0,1.0*s))],.03*s,mat('#ffffff')); N=10
            for a in range(N): b0,b1=a*2*math.pi/N,(a+1)*2*math.pi/N; top=p+Vector((0,0,1.15*s)); r=.62*s; e=lambda b,q:p+Vector((r*q*math.sin(b),-r*q*math.cos(b),s*(1.15-.42*q*q))); vs=[top]+[e(b0+(b1-b0)*u/3,q) for q in(.33,.66,1) for u in range(4)]; fs=[(0,1+u,2+u) for u in range(3)]+[(1+4*q+u,5+4*q+u,6+4*q+u,2+4*q+u) for q in range(2) for u in range(3)]; mesh(vs,fs,mat(c if a%2 else '#ffffff',.5)).modifiers.new('t','SOLIDIFY').thickness=.03*s
        for x,y,c,z in((90,800,'#ff8f6b',1.9),(560,806,'#ffb347',1.6),(1080,800,'#ff7fa8',1.9),(420,440,'#ffb347',1)): p,k=at(cam,G,x,y); o=star(p+Vector((0,0,.04)),k*150*z*.35,c,20); o.rotation_euler=(0,0,.5)
        for x,y in((180,812),(650,824),(1150,770),(880,440)): p,k=at(cam,G,x,y); s=k*34; [blob(p+Vector((a*s*.28,0,.18*s)),(.16*s,.2*s,.5*s),mat('#ffd9e4',.35,.15,.4),2,Matrix.Rotation(a*.42,3,'Y'),16) for a in(-2,-1,0,1,2)]
    if w==3:
        sky('#2b1f6e','#8b6be0',.6,.9); sun(2.6,'#d9ccff'); ground(g,'#6652c4','#9a82ee'); random.seed(4)
        [mound(*a[:4],cam,a[4],a[5]) for a in((80,120,420,300,40,'#5c48b4'),(360,215,360,200,42,'#6d58c6'),(620,250,420,160,46,'#7f69d6'),(880,205,380,210,42,'#6d58c6'),(1140,110,440,310,40,'#5c48b4'))]
        R=mat('#4a399c',.8,.05,0)
        for x,l,r in((40,210,50),(150,130,34),(250,75,22),(930,70,22),(1040,140,36),(1150,230,52),(390,40,16),(800,44,16)): q=cam.p+cam.ray(x,-20)*24; u=24/1200/F; tube([q+Vector((0,0,.6)),q-Vector((0,0,l*.5*u)),q-Vector((0,0,l*u))],[r*u,r*.62*u,r*.1*u],R)
        def gem(p,s,c):
            for a,h,r in((0,1,.2),(-.5,.66,.15),(.48,.72,.16),(-.22,.5,.13),(.25,.45,.13)):
                M=Matrix.Rotation(a*.8,3,'Y'); b=p+Vector((a*.5*s,-abs(a)*.1*s,0)); ring=lambda z,q:[b+M@Vector((r*q*s*math.sin(t),r*q*s*math.cos(t),z*h*s)) for t in [j*math.pi/3 for j in range(6)]]
                v=ring(-.1,.8)+ring(.72,1)+[b+M@Vector((0,0,h*s))]; o=mesh(v,[(j,j+6,(j+1)%6+6,(j+1)%6) for j in range(6)]+[(6+j,12,6+(j+1)%6) for j in range(6)],mat(c,.08,.25,1,.55)); o.data.polygons.foreach_set('use_smooth',[False]*12)
        C=['#ff6fb9','#4fdbe6','#ffc93d']
        for i,(x,y,h) in enumerate(FARX): p,k=at(cam,g,x,y); gem(p,k*h*.8,C[i%3])
        for i,(x,y,h) in enumerate(((60,800,150),(610,826,80),(1150,800,150))): p,k=at(cam,g,x,y); gem(p,k*h,C[(i+1)%3])
        for i in range(34): x=random.uniform(0,1200); y=random.choice([random.uniform(385,440),random.uniform(760,815)]); p,k=at(cam,g,x,y); s=k*random.uniform(9,20); blob(p,(s,s*.8,s*.6),mat('#8b76e0',.8),2.6,None,16)
    if w==4:
        sky('#6a9cff','#ffdcef',.62); sun(2.6); ground(lambda x,y:g(x,y)-.25,'#dfe8ff','#ffffff'); random.seed(7); W=mat('#ffffff',.9,.3,0,.05,.4); P2=mat('#ffe3f0',.9,.3,0,.05,.4)
        for i in range(70): x=random.uniform(-40,1240); y=325+34*random.random() if i<46 else random.uniform(815,850); p,k=at(cam,g,x,y); s=k*random.uniform(28,52)*(1.25 if i>=46 else 1); p and blob(p,(s*1.25,s,s*.75),P2 if i%5==0 else W,2,None,28)
        q=cam.p+cam.ray(600,352)*34; u=34/1200/F; L=mat('#cdbdff',.6,.15,.1); K=mat('#ff86b0',.4,.1,.3); Y=mat('#ffe98f',.3,0,.3,1.2)
        def tower(x,y,r,h): b=q+Vector((x*u,y*u,0)); blob(b+Vector((0,0,h*.5*u)),(r*u,r*u,h*.56*u),L,8); torus(b+Vector((0,0,h*u)),r*1.08*u,r*1.08*u,r*.14*u,mat('#e6dcff',.6)); blob(b+Vector((0,0,(h+r*1.15)*u)),(r*1.3*u,r*1.3*u,r*1.3*u),K,2,None,40,lambda t:max(.03,(1-t)/2)); blob(b+Vector((0,-r*.95*u,h*.7*u)),(r*.28*u,r*.12*u,r*.4*u),Y,2.4); blob(b+Vector((0,0,(h+r*2.5)*u)),(r*.16*u,)*3,mat('#ffc928',.2,0,.6),seg=16)
        tower(0,10,44,150); tower(-92,0,30,105); tower(92,0,30,105); tower(-48,-22,20,82); tower(48,-22,20,82); blob(q+Vector((0,-8*u,34*u)),(96*u,26*u,42*u),L,7); blob(q+Vector((0,-36*u,20*u)),(19*u,6*u,30*u),mat('#7d63d6',.5),3)
        for i,(x,y,h) in enumerate(((70,395,120),(215,365,85),(345,352,66),(850,352,66),(985,368,88),(1130,395,122))): p,k=at(cam,g,x,y); s=k*h; tube([p,p+Vector((0,0,.55*s))],.03*s,mat('#ffffff',.5)); star(p+Vector((0,-.02*s,.72*s)),s*1.0/.25*.27,['#ffc928','#ff86b0','#6fb8ff'][i%3],10); bush(p,k,'#ffffff',h*.55)
    if w in(1,2,4): puff(95,150,190,cam,38,seed=1); puff(1060,110,220,cam,38,seed=2); puff(330,60,120,cam,40,seed=3); puff(820,70,110,cam,40,seed=4)
def do(name,w,s):
    t=time.time(); reset(s,w,round(w*820/1200)); c=bpy.context.scene; c.render.film_transparent=False; c.view_settings.exposure=.1; c.render.image_settings.color_mode='RGB'; group(0); inside(int(name[2])) if name[:2]=='in' else town(name); render(os.path.abspath(f'out/bg-{name}.png')); print('완료',name,round(time.time()-t,1),flush=True)
if __name__=='__main__': [do(n,int(sys.argv[1]),int(sys.argv[2])) for n in sys.argv[3:]]
