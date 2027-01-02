# 만든 그림을 앱에 넣을 webp 로 줄이고 자리표(js/solid-map.js)를 쓴다: v/bin/python pack.py <앱 폴더>
import sys,os,json,glob
from PIL import Image
app=sys.argv[1]; os.makedirs(app+'/art',exist_ok=True); box={};hole={};tot=0
for p in sorted(glob.glob('out/*.png')):
    n=os.path.basename(p)[:-4]; im=Image.open(p); q=f'{app}/art/{n}.webp'; im.save(q,'WEBP',quality=86 if n[:3]=='bg-' else 84,alpha_quality=90,method=6); tot+=os.path.getsize(q)
    if n[:3]!='bg-':
        j=json.load(open(f'out/{n}.json')); box[n]=j['box']
        if 'hole' in j: hole[int(n.split('_')[1])]=j['hole']
one=lambda o:',\n'.join(f"  '{k}': {json.dumps(v)}" for k,v in o.items())
open(app+'/js/solid-map.js','w').write(f"// dev/3d/pack.py 가 만든 파일. 그림마다 놓을 자리 [x, y, 폭, 높이]와, 사진이 들어갈 창 [가운데 x, y, 반지름 x, y]\nexport const BOX = {{\n{one(box)}\n}};\nexport const HOLE = {{\n{one(hole)}\n}};\n")
print(len(box),'장',round(tot/1e6,2),'MB')
