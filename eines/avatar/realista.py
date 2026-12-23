"""Figura realista: cos, pell, cabells i roba dels recursos CC0 de MakeHuman, ajustats a quatre complexions.
Ús: MHA=/camí/dels/recursos python3 realista.py destí. Recursos: makehuman_system_assets_cc0.zip (files.makehumancommunity.org), llicència CC0."""
from fes import *; import gzip,struct,os
A=os.environ.get('MHA','/tmp/mha/x')+'/'
def objuv(f):
    V=[];T=[];Q=[];g='';G=[]
    for l in open(f,errors='ignore'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': T.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f': Q.append([(int(x.split('/')[0])-1,int(x.split('/')[1])-1 if '/' in x and x.split('/')[1] else 0) for x in p[1:]]); G.append(g)
    return np.array(V),np.array(T) if T else np.zeros((1,2)),Q,np.array(G)
_,UVB,FB,GB=objuv(D+'3dobjs/base.obj')
def atles():
    "La cara a mida real a l'esquerra (760×1434 de 1536×1434) i la resta del cos, reduïda, a la dreta. Vegeu textures.py"
    fc=[i for i,g in enumerate(GB) if g=='body']; cs=components([[(k,0) for _,k in FB[i]] for i in fc]); U=UVB.copy(); cap_=None
    for c in cs:
        ts=np.unique([k for i in c for _,k in FB[fc[i]]]); u=UVB[ts]; vs_=np.unique([v for i in c for v,_ in FB[fc[i]]])
        if u[:,0].min()>.6 and len(vs_)>1500: U[ts]=np.c_[(u[:,0]-CX)*2048/1536,1-(1-u[:,1]-CY)*2048/1434]; cap_=1
        else: U[ts]=np.c_[.5+u[:,0]*.5,1-(1-u[:,1])*768/1434]
    assert cap_; return U
CX,CY=1288/2048,340/2048
class Peca:
    "Una peça de roba o de cabell, lligada a tres vèrtexs del cos cadascun dels seus punts"
    def __init__(s,ruta):
        d=A+os.path.dirname(ruta)+'/'; R=[];O=[];Bw=[];s.esc={};s.treu=set(); mode=''; f=None
        for l in open(A+ruta,errors='ignore'):
            p=l.split()
            if not p or p[0][0]=='#': continue
            if p[0]=='obj_file': f=p[1]
            elif p[0] in('x_scale','y_scale','z_scale'): s.esc[p[0][0]]=(int(p[1]),int(p[2]),float(p[3]))
            elif p[0]=='verts': mode='v'
            elif p[0]=='delete_verts': mode='d'
            elif mode=='v' and re.match(r'^-?\d',p[0]):
                if len(p)==1: R.append([int(p[0])]*3); Bw.append([1,0,0]); O.append([0,0,0])
                else: R.append([int(x) for x in p[:3]]); Bw.append([float(x) for x in p[3:6]]); O.append([float(x) for x in p[6:9]] if len(p)>8 else [0,0,0])
            elif mode=='d':
                i=0
                while i<len(p):
                    if i+2<len(p) and p[i+1]=='-': s.treu|=set(range(int(p[i]),int(p[i+2])+1)); i+=3
                    else:
                        if p[i].isdigit(): s.treu.add(int(p[i]))
                        i+=1
            else: mode='' if mode!='v' else mode
        s.R=np.array(R); s.B=np.array(Bw); s.O=np.array(O); s.V,s.T,s.F,s.G=objuv(d+f); assert len(s.V)==len(s.R),(ruta,len(s.V),len(s.R))
    def posa(s,V):
        e=[abs(V[a,i]-V[b,i])/d for i,(a,b,d) in enumerate([s.esc.get(k,(0,1,1e9)) if k in s.esc else (0,0,1) for k in 'xyz'])]
        return (V[s.R]*s.B[:,:,None]).sum(1)+s.O*np.array(e)
    def pesos(s): w=np.maximum((W[s.R]*np.abs(s.B)[:,:,None]).sum(1),0); return w/w.sum(1,keepdims=True)
def components(F):
    p={}
    def t(a):
        while p.setdefault(a,a)!=a: p[a]=p[p[a]]; a=p[a]
        return a
    for f in F:
        for x in f[1:]: p[t(f[0][0])]=t(x[0])
    c={}
    for i,f in enumerate(F): c.setdefault(t(f[0][0]),[]).append(i)
    return sorted(c.values(),key=len,reverse=True)
def ambuv(P,Wt,F,T):
    "Un punt per parella posició i textura. Retorna l'original de cada punt, per suavitzar les normals a les costures"
    ix={}; o=[]; t=[]; Q=[]
    for f in F:
        q=[]
        for v,k in f:
            if (v,k) not in ix: ix[(v,k)]=len(o); o.append(v); t.append(k)
            q.append(ix[(v,k)])
        Q+= [[q[0],q[i],q[i+1]] for i in range(1,len(q)-1)]
    u=sorted(set(o)); m={v:i for i,v in enumerate(u)}; o=np.array(o)
    return dict(P=P[o],W=Wt[o],T=np.array(Q),uv=T[np.array(t)],o=np.array([m[v] for v in o]),v=o)
def coll_polo(R,cl,cz):
    tri_=np.concatenate([P[T] for P,T in R]); c_=tri_.mean(1); tri_=tri_[(c_[:,1]>cl-1.8)&(c_[:,1]<cl+1.1)&(np.hypot(c_[:,0],c_[:,2]-cz)<3)]
    K=72; NY=58; g0=np.radians(2.5); th=np.linspace(np.pi/2+g0,np.pi/2+2*np.pi-g0,K); ys=np.linspace(cl+.75,cl-1.5,NY); a,e1,e2=tri_[:,0],tri_[:,1]-tri_[:,0],tri_[:,2]-tri_[:,0]; Rd=np.zeros((K,NY))
    for i,t_ in enumerate(th):
        d=np.array([np.cos(t_),0,np.sin(t_)]); h=np.cross(np.broadcast_to(d,e2.shape),e2); de=(e1*h).sum(1); ok=abs(de)>1e-9; f=np.where(ok,1/np.where(ok,de,1),0)
        for j,y_ in enumerate(ys):
            s=np.array([0,y_,cz])-a; u=f*(s*h).sum(1); q=np.cross(s,e1); v=f*(q@d); w=f*(e2*q).sum(1); m=ok&(u>=-1e-4)&(v>=-1e-4)&(u+v<=1.0002)&(w>.1)&(w<3); Rd[i,j]=w[m].max() if m.any() else np.nan
        x=np.isnan(Rd[i]); Rd[i,x]=np.interp(np.where(x)[0],np.where(~x)[0],Rd[i,~x])
    for _ in range(6): Rd[1:-1]=(Rd[:-2]+2*Rd[1:-1]+Rd[2:])/4; Rd[:,1:-1]=(Rd[:,:-2]+2*Rd[:,1:-1]+Rd[:,2:])/4
    an=np.degrees(th)-90; dv=np.minimum(an,360-an); dalt=cl+np.interp(dv,[0,18,45,110,180],[-.62,-.38,-.02,.22,.30]); L_=.36+.20*np.exp(-((dv-16)/22)**2)
    def fila(s_,of,pu,llarg,obre):
        o=[]
        for i in range(K):
            r_=Rd[i]; y0=dalt[i]; yy=np.linspace(y0,ys[-1],90); rr_=np.interp(-yy,-ys,r_); se=np.r_[0,np.cumsum(np.hypot(np.diff(yy),np.diff(rr_)))]; s=max(s_,0)*llarg[i]; y_=np.interp(s,se,yy); q_=np.interp(s,se,rr_); k=min(88,max(1,int(np.searchsorted(se,s)))); tx,ty=rr_[k+1]-rr_[k-1],yy[k+1]-yy[k-1]; l=np.hypot(tx,ty); nx,ny_=-ty/l,tx/l
            if s_<0: y_=y0+s_*3; q_=np.interp(-y_,-ys,r_); nx,ny_=1,0
            ob=np.radians(obre)*max(s_,0)*np.exp(-(dv[i]/20)**2)*(1 if an[i]<180 else -1); t_=th[i]+ob; q_+=nx*of; o.append([np.cos(t_)*q_,y_+ny_*of+pu,cz+np.sin(t_)*q_])
        return o
    malla=lambda Fs:(np.array([p for f in Fs for p in f]),[[a_*K+i+1,a_*K+i,(a_+1)*K+i,(a_+1)*K+i+1] for a_ in range(len(Fs)-1) for i in range(K-1)])
    ala=malla([fila(*x,L_,9) for x in((-.08,.02,0),(0,.05,.03),(.05,.10,.035),(.18,.13,.015),(.5,.12,0),(.8,.10,0),(1,.085,0),(1,.035,0),(.5,.03,0))]); baix=malla([fila(x,.028-.02*(x>.9),0,np.full(K,.5),-3) for x in(0,.2,.4,.6,.8,1)]); return ala,baix
def simple(M):
    P,Wt,T=M; return dict(P=P,W=Wt,T=T,uv=np.c_[(P[:,0]+P[:,2])*.9%1,P[:,1]%1]*0,o=np.arange(len(P)),v=np.arange(len(P)))
UVA=atles()
ROBA={'h':'clothes/male_casualsuit06/male_casualsuit06.mhclo','d':'clothes/female_casualsuit01/female_casualsuit01.mhclo'}
CAB={'curt':'short02','ondulat':'short01','pentinat':'short04','arrissat':'afro01','mitja':'bob02','llarg':'long01','cua':'ponytail01'}
peces={}
def peca(r): return peces.setdefault(r,Peca(r)) if r in peces else peces.setdefault(r,Peca(r))
SEC={}
def mira(k,f):
    if k not in SEC: SEC[k]=f()
    return SEC[k]
# Les altres dues mans que calen: el puny de celebrar i la mà que penja relaxada
MANS=(dict(curl=(78,98,62),polze=(36,46,46),dit=(1,1,1,1),on=(.35,.62,.22)),dict(curl=(16,24,16),polze=(4,6,8),dit=(.7,.95,1.2,1.4)))
def solcs(V,N):
    "Ombra que queda entre els dits i als plecs: quanta mà hi ha a prop per davant de cada punt"
    k=np.unique(np.array([f for f in body if all(ma[f]>.3)])); t=cKDTree(V[k]); h=np.zeros(len(V)); R_=.42
    for i in k:
        q=np.array(t.query_ball_point(V[i]+N[i]*.02,R_)); d=V[k[q]]-V[i]; l=np.linalg.norm(d,axis=1)+1e-6; c=(d@N[i])/l; m=(c>.22)&(l>.03); h[i]=(c[m]*(1-l[m]/R_)).sum()
    g=h[k]; return np.where(np.isin(np.arange(len(V)),k),np.clip((h-np.percentile(g,35))/(np.percentile(g,93)-np.percentile(g,35)+1e-9),0,1),0)
def figura3(sexe,mus,pes,extra,mans={}):
    V=dits(cos(sexe,mus,pes,ideal=.8,extra=extra)) if not mans else dits(dits(cos(sexe,mus,pes,ideal=.8,extra=extra),mans='R'),mans='L',**mans); Js={b:joint(V,J[b]) for b in B}; R={}; Nh=normals(V,body)
    # Roba: la peça gran es parteix en samarreta i pantalons
    r=peca(ROBA[sexe]); PR=r.posa(V); wr=r.pesos(); cs=mira('cs',lambda:components(r.F))
    alt_=[PR[np.unique([v for i in c for v,_ in r.F[i]]),1].mean() for c in cs]; mig=Js['arrel'][1]
    dalt=mira('dalt',lambda:[i for c,a in zip(cs,alt_) if a>mig+.3 for i in c]); baix=mira('baix',lambda:[i for c,a in zip(cs,alt_) if a<=mig+.3 for i in c])
    R['polo']=ambuv(PR,wr,[r.F[i] for i in dalt],r.T); R['pantalo']=ambuv(PR,wr,[r.F[i] for i in baix],r.T)
    s=peca('clothes/shoes01/shoes01.mhclo'); R['sabates']=ambuv(s.posa(V),s.pesos(),s.F,s.T)
    # Pell visible: el que la roba no tapa
    fora=r.treu|s.treu; fp=mira('pell',lambda:[f for f,g in zip(FB,GB) if g=='body' and not all(v in fora for v,_ in f)])
    # Queda només la part connectada amb el cap i els braços
    R['pell']=ambuv(V,W,fp,UVA)
    Nb=normals(V,body)
    g=mira('gL',lambda:[f for f in body if all(ma[f]>.5) and all(V[f,0]>0)]); M=Malla(); P=V+Nb*.022; M.posa(*tros(P,W,g)); gruix(M,P,W,g,Nb,.04); R['guantL']=simple(M.fi()); so=mira('so',lambda:solcs(V,Nb)); ug=np.unique(np.array(g)); R['guantL']['tint']=np.c_[[so[ug[np.argmin(((P[ug]-q)**2).sum(1))]] for q in R['guantL']['P']]]*[1,0,0,0] if not mans else mira('tg',lambda:0)
    # Coll del polo: el teixit puja fins al coll i l'ala s'hi doblega a sobre
    cl=Js['coll'][1]-.08; q=V[np.unique(np.array(body))]; q=q[(abs(q[:,1]-cl-.2)<.25)&(abs(q[:,0])<.9)]; cz=(q[:,2].max()+q[:,2].min())/2
    (Q,F2),(Q3,F3)=coll_polo([(R['polo']['P'],R['polo']['T']),(V,np.array(tri(body)))],cl,cz)
    def pc(Q): L=np.zeros((len(Q),len(B))); L[:,B.index('col3')]=.8; L[:,B.index('coll')]=.2; return L
    M=Malla(); M.posa(Q,pc(Q),F2); R['coll']=simple(M.fi()); M=Malla(); M.posa(Q3,pc(Q3),F3); x=simple(M.fi()); x['uv'][:]=(.10,.80); o_=R['polo']; n0,u0=len(o_['P']),o_['o'].max()+1
    R['polo']=dict(P=np.r_[o_['P'],x['P']],W=np.r_[o_['W'],x['W']],T=np.r_[o_['T'],x['T']+n0],uv=np.r_[o_['uv'],x['uv']],o=np.r_[o_['o'],x['o']+u0],v=np.r_[o_['v'],x['v']])
    # Botons a la línia del mig del pit
    Pp=R['polo']['P']; m=Pp[(abs(Pp[:,0])<.35)]; ys=[cl-.95,cl-1.45]; R['_botons']=[[0,float(y_),float(m[np.argsort(abs(m[:,1]-y_))[:14],2].max()+.03)] for y_ in ys]
    # Cap
    ulls=(joint(V,'eye.L____head')+joint(V,'eye.R____head'))/2; dt=V[np.unique(np.array([f for f in body if all(capw[f]>.95)]))]; alt=dt[:,1].max(); darr=dt[:,2].min(); dav=dt[:,2].max(); u=alt-ulls[1]
    R['_cap']=dict(ulls=ulls.tolist(),u=float(u),alt=float(alt),darrere=float(darr),davant=float(dav),amp=float(abs(dt[dt[:,1]>ulls[1]+.32*u][:,0]).max()))
    for nom,f in (('ulls','eyes/high-poly/high-poly.mhclo'),('celles_h','eyebrows/eyebrow012/eyebrow012.mhclo'),('celles_d','eyebrows/eyebrow010/eyebrow010.mhclo'),('pestanyes','eyelashes/eyelashes02/eyelashes02.mhclo')):
        if nom.startswith('celles') and nom[-1]!=sexe: continue
        c=peca(f); We=np.zeros((len(c.V),len(B))); We[:,B.index('cap')]=1; R[nom.split('_')[0]]=ambuv(c.posa(V),We,c.F,c.T)
    for nom,f in CAB.items():
        c=peca(f'hair/{f}/{f}.mhclo'); P=c.posa(V)
        if nom=='mitja': # el serrell que tapava un ull s'aparta cap a la galta
            x,yy,z=((P-ulls)/u).T; w=ss(.62,.18,yy)*ss(-.75,-.35,z)*(x<.62); m=np.clip((x+.85)/1.3,0,1); P=P.copy(); P[:,0]+=(-(.74-.12*m)-x)*w*u; P[:,2]+=(np.minimum(z,-.30+.12*m)-z)*w*u
        Wh=np.zeros((len(P),len(B))); k=ss(cl+.55,cl-.9,P[:,1])*.75; Wh[:,B.index('cap')]=1-k; Wh[:,B.index('col3')]=k; R['cab_'+nom]=ambuv(P,Wh,c.F,c.T)
    # Màscares per a la barba i el cabell rapat: van en capes fines sobre la pell
    X,Y,Z=V[:,0]/u,(V[:,1]-ulls[1])/u,(V[:,2]-ulls[2])/u; ax=abs(X)
    linia=np.interp(Z,[-1.8,-1.3,-1.0,-.80,-.66,-.5,-.36,-.2,0,.2,.45],[-.62,-.58,-.44,-.02,.12,.02,-.22,.20,.44,.56,.60])+.10*np.clip(1-abs(X)/.35,0,1)*(Z>-.1)
    orella=ss(.52,.62,ax)*ss(.16,.06,Y)*ss(-.60,-.50,Y)*ss(-1.10,-1.0,Z)*ss(-.50,-.62,Z); closca=ss(-.05,.09,(Y-linia)-1.4*orella)
    bo_=(joint(V,'oris01____tail')+joint(V,'oris05____tail'))/2; my=(bo_[1]-ulls[1])/u
    galta=np.interp(ax,[0,.25,.45,.62,.80],[my+.20,my+.09,my+.12,my+.40,my+.80]); mb=np.minimum(galta-Y,np.minimum(Y-(my-.78),(.74+Z)+.12*(Y-my)))
    boca_=np.hypot(X/.27,(Y-my)/np.where(Y>my,.085,.098)); mbig=.075-np.hypot(np.maximum(ax-.19,0),(Y-(my+.125-.45*np.clip(ax-.10,0,1)))*1.15)
    ple=np.maximum(np.minimum(mb,(boca_-1)*.25),np.minimum(mbig,(boca_-1)*.3))-1.5*orella; ple=np.where((ax<.20)&(Y>my+.205),-1,ple); big=np.minimum(mbig,(boca_-1)*.3); per=np.minimum(np.minimum(.27-ax,ple),1)
    llavi=ss(1,.55,np.hypot(X/.27,(Y-my)/(.125-.05*np.clip(ax/.27,0,1))))*(Z>-.3)
    capa=mira('capa',lambda:[f for f,g in zip(FB,GB) if g=='body' and all((capw+collw)[v]>.75 for v,_ in f) and max(max(closca[v],ple[v]) for v,_ in f)>-.05])
    e=lambda m:ss(-.015,.10,m); R['pel']=ambuv(V,W,capa,UVA); i=R['pel']['v']; R['pel']['tint']=np.c_[closca,e(ple),e(big),e(per)][i]
    i=R['pell']['v']; R['pell']['tint']=np.c_[closca,e(ple),llavi,mira('so',lambda:0*X)][i]
    for s_ in 'LR':
        q=V[np.unique(np.array(quads(f'helper-{s_.lower()}-eye')))]; R['_ull'+s_]=dict(c=((q.max(0)+q.min(0))/2).tolist(),r=float((q.max(0)-q.min(0))[1]/2))
        a,b=joint(V,f'finger2-1.{s_}____head'),joint(V,f'finger5-1.{s_}____head'); c=sum(joint(V,f'finger{k}-2.{s_}____head')+joint(V,f'finger{k}-3.{s_}____tail') for k in(2,3,4,5))/8; R['_grip'+s_]=dict(c=c.tolist(),eix=((a-b)/np.linalg.norm(a-b)).tolist())
    R['_J']={b:Js[b].tolist() for b in B}; R['_y']=float(R['sabates']['P'][:,1].min()); return R
def codi(x):
    "Diferències entre veïns i bytes alts i baixos separats: el gzip hi troba molt més per comprimir"
    x=np.asarray(x).astype(np.int64); d=np.diff(x,axis=-1,prepend=0).astype('<i2') if x.min()<0 or x.max()<32768 else np.diff(x,axis=-1,prepend=0).astype('<i8').astype('<u2').astype('<i2')
    b=np.frombuffer(d.tobytes(),'u1'); return b[0::2].tobytes()+b[1::2].tobytes()
def escriu(nom,cap,bufs,dest):
    j=json.dumps(cap,separators=(',',':')).encode(); d=struct.pack('<I',len(j))+j+b''.join(bufs); g=gzip.compress(d,9,mtime=0); open(f'{dest}/{nom}.bin','wb').write(g); print(nom,len(d)//1024,len(g)//1024,'kB',[(p['n'],p['v']) for p in cap['parts']])
def part(k,vs,y0,gest):
    x=vs[0][k]; P=[r[k]['P']-[0,y0,0] for r in vs]; assert all(len(p)==len(P[0]) for p in P),k; n_=len(P[0]); assert n_<65536
    o=np.argsort(-x['W'],1)[:,:4]; w=np.take_along_axis(x['W'],o,1); w/=w.sum(1,keepdims=True); w8=np.round(w*255).astype(int); w8[:,0]+=255-w8.sum(1)
    q=[np.round(P[0]/U)]+[np.round((p-P[0])/U) for p in P[1:]]; assert max(abs(z).max() for z in q)<32767,k
    b=[codi(z.T.reshape(-1)) for z in q]
    if gest: b+=[codi(np.round((r[k]['P']-[0,y0,0]-P[0])/U).T.reshape(-1)) for r in gest]
    b+=[o.astype('u1').T.tobytes(),w8.astype('u1').T.tobytes(),codi(x['T'].reshape(-1)),codi(np.round(np.clip(x['uv'],0,1)*32767).T.reshape(-1)),codi(x['o'])]
    t='tint' in x
    if t: b.append(np.round(np.clip(x['tint'],0,1)*255).astype('u1').T.tobytes())
    return dict(n=k,v=n_,t=len(x['T']),**({'tint':1} if t else {}),**({'gest':len(gest)} if gest else {})),b
U=.0014
GEST=('pell','pel','pestanyes','celles')
def fes3(nom,sexe,extra,dest):
    SEC.clear(); SEL.clear(); vs=[figura3(sexe,m,p,extra) for m,p in(('avg','avg'),('avg','min'),('avg','max'),('max','avg'))]; a=vs[0]; y0=a['_y']
    cl=[(f'expression/units/caucasian/eye-{s}-closure.target',1) for s in('left','right')]; som=[('expression/units/caucasian/mouth-corner-puller.target',.75)]+[(f'expression/units/caucasian/eye-{s}-slit.target',.25) for s in('left','right')]
    gs=[figura3(sexe,'avg','avg',extra+x) for x in(cl,som)]; ms=[figura3(sexe,'avg','avg',extra,m) for m in MANS]
    def meta(r): q=lambda p:[round(p[0],4),round(p[1]-y0,4),round(p[2],4)]; return dict(j=[q(r['_J'][b]) for b in B],ulls=[dict(c=q(r['_ull'+s]['c']),r=round(r['_ull'+s]['r'],4)) for s in 'LR'],grip=[dict(c=q(r['_grip'+s]['c']),eix=[round(x,4) for x in r['_grip'+s]['eix']]) for s in 'LR'],cap={**{k:round(v,4) for k,v in r['_cap'].items() if k not in('ulls','alt')},'ulls':q(r['_cap']['ulls']),'alt':round(r['_cap']['alt']-y0,4)},botons=[q(b) for b in r['_botons']])
    base=dict(v=2,ossos=B,pare=[B.index(PARE[b]) if b in PARE else -1 for b in B],unitat=U)
    cap=dict(**base,meta=[meta(r) for r in vs],parts=[]); bufs=[]
    for k in [k for k in a if k[0]!='_']:
        d,b=part(k,vs,y0,{'pell':gs+ms,'guantL':ms}.get(k,gs if k in GEST else None))
        if k.startswith('cab_'): escriu(f"{nom}-{k[4:]}",dict(v=2,unitat=U,parts=[d]),b,dest)
        else: cap['parts'].append(d); bufs+=b
    escriu(nom,cap,bufs,dest)
if __name__=='__main__':
    dest=sys.argv[1]; os.makedirs(dest,exist_ok=True); lr=lambda f,k:[(f.format(s),k) for s in 'lr']
    comu=[('expression/units/caucasian/mouth-corner-puller.target',.25)]
    fes3('h','h',comu,dest); fes3('d','d',comu+lr('eyes/{}-eye-scale-incr.target',.35),dest)
