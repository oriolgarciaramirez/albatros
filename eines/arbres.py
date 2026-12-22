#!/usr/bin/env python3
"""Arbres per al vol aeri, a partir del model d'alçària de la vegetació de l'ICGC (LiDAR 2021-2023, CC BY 4.0).
Un arbre és el punt més alt de cada quadre de 7 m, si fa 4 m o més. Només és decorat: no compta per a cap distància.
Fitxer: gzip de [float64 lat0, lng0, dlat, dlng][uint16 x, y, alçada en dm ...]."""
import sys,os,json,glob,gzip,struct
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import relleu as M, numpy as np
from pyproj import Transformer
L='model-alcaries-vegetacio-catalunya-lidar-1m-2021-2023'
inv=Transformer.from_crs(25831,4258,always_xy=True)
os.makedirs(f'{M.R}/public/arbres',exist_ok=True); v=sys.argv[1:]
for f in sorted(glob.glob(f'{M.R}/dades/camps/*.json')):
    c=json.load(open(f)); P=[(p['lng'],p['lat']) for r in c['recorreguts'] for h in r['forats'] if h.get('posicions') for k in('tee','centre') if (p:=h['posicions'].get(k))]
    if len(P)<12 or (v and c['id'] not in v): continue
    x,y=M.T.transform([p[0] for p in P],[p[1] for p in P]); m=90; x0,y0=int(min(x)-m),int(min(y)-m); n=256; nx=int(np.ceil((max(x)+m-x0)/n)); ny=int(np.ceil((max(y)+m-y0)/n))
    def t(i,j):
        a=np.array(M.Image.open(M.io.BytesIO(M.get(dict(request='GetMap',LAYERS=L,bbox=f'{x0+j*n},{y0+i*n},{x0+j*n+n},{y0+i*n+n}',width=n,height=n,format='image/png',transparent='true')))).convert('RGBA')); g=a[...,0].astype(float); be=a[...,3]>250
        if not be.any() or g[be].max()==g[be].min(): return np.zeros((n,n))
        hi=g[be].max(); lo=g[be].min(); p=np.argwhere(be&(g==hi))[0]; q=np.argwhere(be&(g==lo))[0]; z=[M.info(L,x0+j*n+b+.5,y0+i*n+n-a_-.5,1) for a_,b in (p,q)]
        return np.where(be,(z[1] or 0)+(g-lo)*((z[0] or 0)-(z[1] or 0))/(hi-lo),0)
    F={(i,j):M.ex.submit(t,i,j) for i in range(ny) for j in range(nx)}; Z=np.zeros((ny*n,nx*n))
    for (i,j),r in F.items(): Z[(ny-1-i)*n:(ny-i)*n,j*n:j*n+n]=r.result()
    k=7; H,W=Z.shape[0]//k*k,Z.shape[1]//k*k; B=Z[:H,:W].reshape(H//k,k,W//k,k).transpose(0,2,1,3).reshape(H//k,W//k,k*k); a=B.argmax(2); h=B.max(2)
    # el mateix arbre no ha de sortir a dos quadres veïns
    I,J=np.where((h>=4)&(h<45)); yy=I*k+a[I,J]//k; xx=J*k+a[I,J]%k; hh=h[I,J]; o=np.argsort(-hh); T=[]; ocupat=np.zeros((H//4+3,W//4+3),bool)
    for q in o:
        r,s=yy[q]//4,xx[q]//4
        if ocupat[max(0,r-1):r+2,max(0,s-1):s+2].any(): continue
        ocupat[r,s]=True; T.append((xx[q],yy[q],hh[q]))
    X=np.array([q[0] for q in T])+x0+.5; Y=y0+ny*n-np.array([q[1] for q in T])-.5; lo,la=inv.transform(X,Y); lat0,lng0=la.min(),lo.min(); dl,dg=2e-6,2.5e-6
    d=struct.pack('<4d',lat0,lng0,dl,dg)+np.c_[np.round((lo-lng0)/dg),np.round((la-lat0)/dl),np.round(np.array([q[2] for q in T])*10)].astype('<u2').tobytes()
    g=f"{M.R}/public/arbres/{c['id']}.bin"; open(g,'wb').write(gzip.compress(d,9,mtime=0)); print(c['id'],len(T),'arbres',os.path.getsize(g)//1024,'kB',f'max {hh.max():.0f} m',flush=True)
