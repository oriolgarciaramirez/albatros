"""Textures de la figura realista, a partir dels recursos CC0 de MakeHuman. Ús: MHA=... python3 textures.py destí
Es desen neutres (sense color propi) perquè cada jugador hi posa el to de pell, de cabell i de roba."""
import sys,os; import numpy as np; from PIL import Image,ImageFilter
A=os.environ.get('MHA','/tmp/mha/x')+'/'; D=sys.argv[1]+'/'; os.makedirs(D,exist_ok=True)
obre=lambda f,m='RGB':Image.open(A+f).convert(m)
def desa(im,n,q=82): im.save(D+n+'.webp',quality=q,method=6,alpha_quality=80); print(n,im.size,os.path.getsize(D+n+'.webp')//1024,'kB')
# Pell: cara a mida real i la resta reduïda, dividida pel seu to mitjà (128 = el to triat)
for s,f in(('h','skins/young_caucasian_male2/young_lightskinned_male_diffuse2.png'),('d','skins/young_caucasian_female/young_lightskinned_female_diffuse.png')):
    im=obre(f); a=np.asarray(im).astype(np.float32); ref=np.median(a[340+380:340+1060,1288+470:1288+700].reshape(-1,3),0); at=np.zeros((1434,1536,3),np.float32)+ref
    at[:,:760]=a[340:340+1434,1288:2048]; at[:768,768:]=np.asarray(im.resize((768,768),Image.LANCZOS)); print(s,'to de referència',ref)
    at[1150:,690:760]=ref
    n=np.clip(at/ref*150,0,255).astype(np.uint8); desa(Image.fromarray(n),f'pell-{s}',84)
def relleu(nm,ao,det,w):
    "Vermell i verd: inclinació de la tela. Blau: ombres i costures"
    n=nm.resize((w,w),Image.LANCZOS); r,g,_=n.split(); return Image.merge('RGB',(r,g,Image.fromarray(np.clip(np.asarray(ao.resize((w,w),Image.LANCZOS)).astype(float)*np.asarray(det.resize((w,w),Image.LANCZOS)).astype(float)/200,0,255).astype(np.uint8))))
def costures(im,r=7,k=1.5):
    g=np.asarray(im.convert('L')).astype(float); b=np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(r))).astype(float); return Image.fromarray(np.clip(200+(g-b)*k,60,255).astype(np.uint8))
def sense_logo(im,c): 
    a=np.asarray(im).copy(); 
    for x0,y0,x1,y1 in c: a[int(y0*a.shape[0]):int(y1*a.shape[0]),int(x0*a.shape[1]):int(x1*a.shape[1])]=200
    return Image.fromarray(a)
c='clothes/male_casualsuit06/male_casualsuit06'; det=np.asarray(costures(obre(c+'_diffuse.png'))).copy(); det[:int(.41*2048)]=200; det[int(.95*2048):,int(.8*2048):]=200
desa(relleu(obre(c+'_normal.png'),obre(c+'_ao.png','L'),Image.fromarray(det),1024),'roba-h',86)
c='clothes/female_casualsuit01/female_casualsuit01'; det=np.asarray(costures(obre(c+'_diffuse.png'))).copy(); det[:int(.41*2048)]=200; det[:,int(.78*2048):]=200
desa(relleu(obre(c+'_normal.png'),obre(c+'_ao.png','L'),Image.fromarray(det),1024),'roba-d',86)
c='clothes/shoes01/shoes01'; g=obre(c+'_diffuse.png').convert('L'); a=np.asarray(g).astype(float); m=np.asarray(g.filter(ImageFilter.GaussianBlur(90))).astype(float); n=obre(c+'_normal.png').resize((512,512),Image.LANCZOS).split()
desa(Image.merge('RGB',(n[0],n[1],Image.fromarray(np.clip(190*(a+25)/(m+25),0,255).astype(np.uint8)).resize((512,512),Image.LANCZOS))),'sabata',84)
# Cabells: claror neutra i transparència
for k,f in {'curt':'short02/short02_diffuse','ondulat':'short01/short01_diffuse','pentinat':'short04/short04_diffuse','arrissat':'afro01/afro_diffuse','mitja':'bob02/bob02_diffuse','llarg':'long01/long01_diffuse','cua':'ponytail01/ponytail01_diffuse'}.items():
    im=obre(f'hair/{f}.png','RGBA').resize({'arrissat':(512,512),'ondulat':(768,768)}.get(k,(1024,1024)),Image.LANCZOS); r=np.asarray(im).astype(np.float32); al=r[...,3]; g=r[...,:3]@[.3,.59,.11]; ok=al>200
    lo,hi=np.percentile(g[ok],[2,98]); n=np.clip((g-lo)/(hi-lo),0,1); mig=n[ok].mean(); n=n**(np.log(.42)/np.log(mig)); n[~(al>8)]=.42
    desa(Image.fromarray(np.dstack([(n*255).astype(np.uint8)]*3+[al.astype(np.uint8)])),f'cab-{k}',72)
for k,f in(('celles-h','eyebrows/eyebrow012/eyebrow012.png'),('celles-d','eyebrows/eyebrow010/eyebrow010.png'),('pestanyes','eyelashes/eyelashes02/eyelashes02.png')):
    im=obre(f,'RGBA'); im.thumbnail((512,512)); a=np.asarray(im.split()[3]); desa(Image.fromarray(np.dstack([a*0+110]*3+[a])),k,60)
# Ull: l'iris en gris per poder-li donar color
im=obre('eyes/materials/brown_eye.png').resize((512,512),Image.LANCZOS); im.save('/tmp/v/ull.png'); desa(im,'ull',88)
