# 장비 100개. 순서와 이름표(id)는 js/art.js 의 GEAR 와 같다
from chars import *
DYE=[('#ff7fa8','#d9517a'),('#55bdff','#2f90d9'),('#ff8f33','#d96a14'),('#9ddb35','#70a81d'),('#4257c9','#2c3b93')]
def heart(at,z,c='#ff3f72'):
    for a in(-1,1): blob(Vector(at)+Vector((a*.068*z,0,.0)),(.105*z,.075*z,.175*z),mat(c,.25,.1,.6),2.1,Matrix.Rotation(a*.72,3,'Y'),32)
def flower(at,z,c,mid='#ffffff'):
    at=Vector(at)
    for i in range(5): a=2*math.pi*i/5; blob(at+Vector((math.sin(a)*.12*z,0,math.cos(a)*.12*z)),(.085*z,.05*z,.085*z),mat(c,.5),seg=20)
    blob(at+Vector((0,-.04*z,0)),(.07*z,.05*z,.07*z),mat(mid,.4),seg=20)
def capepos(s,t,off=0):
    w=.42+.72*t**.8; a=s*1.25; return Vector((w*math.sin(a)/math.sin(1.25),.12+(.34+.26*t)*math.cos(a)+math.sin(s*13)*.055*t-off,Z(206)-1.1*t+.03*math.cos(s*13)*t))
def cape(c,pat=None):
    wear_cape(c)
    if pat=='king':
        fur=mat('#ffffff',.9,.1,0,0,.8); tube([capepos(i/32*2-1,1) for i in range(33)],.07,fur,4); [tube([capepos(a,j/8) for j in range(9)],.06,fur,4) for a in(-1,1)]
    elif pat:
        for s,t in((-.9,.35),(-.95,.62),(-.78,.8),(-.97,.9),(-.5,.9),(0,.85),(.5,.9),(.9,.35),(.95,.62),(.78,.8),(.97,.9),(-.45,.45),(.45,.45)):
            p=capepos(s,t,.05); star(p,.42,'#ffd23f') if pat=='star' else heart(p,.42,'#ffffff') if pat=='heart' else blob(p,(.06,.03,.06),mat('#ffffff',.4),seg=20)
def rim(y,pad=.04):
    z=(129-y)/86; k=(1-abs(z)**2.35)**(1/2.35); return 1.08*k+pad,.86*k+pad
def band(y,r,m,pad=.03): a,b=rim(y,pad); torus((0,-.05,Z(y)),a,b,r,m)
def brim(y,rx,ry,m,t=.05): blob((0,-.05,Z(y)),(rx,ry,t),m,2)
def hat(i,a='',b=''):
    g=lambda c:mat(c,.55,.08,.05,0,.3)
    if i==1:
        blob((0,-.05,Z(0)),(.52,.46,.62),g('#7f6cff'),2,None,48,lambda t:max(.03,(1-t)/2)); [blob((x,y,Z(z)),(.07,.05,.07),mat('#ffc928'),seg=20) for x,y,z in((-.22,-.42,34),(.14,-.42,26),(-.03,-.31,0),(.3,-.28,44))]; blob((0,-.05,Z(-58)),(.15,)*3,g('#ff6f9c'))
    if i==2: brim(52,.98,.86,g('#c58645')); el(150,26,60,40,-.05,.52,g('#e0a866'),0,2.6); torus((0,-.05,Z(42)),.59,.52,.055,g('#ff5b4c'))
    if i==3:
        band(62,.05,mat('#4fba60',.5)); rx,ry=rim(62,.07)
        for j in range(12): t=2*math.pi*j/12; flower((rx*math.sin(t),-.05-ry*math.cos(t)-.04,Z(60)),.95,['#ff7fa8','#ffc928','#ffffff','#6fb8ff'][j%4],'#ffe066' if j%4 in(0,2,3) else '#ffffff')
    if i==4:
        s=mat('#b4c3ea',.18,0,.8); el(150,52,88,62,-.03,.78,s,0,2.3); band(72,.07,mat('#ffc928',.2,.05,.6),.05); blob((0,-.05-rim(72)[1]-.06,Z(70)),(.1,.06,.1),mat('#35bfff',.1,0,1)); tube([(0,-.05,Z(-8)),(.04,.0,Z(-34)),(.2,.05,Z(-54)),(.34,.1,Z(-44))],[.07,.13,.13,.04],g('#ff4f4a'))
    if i==5:
        p=g('#5b57dc'); brim(50,1.0,.86,g('#4744b8')); tube([(0,-.05,Z(48)),(-.01,-.05,Z(14)),(.04,-.05,Z(-20)),(.16,-.08,Z(-50)),(.34,-.12,Z(-52))],[.5,.4,.26,.13,.04],p,20); torus((0,-.05,Z(42)),.5,.48,.05,mat('#ffc928',.3)); star((.0,-.47,Z(12)),.95)
    if i==6: crown((0,-.05,Z(54)),.56,.5,'#ffc928',.46)
    if i=='털모자': el(150,50,86,60,-.03,.76,g(a),0,2.3); band(70,.11,mat(b,.85,.1,0,0,.6),.04); blob((0,-.05,Z(-16)),(.2,)*3,mat('#ffffff',.9,.1,0,0,.8))
    if i=='리본':
        for s in(-1,1): blob((s*.34,-.12,Z(30)),(.34,.17,.25),g(a),2,Matrix.Rotation(-s*.25,3,'Y'),40,None); blob((s*.36,-.25,Z(30)),(.18,.07,.10),g(b),2,Matrix.Rotation(-s*.25,3,'Y'),24)
        blob((0,-.2,Z(32)),(.13,.14,.15),g(b),2.4)
    if i=='꼬마 모자': brim(44,.84,.72,g(b)); blob((0,-.05,Z(14)),(.44,.40,.38),g(a),5); torus((0,-.05,Z(34)),.485,.445,.06,mat('#ffffff',.5))
    if i=='나뭇잎 모자':
        for s,c in((-1,a),(1,b)):
            blob((s*.28,-.06,Z(6)),(.22,.07,.44),g(c),1.6,Matrix.Rotation(s*.65,3,'Y'),40); tube([(s*.04,-.12,Z(38)),(s*.28,-.14,Z(6)),(s*.46,-.12,Z(-20))],[.025,.022,.01],mat('#ffffff',.5))
        blob((0,-.14,Z(42)),(.11,)*3,mat('#ffc928',.2,.1,.6))
H=lambda x,y,d=0:Vector((X(226+x),-.56-d,Z(256+y)))
def hand(i,a='',b=''):
    wood=mat('#c58645',.6)
    if i==1: wand()
    if i==2: tube([H(0,14),H(18,-50),H(52,-96)],.014,mat('#7f95c0')); blob(H(54,-138),(.36,.34,.42),mat('#ff4f72',.12,.1,1),2,None,48,lambda t:1+.1*t); blob(H(53,-95),(.05,.05,.05),mat('#ff4f72'),seg=16)
    if i==3:
        P=[(-36,-38),(-18,-38),(0,-46),(18,-38),(36,-38),(37,-10),(28,16),(14,32),(0,42),(-14,32),(-28,16),(-37,-10)]; c=H(6,-4,.16); plate(P,.04,.05,mat('#ffc928',.2,.05,.6),c); plate([(x*.72,y*.72) for x,y in P],.03,.04,mat('#3f9bff',.3,.05,.4),c+Vector((0,-.07,0))); heart(c+Vector((0,-.14,0)),1.0,'#ffffff')
    if i==4:
        m=mat('#8a5a3c',.5); c=H(12,-34,.04); tube([c+Vector((-.16,0,.3)),c+Vector((0,0,.48)),c+Vector((.16,0,.3))],.03,m); blob(c,(.24,.22,.28),mat('#ffd257',.15,0,.8,1.1),3); [blob(c+Vector((0,0,z)),(.26,.24,.06),m,3) for z in(-.28,.28)]; tube([H(0,10),H(6,-10)],.03,m)
    if i==5:
        tube([H(0,24),H(14,-44)],.035,mat('#ffffff')); c=H(18,-72,.02); blob(c,(.32,.11,.32),mat('#ff6f9c',.15,.1,1)); tube([c+Vector((math.sin(t)*t*.027,-.11,math.cos(t)*t*.027)) for t in [j*.5 for j in range(21)]],.03,mat('#ffffff',.2),4)
    if i=='깃발':
        tube([H(0,28),H(4,-88)],.04,wood); blob(H(4,-92),(.06,)*3,mat('#ffc928'),seg=16); v=[];f=[]
        for j in range(21):
            for k in range(2): p=H(6+j*3,-84+k*44); v.append(p+Vector((0,-.07*math.sin(j*.45),.04*math.sin(j*.35))))
        for j in range(20): f.append((j*2,j*2+1,j*2+3,j*2+2))
        o=mesh(v,f,mat(a,.6)); o.modifiers.new('t','SOLIDIFY').thickness=.04; star(H(36,-64,.1),.55,'#ffffff')
    if i=='꽃다발': [tube([H(0,24),H(x,y)],.025,mat('#4fba60')) for x,y in((2,-40),(-18,-28),(24,-28))]; [flower(H(x,y,d),1.25,c,m) for x,y,d,c,m in((2,-52,.05,a,'#ffe066'),(-20,-32,.08,b,'#ffffff'),(28,-32,.08,'#ffc928','#ffffff'))]
    if i=='바람개비':
        tube([H(0,28),H(8,-54)],.035,wood); c=H(9,-58,.08)
        for r in range(4): R=Matrix.Rotation(r*math.pi/2,3,'Y'); blob(c+R@Vector((.1,0,.2)),(.10,.04,.2),mat(a if r%2 else b,.35),1.7,R@Matrix.Rotation(.35,3,'Y'),24)
        blob(c+Vector((0,-.07,0)),(.06,)*3,mat('#ffffff'),seg=16)
    if i=='보석 지팡이':
        tube([H(0,30),H(10,-46)],.045,mat('#8b7bff')); c=H(12,-76); blob(H(11,-50),(.1,.1,.06),mat('#ffc928',.2,0,.6)); v=[c+Vector((0,0,.32)),c+Vector((0,0,-.28))]+[c+Vector((.24*math.sin(t),-.24*math.cos(t),.05)) for t in [j*math.pi/3 for j in range(6)]]
        o=mesh(v,[(0,2+j,2+(j+1)%6) for j in range(6)]+[(1,2+(j+1)%6,2+j) for j in range(6)],mat(a,.08,.1,1,.15)); o.data.polygons.foreach_set('use_smooth',[False]*12); o.modifiers.new('b','BEVEL').width=.02
def badge(i,a='',b=''):
    c=Vector((0,-.57,Z(230))); pin=lambda:blob(c,(.19,.05,.19),mat('#ffffff',.3))
    f=c+Vector((0,-.05,0))
    if i==1: star(c,.95)
    if i==2: heart(c,.95)
    if i==3: blob(c,(.19,.05,.19),mat('#3f4fa8',.3)); tube([f+Vector((-.1*math.sin(t)+.02,-.01,.1*math.cos(t))) for t in [j*math.pi/8 for j in range(9)]],[.008,.022,.034,.042,.045,.042,.034,.022,.008],mat('#ffe48a',.3))
    if i==4: [blob(c+Vector((.19*math.sin(t),0,.19*math.cos(t))),(.045,.04,.045),mat('#ff8f26'),seg=16) for t in [j*math.pi/4 for j in range(8)]]; blob(c,(.15,.08,.15),mat('#ffc928',.25,.1,.5))
    if i=='꽃 배지': flower(c,1.15,a)
    if i=='보석 배지': pin(); o=blob(f,(.13,.07,.15),mat(a,.06,0,1),1.2)
    if i=='발자국 배지': pin(); blob(f+Vector((0,0,-.05)),(.085,.03,.07),mat(a),seg=20); [blob(f+Vector((x,0,z)),(.037,.03,.042),mat(a),seg=16) for x,z in((-.1,.04),(0,.1),(.1,.04))]
    if i=='메달': plate([(-13,-22),(13,-22),(7,2),(-7,2)],.02,.02,mat(a,.5),c); blob(c+Vector((0,-.04,-.08)),(.15,.05,.15),mat('#ffc928',.2,.05,.6)); star(c+Vector((0,-.10,-.08)),.4,'#ffffff')
CAPE=['#f5324f','#3f82ff','#ffbf26','#2fc47c','#9458fa']
FAM={'cape':['star','dot','heart','king'],'hat':['털모자','리본','꼬마 모자','나뭇잎 모자'],'hand':['깃발','꽃다발','바람개비','보석 지팡이'],'badge':['꽃 배지','보석 배지','발자국 배지','메달']}
FN={'hat':hat,'hand':hand,'badge':badge}
ITEMS={}
for n in range(1,6): ITEMS[f'cape{n}']=('cape',lambda n=n:cape(CAPE[n-1])); ITEMS[f'hand{n}']=('hand',lambda n=n:hand(n))
for n in range(1,7): ITEMS[f'hat{n}']=('hat',lambda n=n:hat(n))
for n in range(1,5): ITEMS[f'badge{n}']=('badge',lambda n=n:badge(n))
for i in range(20):
    a,b=DYE[(i%4+i//4)%5]
    for s in FAM: ITEMS[f'{s}-{i+1}']=(s,(lambda s=s,i=i,a=a,b=b:cape(a,FAM['cape'][i%4]) if s=='cape' else FN[s](FAM[s][i%4],a,b)))
