import sys, os, math
from PIL import Image
f,z,x,y=sys.argv[1],*map(int,sys.argv[2:5]); W,E,S,N=map(float,sys.argv[5:9]); im=Image.open(f).convert('RGB'); n=2**z
lon=lambda a:a/n*360-180; lat=lambda b:math.degrees(math.atan(math.sinh(math.pi*(1-2*b/n))))
for i in range(4):
  for j in range(4):
    if lon(x+i+1)<W or lon(x+i)>E or lat(y+j)<S or lat(y+j+1)>N: continue
    t=im.crop((i*512,j*512,i*512+512,j*512+512)); d=f'public/mapa/{z}/{x+i}'; os.makedirs(d,exist_ok=True); t.save(f'{d}/{y+j}.webp',quality=70,method=6)
