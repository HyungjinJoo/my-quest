import sys,os,time,math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
PINK='#ff8fb0';CREAM='#fff1da'
def eyes(k,iris,y=142,xs=(97,203),rx=20,ry=25):
    for x in xs:
        k.patch(x,y,rx,ry,.10,INK(),-.02)
        k.patch(x,y+7,rx*.72,ry*.6,.085,mat(iris,.2,0,1,.25),.02)
        k.patch(x,y+3,rx*.42,ry*.44,.07,INK(),.045)
        k.patch(x-6,y-10,7.5,8.5,.05,mat('#ffffff',.2,0,0,1.2),.075); k.patch(x+8,y+11,3.6,3.6,.04,mat('#ffffff',.2,0,0,1),.075)
def smile(k,y,w=14,r=.022,lift=.005):
    for a in (-1,1): k.line(q((150,y),(150+a*w/2,y+11),(150+a*w,y),4),r,INK(),lift)
def wear_cape(c='#f5324f'):
    """몸 뒤로 퍼지는 망토. 주름이 지게 물결을 준다"""
    v=[];f=[];U,V=72,24
    for j in range(V+1):
        t=j/V
        for i in range(U+1):
            s=i/U*2-1; w=.42+.72*t**.8; a=s*1.25
            fold=math.sin(s*13)*.055*t
            x=w*math.sin(a)/math.sin(1.25); y=.12+(.34+.26*t)*math.cos(a)+fold; z=Z(206)-1.1*t+.03*math.cos(s*13)*t
            v.append((x,y,z))
    for j in range(V):
        for i in range(U): a=j*(U+1)+i; f.append((a,a+1,a+U+2,a+U+1))
    o=mesh(v,f,mat(c,.6,.05,0,0,.4)); m=o.modifiers.new('t','SOLIDIFY'); m.thickness=.05; o.modifiers.new('b','BEVEL').width=.015
def wand():
    a=Vector((X(222),-.62,Z(276))); b=Vector((X(246),-.66,Z(206))); tube([a,(a+b)/2,b],.042,mat('#ff8fb4')); star(b+Vector((.03,-.02,.16)),1.35,rot=14)
def crown(c,rx,ry,col,h=.42,n=7,gem='#ff4f78'):
    g=mat(col,.22,.05,.6); v=[];f=[];N=n*8
    for i in range(N):
        a=2*math.pi*i/N; u=abs((i/8)%1-.5)*2; t=h*(.45+.55*u)
        for r,z in((1,0),(1.12,t),(1.04,t),(.92,0)): v.append((c[0]+rx*r*math.sin(a),c[1]-ry*r*math.cos(a),c[2]+z))
    for i in range(N):
        for k in range(4): a=i*4+k;b=i*4+(k+1)%4;d=((i+1)%N)*4; f.append((a,b,d+(k+1)%4,d+k))
    mesh(v,f,g); torus(c,rx*1.02,ry*1.02,.05,g)
    for i in range(n): a=2*math.pi*i/n; p=(c[0]+rx*1.1*math.sin(a),c[1]-ry*1.1*math.cos(a),c[2]+h); blob(p,(.055,)*3,g,seg=16); a+=math.pi/n; blob((c[0]+rx*1.06*math.sin(a),c[1]-ry*1.06*math.cos(a),c[2]+h*.25),(.045,)*3,mat(gem,.1,0,1),seg=16)
def body(f,w=None,belly='#fff6ea',badge=True):
    w=w or f
    both(lambda m,s:el(m(120),305,27,17,-.16,.30,f))
    b=Skin(150,258,57,60,.05,.47,w,2.15,lambda t:1-.12*t); b.patch(150,270,33,35,.05,mat(belly),-.01,bend=1)
    # 목도리
    pts=[(X(150)+.42*math.sin(a),.02-.43*math.cos(a),Z(216)-.05*math.cos(a)) for a in [i*math.pi/8-math.pi for i in range(17)]]; sc=mat('#3f9bff',.55,.1,.05,0,.4); tube(pts,.105,sc)
    tube([(X(166),-.44,Z(222)),(X(176),-.53,Z(244)),(X(182),-.53,Z(266))],[.07,.1,.115],sc)
    (star((X(150),-.56,Z(228)),.95) if badge=='star' else el(150,228,10,10,-.54,.07,mat('#ffc928',.2,0,.8)))
    return b
def arms(f,hold=False):
    both(lambda m,s:tube([(X(m(106)),-.08,Z(232)),(X(m(91)),-.28,Z(250)),(X(m(84)),-.42,Z(270))] if not(hold and s<0) else [(X(194),-.1,Z(232)),(X(214),-.34,Z(242)),(X(226),-.54,Z(254))],[.12,.145,.155],f))
def cheeks(k): both(lambda m,s:k.patch(m(74),176,15,10,.03,mat('#ff93ab',.6,.1,0),-.016))
def head(f,rx=108,ry=86,d=-.05,rz=.86): return Skin(150,129,rx,ry,d,rz,f,2.35)
HOOD=False
def face(k,iris,fn,cheek=True):
    """얼굴. 사진을 넣는 그림이면 얼굴 대신 동그란 창을 단다"""
    if HOOD:
        c=(X(150),-.90,Z(132)); R=.70
        blob((c[0],-.46,c[2]),(.80,.50,.78),mat('#ffeeda',.6,.1,0,0,.3),2.6)
        tube([(c[0]+R*1.07*math.sin(a),c[1],c[2]+R*1.07*math.cos(a)) for a in [2*math.pi*i/40 for i in range(41)]],.075,mat('#fff3e2',.6,.1,0,0,.4),3); return
    fn(); eyes(k,iris)
    if cheek: cheeks(k)
def muzzle(k,x,y,rx,ry,c,rz=.24,d=.06): return Skin(x,y,rx,ry,k.y(0,Z(y))+d,rz,mat(c),2)
def nosey(k,y,c,z=1,lift=.02): k.patch(150,y+2,10*z,7*z,.08,mat(c,.2,.05,.8),lift,n=2.2)
def whisk(k,c='#8a9ccb'):
    both(lambda m,s:[tube([k.at(m(80),a,0),k.at(m(62),b,.10),k.at(m(50),e,.22)],.014,mat(c)) for a,b,e in((176,174,170),(188,190,192))])
def tail(pts,r,m): tube([(X(x),d,Z(y)) for x,y,d in pts],r,m)
def ani(i):
    K=['#b4c5f0','#fffaf3','#ffa726','#fff4f7','#5fdda3','#b9e84f','#db8f5a','#ffe2c6','#bf7845','#fffaf0','#ffc878','#ffb0c8','#a8a3ea'][i]
    f=mat(K); br=mat('#5a3836',.6,.05,0,0,.3); w=None; belly='#fff6ea'; k=head(f); ink=INK()
    if i==0:
        both(lambda m,s:(el(m(62),66,50,48,.1,.2,f),el(m(64),69,33,32,-.05,.11,mat(PINK))))
        def F(): nosey(k,163,'#ff5f8c',1.1); smile(k,180,11); k.patch(150,193,6,7,.04,mat('#ffffff',.2),.0,n=4); whisk(k)
        face(k,'#4f86ff',F); tail([(190,292,.4),(240,300,.45),(262,276,.4),(256,250,.35),(240,240,.3)],[.06,.06,.055,.05,.04],mat('#ff9dbb'))
    if i==1:
        b=mat('#a8683f'); g=mat('#ffd98c',.3,.1,.4)
        both(lambda m,s:(tube([(X(m(98)),0,Z(54)),(X(m(82)),0,Z(34)),(X(m(76)),-.02,Z(10))],[.13,.10,.04],g),el(m(36),90,32,21,.05,.13,f,s*18),el(m(36),92,20,12,-.05,.07,mat(PINK),s*18)))
        def F():
            decal(k,213,116,44,62,b,.02,-8); z=muzzle(k,150,184,52,29,'#ffb9c8'); both(lambda m,s:z.patch(m(130),176,6,8,.04,mat('#c9607c'),-.01)); smile(z,192,12)
        face(k,'#8b5a3a',F); [el(150+a,44+c,13,15,-.28,.14,b,a) for a,c in((-12,4),(0,-2),(13,5))]
        tail([(190,292,.4),(236,288,.45),(248,250,.4)],.05,f); el(249,238,13,19,.4,.13,b)
    if i==2:
        cr=mat(CREAM)
        both(lambda m,s:(el(m(70),64,35,35,.05,.20,f),el(m(72),68,20,20,-.10,.10,mat('#ffe3bd'))))
        def F():
            both(lambda m,s:k.patch(m(128),178,28,22,.17,cr,-.03)); k.patch(150,192,24,12,.1,cr,-.03); k.patch(150,161,11,8,.09,ink,.13,n=2.3); smile(muzzle(k,150,182,54,26,CREAM),182,13,.02)
            both(lambda m,s:(k.line([(m(46),122),(m(56),125),(m(68),127)],.04,ink,-.012),k.line([(m(46),150),(m(57),149),(m(67),149)],.04,ink,-.012)))
        face(k,'#f08a1c',F)
        for x,y0,y1 in((150,45,76),(127,52,74),(173,52,74)) if not HOOD else((150,44,50),(127,48,54),(173,48,54)): k.line([(x,y0),(x,(y0+y1)/2),(x+(150-x)*-.1,y1)],.045,ink,-.012)
        tail([(180,292,.42),(238,292,.5),(262,268,.42),(262,238,.36)],[.11,.12,.125,.13],f); el(262,231,13.5,13,.36,.135,ink)
    if i==3:
        p=mat('#ff9dbb')
        tube([(X(112),.05,Z(70)),(X(100),.08,Z(20)),(X(98),.02,Z(-34))],[.19,.25,.17],f); tube([(X(112),-.13,Z(52)),(X(101),-.13,Z(16)),(X(99),-.12,Z(-24))],[.09,.14,.08],p)
        tube([(X(186),.05,Z(70)),(X(204),.06,Z(20)),(X(226),.0,Z(-12)),(X(252),-.12,Z(4)),(X(262),-.2,Z(34))],[.19,.24,.22,.22,.17],f); tube([(X(188),-.13,Z(50)),(X(206),-.15,Z(14)),(X(222),-.17,Z(0))],[.08,.13,.09],p)
        def F(): both(lambda m,s:k.patch(m(137),174,17,13,.12,f,-.02)); nosey(k,160,'#ff5f8f',1.1,.06); smile(muzzle(k,150,176,30,12,K,.14),178,12)
        face(k,'#6f7dff',F); el(200,284,22,21,.5,.22,mat('#ffffff',.8,.1,0,0,.6))
    if i==4:
        o=mat('#ff8a5c'); g=mat('#ffcf3d',.25,.1,.5); belly='#fff0b0'
        both(lambda m,s:(tube([(X(m(106)),0,Z(54)),(X(m(90)),0,Z(28)),(X(m(74)),-.02,Z(0))],[.14,.11,.05],g),tube([(X(m(90)),0,Z(30)),(X(m(104)),-.04,Z(10))],[.08,.045],g),
          [el(m(x),y,24,12,.08,.08,o,s*r) for x,y,r in((36,100,25),(28,128,4),(38,154,-20))],
          [cone(m(x),y,14,z,.42,.07,o,s*r) for x,y,z,r in((62,218,40,-62),(50,240,36,-84),(62,260,28,-105))]))
        def F():
            z=muzzle(k,150,184,46,27,'#d8fbe6'); both(lambda m,s:(z.patch(m(137),173,5,6,.03,ink,-.01),z.patch(m(133),196,5,8,.05,mat('#ffffff',.2),.0))); z.line(q((130,188),(150,202),(170,188),6),.022,ink)
        face(k,'#ffab1f',F); [el(x,y,r,r,-.5-a,.07,g) for x,y,r,a in((150,54,11,.0),(126,62,7,.0),(174,62,7,.0))] if not HOOD else None
        tail([(186,292,.42),(232,294,.5),(252,272,.45),(262,250,.4)],[.15,.12,.08,.03],f)
    if i==5:
        belly='#fffbd0'; g=mat('#ffcf3d',.3,.1,.4); r=mat('#ff4f72')
        def F():
            k.line(q((116,172),(150,196),(184,172),8),.026,ink); a=k.at(150,184,0); tube([a,a+Vector((0,-.1,-.10)),a+Vector((0,-.2,-.16))],.03,r); [tube([a+Vector((0,-.2,-.16)),a+Vector((x,-.27,-.26))],.022,r) for x in(-.08,.08)]
            both(lambda m,s:k.patch(m(142),162,3.5,4.5,.03,mat('#5c8a22'),0)); decal(k,150,70,16,18,mat('#ff9338'),.03,0,1.25); both(lambda m,s:decal(k,m(108),76,11,12,g,.03,0,1.25))
        face(k,'#9b5cff',F); tail([(180,300,.42),(232,308,.5),(264,290,.45),(262,262,.4),(238,258,.35)],[.16,.15,.13,.10,.04],f)
    if i==6:
        both(lambda m,s:(cone(m(90),28,23,42,.05,.15,f,-s*10),cone(m(91),32,13,29,-.07,.09,mat(PINK),-s*10)))
        [tube([(X(a),y,Z(b)),(X(c),y+.1,Z(d)),(X(e),y+.06,Z(g))],[.15,.2,.1],br) for a,b,c,d,e,g,y in((168,36,222,44,250,86,.15),(210,60,258,92,262,140,.25),(220,90,262,140,252,186,.3),(150,30,196,22,232,54,.3))]
        def F():
            z=muzzle(k,150,186,52,30,'#ffe7cf',.27); both(lambda m,s:z.patch(m(131),178,6,8,.03,mat('#a35f38'),-.01)); smile(z,193,13)
        face(k,'#7b4a2c',F); [tube([(X(150+a),-.25,Z(36)),(X(150+b),-.66,Z(54)),(X(150+c),-.80,Z(d))],[.14,.13,.03],br) for a,b,c,d in((-6,-22,-38,76),(0,2,-2,86),(6,26,36,78))] if not HOOD else tube([(X(140),-.2,Z(34)),(X(160),-.5,Z(40)),(X(176),-.6,Z(56))],[.14,.13,.04],br)
        tail([(186,284,.42),(232,276,.5),(256,294,.45),(262,316,.4)],[.1,.15,.14,.04],br)
    if i==7:
        wo=mat('#fffdf8',.85,.15,0,0,.6); w=wo
        [el(x,y,35,33,.16,.32,wo) for x,y in((60,84),(78,48),(114,28),(150,20),(186,28),(222,48),(240,84),(250,126),(50,126),(62,168),(238,168))]
        def F(): nosey(k,164,'#e57f72',1.1); smile(k,181,12)
        face(k,'#e08a4a',F); h=mat('#dfa04f',.4,.1,.3)
        [el(x,y,25,23,-.42+abs(x-150)*.0036,.26,wo) for x,y in((92,64),(122,49),(150,44),(178,49),(208,64))]
        both(lambda m,s:tube([(X(m(64)),-.18,Z(92)),(X(m(36)),-.16,Z(98)),(X(m(26)),-.2,Z(126)),(X(m(42)),-.28,Z(148)),(X(m(60)),-.36,Z(138)),(X(m(54)),-.42,Z(122))],[.12,.115,.105,.09,.07,.03],h)); el(204,284,22,20,.5,.2,wo)
    if i==8:
        sk=mat('#ffdcb4'); belly='#ffe2c0'
        both(lambda m,s:(el(m(38),132,31,33,.05,.17,f),el(m(40),134,19,21,-.06,.10,sk)))
        def F():
            both(lambda m,s:decal(k,m(112),132,46,46,sk,.018)); z=muzzle(k,150,178,66,33,'#ffdcb4',.2,.08); both(lambda m,s:z.patch(m(142),162,4,5,.03,mat('#a05a2c'),-.01)); z.line(q((124,178),(150,200),(176,178),8),.025,ink)
        face(k,'#a05a2c',F); tail([(190,292,.4),(244,294,.45),(264,262,.4),(246,236,.35),(228,246,.3),(238,258,.28)],[.08,.075,.07,.065,.06,.04],f); [tube([(X(150),-.1,Z(46)),(X(150+a),-.14,Z(28)),(X(150+b),-.2,Z(c))],[.1,.08,.03],f) for a,b,c in((-10,-22,18),(2,4,8),(12,24,20))]
    if i==9:
        r=mat('#ff4f4a'); [el(x,y,20,29,-.05,.16,r,a) for x,y,a in((120,36,-18),(150,22,0),(180,36,18))]
        def F():
            both(lambda m,s:el(m(140),196,11,16,k.y(0,Z(190))-.03,.09,r)); z=mat('#ff9a1f',.3,.1,.4); el(150,172,30,19,k.y(0,Z(172))-.05,.26,z,0,1.8); k.line(q((124,174),(150,182),(176,174),6),.018,mat('#c9650c'),.2)
        face(k,'#ff8a2a',F); [tail(p,[.1,.12,.05],mat(c)) for p,c in((((192,286,.4),(228,278,.5),(240,232,.5)),'#ff5f57'),(((196,294,.4),(246,288,.5),(266,250,.5)),'#ffb22e'),(((196,302,.4),(252,308,.5),(280,288,.5)),'#4fb4ff'))]
    if i==10:
        b=mat('#a5632f')
        def F():
            decal(k,150,92,22,52,mat('#fffaf0'),.016); both(lambda m,s:k.patch(m(130),180,26,22,.16,mat('#fffaf0'),-.03)); z=muzzle(k,150,184,50,25,'#fffaf0'); k.patch(150,162,14,10,.1,ink,.13,n=2.2); el(150,203,12,14,k.y(0,Z(198))-.16,.06,mat('#ff6f8c')); smile(z,183,13)
        face(k,'#7a4a26',F); both(lambda m,s:tube([(X(m(84)),-.1,Z(58)),(X(m(50)),-.18,Z(78)),(X(m(34)),-.22,Z(116)),(X(m(42)),-.26,Z(148))],[.16,.21,.22,.17],b)); tail([(190,290,.4),(236,290,.45),(250,254,.4),(236,238,.35)],[.11,.12,.11,.06],f)
    if i==11:
        both(lambda m,s:(cone(m(88),46,30,36,-.02,.16,f,-s*22),cone(m(89),50,18,24,-.15,.09,mat('#f0789f'),-s*22)))
        def F(): z=Skin(150,172,32,23,k.y(0,Z(172))-.02,.18,mat('#ff85aa'),2.4); both(lambda m,s:z.patch(m(139),171,5,9,.03,mat('#b93c66'),-.01)); k.line(q((136,202),(150,210),(164,202),5),.022,ink)
        face(k,'#e0447a',F); tail([(196,286,.42),(222,290,.5),(236,276,.45),(226,262,.42),(214,274,.5),(232,290,.45),(252,272,.4)],[.05]*6+[.035],mat('#ff85aa'))
    if i==12:
        both(lambda m,s:(cone(m(80),46,30,46,0,.17,f,-s*18),cone(m(82),50,18,31,-.13,.09,mat(PINK),-s*18)))
        def F(): both(lambda m,s:k.patch(m(132),177,25,18,.15,mat('#ffffff'),-.02)); nosey(k,160,'#ff6f98',1,.14); smile(muzzle(k,150,180,46,20,'#ffffff'),180,13); whisk(k,'#ffffff')
        face(k,'#35b881',F); B=mat('#2f62e8',.6,.05,0,0,.3); el(150,48,78,58,.08,.72,B,0,2.3); torus((0,.02,Z(74)),.93,.78,.075,mat('#ffc928',.35,.1,.3)); star((0,-.72,Z(40)),1.15,'#ffffff',0,-25)
        tail([(190,290,.4),(238,290,.45),(254,254,.4),(246,228,.35)],[.1,.1,.1,.08],f)
    body(f,w,belly); arms(f,True)
def goblin(c,mood=0,boss=False):
    f=mat(c[1]); k=Skin(150,172,118,138,0,1.0,f,2.15,lambda t:1-.05*t); happy=mood>=1
    both(lambda m,s:(tube([(X(m(100)),0,Z(52)),(X(m(90)),.02,Z(20)),(X(m(94)),.0,Z(-10)),(X(m(102)),-.03,Z(-26))],[.21,.17,.09,.03],mat('#ffc42e',.25,.1,.6)),
        el(m(106),304,32,19,-.25,.36,f),
        tube([(X(m(46)),0,Z(150)),(X(m(24)),-.02,Z(136)),(X(m(2)),-.02,Z(112))],[.2,.15,.04],f)))
    # 노란 바지: 몸보다 조금 큰 아랫부분
    p=Skin(150,172,121,141,0,1.03,mat('#ffbe3b',.6,.08,.0,0,.3),2.15,lambda t:1-.05*t); lo=Z(226)
    import bmesh; bm=bmesh.new(); bm.from_mesh(p.o.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,lo),plane_no=(0,0,1),clear_outer=True); bm.to_mesh(p.o.data); bm.free()
    tube([(X(150)+1.17*math.sin(a),-1.03*math.cos(a),lo) for a in [i*math.pi/16-math.pi for i in range(33)]],.045,mat('#ffcf5e',.6,.08,0,0,.3),4)
    for a,b,d,e in((74,248,86,268),(128,256,134,280),(178,280,184,256),(216,266,228,246)): p.line([(a,b),((a+d)/2,(b+e)/2),(d,e)],.045,INK(),-.01)
    both(lambda m,s:k.patch(m(60),172,18,12,.03,mat('#ff7f9f',.6,.1,0),-.012))
    if happy: both(lambda m,s:k.line(q((m(76),134),(m(97),104),(m(118),134),6),.05,INK(),.0))
    else:
        eyes(k,'#ffae1f',128); u=mood*22
        both(lambda m,s:k.line(q((m(74),90+u/2),(m(96),80),(m(118),99-u),5),.05,INK(),.03))
    M=mat('#6b1440',.3,0,.5)
    if happy: k.patch(150,180,42,30,.05,M,-.0,n=2.4); k.patch(150,196,24,12,.05,mat('#ff6b86'),.03); both(lambda m,s:k.patch(m(132),160,8,11,.05,mat('#ffffff',.2),.035))
    else: k.patch(150,190,42,24,.05,M,0,n=2.3); k.patch(150,202,23,10,.05,mat('#ff6b86'),.03); both(lambda m,s:tube([k.at(m(131),170,.03),k.at(m(131),179,.05),k.at(m(131),188,.05)],[.075,.055,.015],mat('#ffffff',.2)))
    if boss: crown((0,-.02,Z(36)),.5,.44,'#ffc928')
    if happy: star((0,-.1,Z(-37 if boss else -26)),.85 if boss else 1.4)
GOB={'han':['','#ff9a3d'],'num':['','#a077f5'],'think':['','#3fc3e6'],'eng':['','#ff77a6'],'story':['','#8fd440'],'say':['','#ffc928'],'boss':['','#f5504f']}
V1=(-10,-72,320,406);V2=(-20,-66,340,396)
