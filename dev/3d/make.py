# v/bin/python make.py <폭> <샘플> 이름... : out/이름.png 를 만들고 놓을 자리를 out/이름.json 에 적는다
import sys,os,json,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import chars,lib
from gear import *
from PIL import Image,ImageDraw,ImageFilter,ImageChops,ImageEnhance
from bpy_extras.object_utils import world_to_camera_view
def shoot(name,view,w,samples,yaw,build,catcher=80,wide=1):
    t=time.time(); x,y,vw,vh=view; cx,cy=x+vw/2,y+vh/2; vw*=wide; vh*=wide; view=(cx-vw/2,cy-vh/2,vw,vh); w=round(w*wide); h=round(w*vh/vw)
    reset(samples,w,h); bpy.context.scene.view_settings.exposure=.22; group(yaw); extra=build() or {}; studio(False); cam=camera(view); p=os.path.abspath(f'out/{name}.png'); render(p)
    if extra.get('hole'):
        bpy.context.view_layer.update(); f=lambda q:(lambda v:(view[0]+v.x*vw,view[1]+(1-v.y)*vh))(world_to_camera_view(bpy.context.scene,cam,lib.root.matrix_world@Vector(q)))
        c,r=extra['hole']; a=f(c); b=f((c[0]+r,c[1],c[2])); d=f((c[0],c[1],c[2]+r)); extra={'hole':[round(v,1) for v in(a[0],a[1],abs(b[0]-a[0]),abs(d[1]-a[1]))]}
    im=Image.open(p)
    if catcher: # 발밑 그림자: 넓고 옅은 것과 발에 붙은 짙은 것
        W,H=im.size; k=W/vw; fx=(150-view[0])*k; fy=(315-view[1])*k; sh=Image.new('L',(W,H),0)
        for rx,ry,a,bl,dx in((catcher*1.05,11,80,7,12),(catcher*.72,7,130,3,4)):
            l=Image.new('L',(W,H),0); ImageDraw.Draw(l).ellipse([fx+(dx-rx)*k,fy-ry*k,fx+(dx+rx)*k,fy+ry*k],fill=a); sh=ImageChops.lighter(sh,l.filter(ImageFilter.GaussianBlur(bl*k)))
        b=Image.new('RGBA',(W,H),(24,58,74,0)); b.putalpha(sh); im=Image.alpha_composite(b,im.convert('RGBA'))
    bb=im.getchannel('A').point(lambda v:255 if v>5 else 0).getbbox(); bb=(max(0,bb[0]-1),max(0,bb[1]-1),min(w,bb[2]+1),min(h,bb[3]+1)); im=im.crop(bb); al=im.getchannel('A'); im=ImageEnhance.Color(im).enhance(1.12); im.putalpha(al); im.save(p); k=vw/w
    json.dump({'box':[round(view[0]+bb[0]*k,1),round(view[1]+bb[1]*k,1),round((bb[2]-bb[0])*k,1),round((bb[3]-bb[1])*k,1)],**extra},open(f'out/{name}.json','w')); print('완료',name,round(time.time()-t,1),flush=True)
def animal(i,hood=False):
    chars.HOOD=hood; ani(i); chars.HOOD=False
    return {'hole':((0,-.96,Z(132)),.72)} if hood else None
def item(n,icon=False):
    s,fn=ITEMS[n]
    if s in('hat','hand') and not icon:
        before=set(bpy.data.objects); k=head(mat('#ffffff')) if s=='hat' else arms(mat('#ffffff'),True)
        for o in set(bpy.data.objects)-before: o.is_holdout=True
    fn()
def house(n):
    lit=(n-1)%4+1 if n else 0; roof=['#ff6338','#3f82ff','#2fbd72','#9458fa'][max(0,n-1)//4%4]; wall=mat('#fff0d8',.6)
    blob((0,0,.9),(.58,.5,.95),wall,3.2); blob((0,0,1.55),(1.0,.9,.85),mat(roof,.4,.1,.3),2.2,None,64,lambda t:1 if t>-.2 else max(.3,1+(t+.2)*1.1))
    R=Skin(150,165,100,85,0,.9,mat(roof,.4,.1,.3),2.2) if 0 else None
    for x,z,r in((-.45,1.95,.15),(.2,2.1,.17),(.55,1.65,.11),(-.05,1.62,.1)):
        u=max(0,1-abs(x/1.0)**2.2-abs((z-1.55)/.85)**2.2)**(1/2.2); blob((x,-.9*u,z),(r,.05,r*.8),mat('#ffffff',.4),2,Vector((0,-1,0)).rotation_difference(Vector((x,-u*1.1,(z-1.55)*1.2)).normalized()).to_matrix(),24)
    for i,(x,z) in enumerate(((-.24,.92),(.24,.92),(-.24,.42),(.24,.42))):
        on=i<lit; blob((x,-.47,z),(.2,.06,.2),mat('#c58645',.6),5); blob((x,-.51,z),(.155,.05,.155),mat('#ffcf3d',.3,0,.3,1.6) if on else mat('#8fa3cf',.2,0,.6),5)
V3=(-20,20,340,320)
def run(name,w,s):
    k=name.split('_')
    if k[0]=='a': shoot(name,V1,w,s,12,lambda:animal(int(k[1]),len(k)>2))
    elif k[0]=='g': shoot(name,V2,w,s,-12,lambda:goblin(GOB[k[1]],[0,.6,1][int(k[2])],k[1]=='boss'),100)
    elif k[0]=='h': shoot(name,V3,round(w*.6),s,-14,lambda:house(int(k[1])),78)
    elif len(k)>1: shoot(name,V1,w,s,12,lambda:item(k[0],True),0,1.25) # 장비 칸에 보여 줄 온전한 그림. 손에 드는 것은 주먹에 가린 데가 없어야 한다
    else: shoot(name,V1,w,s,12,lambda:item(name),0,1.25)
ALL=[f'a_{i}' for i in range(13)]+[f'a_{i}_f' for i in range(12)]+[f'g_{g}_{m}' for g in GOB for m in range(3)]+[f'h_{n}' for n in range(17)]+list(ITEMS)+[n+'_i' for n in ITEMS if n[:4]=='hand']
if __name__=='__main__':
    w,s=int(sys.argv[1]),int(sys.argv[2]); names=sys.argv[3:]
    if names==['all']: names=ALL
    for n in names: run(n,w,s)
