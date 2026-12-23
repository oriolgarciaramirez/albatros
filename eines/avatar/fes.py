"""Genera el cos de l'avatar a partir de la malla CC0 de MakeHuman: cos, roba, cabell, barba i esquelet reduït."""
from base import *
import sys
from scipy.spatial import ConvexHull
B=['arrel','col1','col2','col3','coll','cap']+[f'{b}.{s}' for s in 'LR' for b in('clav','bra','avant','canell','ma','cuixa','cama','peu','puntera')]
def redueix(k):
    s=k[-1] if k[-2:] in('.L','.R') else ''; n=k[:-2] if s else k
    for a,b in (('root','arrel'),('pelvis','arrel'),('spine05','col1'),('spine04','col1'),('spine03','col2'),('spine02','col2'),('breast','col3'),('spine01','col3')):
        if n==a: return b
    if n.startswith('neck'): return 'coll'
    for a,b in (('clavicle','clav'),('shoulder01','clav'),('upperarm','bra'),('lowerarm01','avant'),('lowerarm02','canell'),('wrist','ma'),('metacarpal','ma'),('finger','ma'),('upperleg','cuixa'),('lowerleg','cama'),('foot','peu'),('toe','puntera')):
        if n.startswith(a): return f'{b}.{s}'
    return 'cap'
PARE={'col1':'arrel','col2':'col1','col3':'col2','coll':'col3','cap':'coll'}
for s in 'LR': PARE.update({f'clav.{s}':'col3',f'bra.{s}':f'clav.{s}',f'avant.{s}':f'bra.{s}',f'canell.{s}':f'avant.{s}',f'ma.{s}':f'canell.{s}',f'cuixa.{s}':'arrel',f'cama.{s}':f'cuixa.{s}',f'peu.{s}':f'cama.{s}',f'puntera.{s}':f'peu.{s}'})
J={'arrel':'root____head','col1':'spine04____head','col2':'spine02____head','col3':'spine01____head','coll':'neck01____head','cap':'head____head'}
for s in 'LR': J.update({f'clav.{s}':f'clavicle.{s}____head',f'bra.{s}':f'upperarm01.{s}____head',f'avant.{s}':f'lowerarm01.{s}____head',f'canell.{s}':f'lowerarm02.{s}____head',f'ma.{s}':f'wrist.{s}____head',f'cuixa.{s}':f'upperleg01.{s}____head',f'cama.{s}':f'lowerleg01.{s}____head',f'peu.{s}':f'foot.{s}____head',f'puntera.{s}':f'toe2-1.{s}____head'})
n=len(V0); W=np.zeros((n,len(B)))
for k,l in WE.items():
    i=B.index(redueix(k))
    for v,w in l: W[v,i]+=w
from scipy.spatial import cKDTree
_b=np.unique(np.array([f for f,g in zip(F,G) if g=='body'])); _b=_b[W[_b].sum(1)>.5]; _s=np.where(W.sum(1)<.5)[0]
_d,_i=cKDTree(V0[_b]).query(V0[_s],k=4); _q=1/(_d+.02); W[_s]=(W[_b[_i]]*_q[...,None]).sum(1)/_q.sum(1)[:,None]
W/=W.sum(1,keepdims=True)
def rot(e,a):
    e=e/np.linalg.norm(e); K=np.array([[0,-e[2],e[1]],[e[2],0,-e[0]],[-e[1],e[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def dits(V,curl=(52,62,38),polze=(18,22,22),dit=(1,1,1,1),mans='LR',on=(.6,.3)):
    "Tanca els dits com si agafessin un pal. `dit`: quant es tanca cada un, de l'índex al menovell"
    V=V.copy()
    for s in mans:
        w=joint(V,f'wrist.{s}____head'); a=joint(V,f'finger2-1.{s}____head'); b=joint(V,f'finger5-1.{s}____head'); m=joint(V,f'finger3-1.{s}____head')
        pal=np.cross(a-w,b-w); pal/=np.linalg.norm(pal); 
        th=joint(V,f'finger1-3.{s}____head')
        if np.dot(pal,th-(a+b)/2)<0: pal=-pal
        for f in range(1,6):
            for k in (1,2,3):
                nom=f'finger{f}-{k}.{s}'; h=joint(V,nom+'____head'); t=joint(V,nom+'____tail'); d=(t-h)/np.linalg.norm(t-h)
                if f==1: ob=(a*on[0]+m*(1-on[0]))-h+pal*on[1] if k==1 or len(on)<3 else (b*.55+m*.45)+(w-a)*on[2]+pal*on[1]*.8-h; eix=np.cross(d,ob); ang=np.radians(polze[k-1])
                else:
                    # L'eix del dit és sempre el mateix: si es tornés a calcular, passats els noranta graus el dit es desdoblegaria
                    if k==1: eix1=np.cross(d,pal)
                    eix=eix1; ang=np.radians(curl[k-1]*dit[f-2])
                R=rot(eix,ang); q=np.zeros(n)
                for kk in range(k,4):
                    for v,x in WE[f'finger{f}-{kk}.{s}']: q[v]+=x
                q=q.clip(0,1)[:,None]; V2=(V-h)@R.T+h; M=V*(1-q)+V2*q
                # les juntes auxiliars també giren
                for kk in range(k,4):
                    for e in ('head','tail'):
                        for v in SK['joints'].get(f'finger{f}-{kk}.{s}____{e}',[]): M[v]=V2[v]
                if k: 
                    for v in SK['joints'][nom+'____head']: M[v]=V[v]
                V=M
    return V
def veins(fs):
    N={}
    for f in fs:
        for a,b in zip(f,f[1:]+f[:1]): N.setdefault(a,set()).add(b); N.setdefault(b,set()).add(a)
    return N
def suavitza(P,N,it,k=.5,fix=()):
    ids=np.array(list(N)); mx=max(len(x) for x in N.values()); I=np.array([list(N[i])+[i]*(mx-len(N[i])) for i in ids]); c=np.array([len(N[i]) for i in ids])[:,None]
    fx=np.isin(ids,list(fix)); P=P.copy()
    for _ in range(it):
        s=P[I].sum(1)-P[ids]*(mx-c); m=P[ids]*(1-k)+k*s/c; m[fx]=P[ids][fx]; P[ids]=m
    return P
def normals(P,fs):
    N=np.zeros_like(P); f=np.array(fs)
    c=np.cross(P[f[:,2]]-P[f[:,0]],P[f[:,3]]-P[f[:,1]]) if f.shape[1]==4 else np.cross(P[f[:,1]]-P[f[:,0]],P[f[:,2]]-P[f[:,0]])
    for k in range(f.shape[1]): np.add.at(N,f[:,k],c)
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]
def vores(fs):
    "Bucles de vora, ordenats"
    E={}
    for f in fs:
        for a,b in zip(f,f[1:]+f[:1]): E[(a,b)]=1
    nx={a:b for a,b in E if (b,a) not in E}; L=[]
    while nx:
        a=next(iter(nx)); l=[a]; b=nx.pop(a)
        while b in nx and b!=l[0]: l.append(b); b=nx.pop(b)
        L.append(l)
    return L
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
class Malla:
    def __init__(s): s.p=[];s.w=[];s.f=[];s.n=0
    def posa(s,P,W,F):
        s.p.append(np.asarray(P,float)); s.w.append(np.asarray(W,float)); s.f+=[[i+s.n for i in f] for f in F]; s.n+=len(P)
    def fi(s):
        P=np.concatenate(s.p); W=np.concatenate(s.w); T=[t for f in s.f for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])[:len(f)-2]]; return P,W,np.array(T)
def subdivideix(P,W,T):
    "Un nivell de subdivisió que arrodoneix amb les normals. Les vores queden on són, perquè no s'hi obrin escletxes"
    N=normals(P,T.tolist()); E={}; m=[]
    for a,b in np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]): k=(min(a,b),max(a,b)); E[k]=E.get(k,0)+1
    # punts repetits al mateix lloc: normal comuna
    _,inv=np.unique(np.round(P,4),axis=0,return_inverse=True); inv=inv.ravel(); S=np.zeros((inv.max()+1,3)); np.add.at(S,inv,N)
    ks=list(E); I=np.array(ks); a,b=P[I[:,0]],P[I[:,1]]; na,nb=N[I[:,0]],N[I[:,1]]; dins=np.array([E[k]>1 for k in ks])[:,None]
    q=(a+b)/2-(((b-a)*na).sum(1)[:,None]*na+((a-b)*nb).sum(1)[:,None]*nb)/8*dins; ix={k:len(P)+i for i,k in enumerate(ks)}
    # Vores: corba de quatre punts, igual per als dos trossos que comparteixen la vora
    vb={}
    for k in ks:
        if E[k]==1: vb.setdefault(k[0],[]).append(k[1]); vb.setdefault(k[1],[]).append(k[0])
    for i,(x,y) in enumerate(ks):
        if E[(x,y)]==1 and len(vb[x])==2 and len(vb[y])==2:
            p_=[z for z in vb[x] if z!=y]; n_=[z for z in vb[y] if z!=x]
            if len(p_)==1 and len(n_)==1: q[i]=(9*(P[x]+P[y])-P[p_[0]]-P[n_[0]])/16
    g=lambda x,y:ix[(min(x,y),max(x,y))]
    F2=[]
    for x,y,z in T: u,v,w=g(x,y),g(y,z),g(z,x); F2+=[[x,u,w],[u,y,v],[w,v,z],[u,v,w]]
    return np.r_[P,q],np.r_[W,(W[I[:,0]]+W[I[:,1]])/2],np.array(F2)
def tros(P,W,fs):
    u=np.unique(np.array(fs)); m={v:i for i,v in enumerate(u)}; return P[u],W[u],[[m[x] for x in f] for f in fs]
def gruix(M,P,Wt,fs,N,g):
    "Doblega la vora cap endins perquè la roba tingui gruix"
    for l in vores(fs):
        a=P[l]; b=a-N[l]*g; c=b-(N[l]*g*.2); k=len(l); 
        M.posa(np.r_[a,b],np.r_[Wt[l],Wt[l]],[[(i+1)%k,i,i+k,(i+1)%k+k] for i in range(k)])
body=quads('body'); tig=quads('helper-tights')
wc=lambda *b:sum(W[:,B.index(x)] for x in b)
brac=wc('bra.L','bra.R','avant.L','avant.R','canell.L','canell.R','ma.L','ma.R'); avant=wc('avant.L','avant.R','canell.L','canell.R','ma.L','ma.R'); ma=wc('ma.L','ma.R'); cama=wc('cuixa.L','cuixa.R','cama.L','cama.R','peu.L','peu.R','puntera.L','puntera.R'); capw=wc('cap'); collw=wc('coll')
SEL={}
def sel(k,f):
    if k not in SEL: SEL[k]=f()
    return SEL[k]
def caricatura(V,Js):
    "Proporcions de figura de col·lecció: cap gran, cames curtes i mans i peus amb més presència"
    h=Js['arrel'][1]; Y=V[:,1].copy()
    def esc(P,wcap,wma,wpeu,wb,ref):
        P=P.copy(); P[:,1]=np.where(P[:,1]<h,h+(P[:,1]-h)*.74,P[:,1])
        return P
    P=esc(V,0,0,0,0,0); Jn={k:esc(v[None],0,0,0,0,0)[0] for k,v in Js.items()}
    for a_,b_,g_ in [(f'{x}.{s}',f'{y_}.{s}',z_) for s in 'LR' for x,y_,z_ in (('bra','avant',1.12),('avant','ma',1.22),('cuixa','cama',1.06),('cama','peu',1.16))]:
        A_,D_=Jn[a_],Jn[b_]-Jn[a_]; q_=wc(a_,*( [f'canell.{a_[-1]}'] if a_[0]=='a' else []))[:,None]; ax_=A_+np.outer(((P-A_)@D_)/(D_@D_),D_); P=P+(P-ax_)*(g_-1)*q_
    for s in 'LR':
        k=W[:,B.index(f'ma.{s}')][:,None]; c=Jn[f'ma.{s}']; P=P*(1-k)+(c+(P-c)*1.22)*k
        k=(W[:,B.index(f'peu.{s}')]+W[:,B.index(f'puntera.{s}')])[:,None]; c=Jn[f'peu.{s}']; P=P*(1-k)+(c+(P-c)*[1.22,1.1,1.15])*k; Jn[f'puntera.{s}']=c+(Jn[f'puntera.{s}']-c)*[1.22,1.1,1.15]
    k=(capw+.45*collw)[:,None]; c=Jn['coll']+[0,.15,0]; P=P*(1-k)+(c+(P-c)*1.56)*k; Jn['cap']=c+(Jn['cap']-c)*1.56
    # els ajudants de cabell i ulls no tenen pes propi exacte: van amb el cap
    return P,Jn
def coll_drapat(R,cl,cz):
    "Coll que segueix la superfície del polo i del clatell: es busca el perfil per a cada angle i s'hi estén l'ala a sobre"
    P1,_,T1=R['polo']; P2,_,T2=R['pell']; tri_=np.concatenate([P1[T1],P2[T2]]); c_=tri_.mean(1); tri_=tri_[(c_[:,1]>cl-1.7)&(c_[:,1]<cl+1.1)&(np.hypot(c_[:,0],c_[:,2]-cz)<3)]
    K=72; NY=54; g0=np.radians(3.5); th=np.linspace(np.pi/2+g0,np.pi/2+2*np.pi-g0,K); ys=np.linspace(cl+.75,cl-1.35,NY)
    a,e1,e2=tri_[:,0],tri_[:,1]-tri_[:,0],tri_[:,2]-tri_[:,0]; Rd=np.zeros((K,NY))
    for i,t_ in enumerate(th):
        d=np.array([np.cos(t_),0,np.sin(t_)]); h=np.cross(np.broadcast_to(d,e2.shape),e2); de=(e1*h).sum(1); ok=abs(de)>1e-9; f=np.where(ok,1/np.where(ok,de,1),0)
        for j,y_ in enumerate(ys):
            s=np.array([0,y_,cz])-a; u=f*(s*h).sum(1); q=np.cross(s,e1); v=f*(q@d); w=f*(e2*q).sum(1); m=ok&(u>=-1e-4)&(v>=-1e-4)&(u+v<=1.0002)&(w>.1)&(w<3); Rd[i,j]=w[m].max() if m.any() else np.nan
        x=np.isnan(Rd[i]); Rd[i,x]=np.interp(np.where(x)[0],np.where(~x)[0],Rd[i,~x])
    for _ in range(4): Rd[1:-1]=(Rd[:-2]+2*Rd[1:-1]+Rd[2:])/4; Rd[:,1:-1]=(Rd[:,:-2]+2*Rd[:,1:-1]+Rd[:,2:])/4
    an=np.degrees(th)-90; dv=np.minimum(an,360-an) # 0 al davant, 180 al clatell
    dalt=cl+np.interp(dv,[0,25,60,110,180],[-.02,.06,.24,.36,.40]); L_=.50+.40*np.exp(-(dv/30)**2); Q=[]
    for s_,of,pu in ((-.10,.02,0),(-.02,.03,0),(0,.07,.035),(.06,.13,.02),(.30,.15,0),(.65,.13,0),(1,.10,0),(1,.03,0),(.5,.03,0)):
        for i in range(K):
            r_=Rd[i]; y0=dalt[i]; yy=np.linspace(y0,ys[-1],90); rr_=np.interp(-yy,-ys,r_); se=np.r_[0,np.cumsum(np.hypot(np.diff(yy),np.diff(rr_)))]
            s=max(s_,0)*L_[i]; y_=np.interp(s,se,yy); q_=np.interp(s,se,rr_); k=min(88,max(1,int(np.searchsorted(se,s)))); tx,ty=rr_[k+1]-rr_[k-1],yy[k+1]-yy[k-1]; l=np.hypot(tx,ty); nx,ny_=-ty/l,tx/l
            if s_<0: y_=y0+s_*3; q_=np.interp(-y_,-ys,r_); nx,ny_=1,0
            # les puntes s'obren cap als costats
            ob=np.radians(13)*max(s_,0)*np.exp(-(dv[i]/16)**2)*(1 if an[i]<180 else -1); t_=th[i]+ob; q_+=nx*of; Q.append([np.cos(t_)*q_,y_+ny_*of+pu,cz+np.sin(t_)*q_])
    n_=9; return np.array(Q),[[a_*K+i+1,a_*K+i,(a_+1)*K+i,(a_+1)*K+i+1] for a_ in range(n_-1) for i in range(K-1)]
def figura(sexe,mus='avg',pes='avg',estil='B',extra=()):
    V=cos(sexe,mus,pes,extra=extra); V=dits(V)
    Js={b:joint(V,J[b]) for b in B}
    if estil=='A':
        V,Js=caricatura(V,Js)
        # Cara de figura: sense plecs ni bosses. Es respecten les parpelles, les orelles i una mica els llavis
        fc=sel('cara',lambda:[f for f in body if all(capw[f]>.75)]); idc=np.unique(np.array(fc)); eu=[]
        for s in 'lr':
            e=np.unique(np.array(quads(f'helper-{s}-eye'))); c=(V[e].max(0)+V[e].min(0))/2; eu.append((c,(V[e].max(0)-V[e].min(0))[1]/2))
        ub=(V[idc,1].max()-eu[0][0][1]); boca=(joint(V,'oris01____tail')+joint(V,'oris05____tail'))/2; dv_=V[idc,2]>eu[0][0][2]-1.0*ub
        x_=abs(V[idc,0])/ub; y_=(V[idc,1]-eu[0][0][1])/ub; q_=np.min([np.hypot((V[idc,0]-c[0])/(rr_*1.40),(V[idc,1]-c[1])/(rr_*1.02)) for c,rr_ in eu],0)
        lb=np.hypot((V[idc,0]-boca[0])/(.27*ub),(V[idc,1]-boca[1])/(.10*ub)); by=(boca[1]-eu[0][0][1])/ub
        galta=ss(.98,1.10,q_)*ss(.10,.02,y_)*ss(by-.30,by-.12,y_)*ss(.15,.24,x_)*ss(.78,.64,x_)*ss(.95,1.35,lb)*dv_
        S_=V
        for _ in range(14): S_=suavitza(S_,veins(fc),1,.6); S_=suavitza(S_,veins(fc),1,-.62)
        V=V.copy(); V[idc]=V[idc]*(1-galta[:,None])+S_[idc]*galta[:,None]
    R={}
    def t_bra(P): # posició al llarg del braç, 0 a l'espatlla i 1 al colze
        o=np.zeros(len(P))
        for s in 'LR':
            a,b=Js[f'bra.{s}'],Js[f'avant.{s}']; d=b-a; c=((P-a)@d)/(d@d); m=(P[:,0]>0)==(s=='L'); o[m]=c[m]
        return o
    # Pell: cap, coll, braços i mans. La resta queda sota la roba
    tb=t_bra(V); bw=brac>.5
    cl=Js['coll'][1]
    keep=lambda f:(all((capw+collw)[f]>.3) or all(V[f,1]>cl-.30-.75*(V[f,2]>Js['coll'][2]+.2)) and all(~bw[f]) and all(abs(V[f,0])<.95)) or (all(bw[f]) and all(tb[f]>.3))
    M=Malla(); pell=sel('pell',lambda:[f for f in body if keep(f)]); M.posa(*tros(V,W,pell)); R['pell']=M.fi()
    # Guant: mans amb una mica de gruix
    Nb=normals(V,body)
    for s,k in(('L',1),('R',-1)):
        g=sel('g'+s,lambda:[f for f in body if all(ma[f]>.55) and all(V[f,0]*k>0)]); M=Malla(); P=V+Nb*.035; M.posa(*tros(P,W,g)); gruix(M,P,W,g,Nb,.05); R['guant'+s]=M.fi()
    # Polo
    Tn=veins(tig); S=suavitza(V,Tn,10,.5); N=normals(S,tig); tbS=t_bra(S)
    cin=Js['arrel'][1]+.62 # cintura
    P=S.copy(); y=S[:,1]
    tors=1-ss(.2,.8,brac)
    P+=N*(.10+.10*tors*ss(cin+1.6,cin+.5,y)*ss(cin-.15,cin+.35,y)+(1-tors)*(.10+.16*ss(.15,.55,tbS)))[:,None]
    hy=cin-.1; ny=cl+.03
    pf=sel('polo',lambda:[f for f in tig if all((y[f]>hy-.2)|(brac[f]>.6)) and all((brac[f]<.6)|(tbS[f]<.62)) and all(cama[f]<.6) and np.mean(S[f,1]-(.42*(S[f,2]-Js['coll'][2])*-1))<ny+.05])
    # vora de la màniga recta
    v=np.unique(np.array(pf))
    for s in 'LR':
        a,b=Js[f'bra.{s}'],Js[f'avant.{s}']; d=(b-a)
        for l in vores(pf):
            if np.mean(brac[l])>.6 and (P[l,0].mean()>0)==(s=='L'): t=((P[l]-a)@d)/(d@d); P[l]+=np.outer(t.mean()-t,d); ce=P[l].mean(0); P[l]=ce+(P[l]-ce)*1.04
    N2=normals(P,pf); M=Malla(); M.posa(*tros(P,W,pf)); gruix(M,P,W,pf,N2,.09); R['polo']=M.fi()
    # Coll del polo, a partir de la secció del coll del cos
    bn=sel('bn',lambda:np.unique(np.array([f for f in body if all(~bw[f])]))); K=60; th=np.linspace(0,2*np.pi,K+1)[:-1]+np.pi/2+np.pi/K
    def sec(y0,h=.16):
        q=V[[v for v in bn[abs(V[bn,1]-y0)<h] if estil=='B' or capw[v]<.25]]; c=np.array([0,(q[:,2].max()+q[:,2].min())/2]); a=np.arctan2(q[:,2]-c[1],q[:,0]); d=np.hypot(q[:,0],q[:,2]-c[1]); rr=np.array([np.max(np.r_[d[abs((a-x+np.pi)%(2*np.pi)-np.pi)<.16],.3]) for x in th])
        for _ in range(5): rr=(np.roll(rr,1)+2*rr+np.roll(rr,-1))/4
        return c,rr
    c,rr=sec(cl+(.42 if estil=='B' else .22)); fr=np.sin(th); f0=ss(.2,1,fr); y0=cl+.36-.40*f0-.10*ss(.0,-1,fr); cz=c[1]+.12*f0
    def an(dr,dy,fdy=0,fdz=0): e=rr*(1-.30*f0)+dr*(1-.35*f0); return np.c_[np.cos(th)*e,y0+dy+fdy*f0,cz+np.sin(th)*e+fdz*f0]
    anells=[an(.10,-.45,.0,.10),an(.07,-.05,0,.02),an(.09,.06,0,.02),an(.17,.04,0,.05),an(.27,-.12,-.02,.10),an(.36,-.30,-.16,.16),an(.33,-.31,-.16,.14)]
    Q=np.concatenate(anells); F2=[[a*K+(i+1)%K,a*K+i,(a+1)*K+i,(a+1)*K+(i+1)%K] for a in range(len(anells)-1) for i in range(K) if i!=K-1]
    # Punxes del coll: les dues vores del davant s'obren
    for a in range(len(anells)):
        for i in range(K):
            g=min(i+.5,K-i-.5); k_=np.exp(-(g/2.2)**2)*(1 if a<3 else 1.5+.4*(a-3)); Q[a*K+i,0]+=np.sign(np.cos(th[i]))*.11*k_; 
            if a>=4: Q[a*K+i,1]-=.16*np.exp(-(g/3.5)**2)
    if estil=='A': Q,F2=coll_drapat(R,cl,cz.mean() if np.ndim(cz) else cz)
    Lw=np.zeros((len(Q),len(B))); Lw[:,B.index('col3')]=.75; Lw[:,B.index('coll')]=.25
    M=Malla(); M.posa(Q,Lw,F2); R['coll']=M.fi()
    # Tapeta amb botons
    zt=lambda y_:np.interp(y_,*(lambda q:(q[np.argsort(q[:,1]),1],np.maximum.accumulate(q[np.argsort(q[:,1]),2][::-1])[::-1]))(P[np.unique(np.array(pf))][abs(P[np.unique(np.array(pf)),0])<.3]))
    ys=np.linspace(y0.min()-.05,y0.min()-1.35,8); R['_botons']=[[0,float(y_),float(zt(y_)+.10)] for y_ in (ys[2],ys[5])]
    # Pantalons
    y=S[:,1]; Pp=S.copy(); off=np.full(n,.13)
    tur=Js['peu.L'][1]
    for s,k in(('L',1),('R',-1)):
        h,g,t=Js[f'cuixa.{s}'],Js[f'cama.{s}'],Js[f'peu.{s}']; m=S[:,0]*k>0.0
        a=np.where((S[:,1]>g[1])[:,None],h+(g-h)*(((S[:,1]-h[1])/(g[1]-h[1]))[:,None]),g+(t-g)*(((S[:,1]-g[1])/(t[1]-g[1]))[:,None]))
        d=(S-a)*[1,0,1]; rr=np.linalg.norm(d,axis=1); prof=np.interp(-S[:,1],[-h[1],-(h[1]*.5+g[1]*.5),-g[1],-(g[1]*.5+t[1]*.5),-t[1]],[0,.92,.80,.76,.70])*(1.12 if pes=='max' else 1)
        nou=np.maximum(rr+.14,prof*(.55+.45*np.minimum(rr/np.maximum(prof,.01),1.2)/1.0)); q=ss(h[1]-.6,h[1]-2.2,S[:,1])*m; dd=d/np.maximum(rr,1e-6)[:,None]
        Pp=np.where((m&(q>0))[:,None],S+N*(.13*(1-q))[:,None]+dd*((nou-rr)*q)[:,None],np.where(m[:,None],S+N*.13,Pp))
    pf=sel('pant',lambda:[f for f in tig if all(cama[f]+wc('arrel','col1')[f]>.5) and all(y[f]<cin+.28) and all(y[f]>tur-.30) and all(brac[f]<.3)])
    Pp=suavitza(Pp,veins(pf),3,.4,fix=[v for l in vores(pf) for v in l])
    for l in vores(pf):
        if Pp[l,1].mean()<tur+1: Pp[l,1]=Pp[l,1]*.2+.8*(tur-.18)+.1*np.clip(-(Pp[l,2]-Pp[l,2].mean()),-1,1)*.6
        else: Pp[l,1]=Pp[l,1]*.3+.7*(cin+.2)
    N3=normals(Pp,pf); M=Malla(); M.posa(*tros(Pp,W,pf)); gruix(M,Pp,W,pf,N3,.07); R['pantalo']=M.fi()
    # Cinturó
    l=[l for l in vores(pf) if Pp[l,1].mean()>cin-.5][0]; c=Pp[l].mean(0); q=Pp[l]; an=np.arctan2(q[:,2]-c[2],q[:,0]-c[0]); th=np.linspace(-np.pi,np.pi,49)[:-1]; o=np.argsort(an); rad=np.interp(th,an[o],np.hypot(q[o,0]-c[0],q[o,2]-c[2]),period=2*np.pi); wb=np.zeros(len(B)); wb[B.index('arrel')]=.7; wb[B.index('col1')]=.3
    A=[]; 
    for dr,dy in((-.02,-.02),(.05,0),(.05,-.30),(-.02,-.32)): A.append(np.c_[c[0]+np.cos(th)*(rad+dr),np.full(48,c[1]+.03+dy),c[2]+np.sin(th)*(rad+dr)])
    M=Malla(); M.posa(np.concatenate(A),np.tile(wb,(192,1)),[[a*48+(i+1)%48,a*48+i,(a+1)*48+i,(a+1)*48+(i+1)%48][::1] for a in range(3) for i in range(48)]); R['cinturo']=M.fi()
    i=np.argmin(abs(th-np.pi/2)); R['_sivella']=[c[0],c[1]-.12,c[2]+rad[i]+.05]
    # Sabates
    for s,k in(('L',1),('R',-1)):
        g=sel('sab'+s,lambda:[f for f in tig if all(S[f,0]*k>0) and all(S[f,1]<tur+.12)]); N4=normals(V,tig); P=suavitza(V,veins(g),14,.5)
        P=P+N4*.10; ymin=V[np.unique(np.array(g)),1].min(); P[:,1]=np.maximum(P[:,1],ymin+.02)
        M=Malla(); M.posa(*tros(P,W,g)); gruix(M,P,W,g,N4,.12); R['sabata'+s]=M.fi()
        q=P[np.unique(np.array(g))]; q=q[q[:,1]<ymin+.7][:,[0,2]]; h=q[ConvexHull(q).vertices]; c=h.mean(0)
        th=np.linspace(-np.pi,np.pi,41)[:-1]; a=np.arctan2(h[:,1]-c[1],h[:,0]-c[0]); o=np.argsort(a); rad=np.interp(th,a[o],np.hypot(*(h-c)[o].T),period=2*np.pi)
        for _ in range(3): rad=(np.roll(rad,1)+2*rad+np.roll(rad,-1))/4
        A=[]
        for dr,dy in((-.12,.14),(.0,.16),(.05,.10),(.04,-.12),(-.03,-.16),(-3,-.16)): rr=np.maximum(rad+dr,0); A.append(np.c_[c[0]+np.cos(th)*rr,np.full(40,ymin+dy),c[1]+np.sin(th)*rr])
        wp=np.zeros((240,len(B))); Q=np.concatenate(A); f1=ss(Js[f'puntera.{s}'][2]-.35,Js[f'puntera.{s}'][2]+.35,Q[:,2]); wp[:,B.index(f'peu.{s}')]=1-f1; wp[:,B.index(f'puntera.{s}')]=f1
        M=Malla(); M.posa(Q,wp,[[a*40+(i+1)%40,a*40+i,(a+1)*40+i,(a+1)*40+(i+1)%40] for a in range(5) for i in range(40)]); R['sola'+s]=M.fi()
    # Cap: cabell, barba i celles surten de la mateixa pell
    hc=Js['cap']; ulls=(joint(V,'eye.L____head')+joint(V,'eye.R____head'))/2; dt=V[np.unique(np.array([f for f in body if all(capw[f]>.95)]))]; alt=dt[:,1].max(); darr=dt[:,2].min(); dav=dt[:,2].max(); u=(alt-ulls[1]) # mida de referència: ulls a coroneta
    X,Y,Z=V[:,0]/u,(V[:,1]-ulls[1])/u,(V[:,2]-ulls[2])/u
    orel=[f for f in body if 1]
    # línia del cabell segons com d'endavant és el punt
    linia=np.interp(Z,[-1.8,-1.3,-1.0,-.80,-.66,-.5,-.36,-.2,0,.2,.45],[-.50,-.46,-.34,-.02,.12,.08,-.16,.20,.42,.54,.58] if estil=='B' else [-.36,-.33,-.24,.04,.16,.14,.10,.24,.42,.54,.58])+.12*np.clip(1-abs(X)/.35,0,1)*(Z>-.1)-.05*np.clip(1-abs(abs(X)-.45)/.2,0,1)*(Z>-.1)
    orella=ss(.60,.66,abs(X))*ss(.16,.10,Y)*ss(-.60,-.52,Y)*ss(-1.06,-1.0,Z)*ss(-.56,-.62,Z)
    masc=(Y-linia)-2*orella
    if estil=='A':
        orella=ss(.52,.68,abs(X))*ss(.20,.04,Y)*ss(-.66,-.46,Y)*ss(-1.12,-.96,Z)*ss(-.50,-.66,Z); masc=(Y-linia)-1.4*orella
        ms=np.c_[masc,masc*0,masc*0]; masc=suavitza(ms,veins([f for f in body if all(capw[f]>.6)]),3,.6)[:,0]
    cab=sel('cab',lambda:[f for f in body if all(capw[f]>.6) and np.max(masc[f])>-.12])
    Nh=normals(V,body); Ns=suavitza(Nh,veins(cab),6,.6); Ns/=np.maximum(np.linalg.norm(Ns,axis=1),1e-6)[:,None]
    R['_cap']=dict(ulls=ulls.tolist(),u=float(u),alt=float(alt),darrere=float(darr),davant=float(dav),amp=float(abs(dt[:,0]).max()))
    puja=ss(0,.35,masc)
    def cabell(nom,g,vegades=3):
        e=np.where(masc>0,np.minimum(g,.012+masc*.75),-.05*ss(0,-.1,masc)-.01); P=V+Ns*(e*u)[:,None]; P2=suavitza(P,veins(cab),vegades,.4); k=ss(.05,.25,masc)[:,None]; P=P*(1-k)+P2*k; M=Malla(); M.posa(*tros(P,W,cab)); R[nom]=M.fi()
    top=ss(.35,.9,Y)
    cabell('cab_rapat',.012+.02*puja)
    cabell('cab_curt',.03+.075*puja+.05*top)
    ones=.5+.5*np.sin(X*16+3*np.sin(Z*5))
    cabell('cab_pentinat',.03+.09*puja+.17*top*ss(-.55,.1,Z)*(1-.45*ss(-.1,-.5,X))+.06*top+.012*ones*puja)
    rng=np.random.default_rng(3); ce=rng.normal(size=(170,3)); 
    ph=np.c_[X,Y,Z]; bo=np.zeros(n)
    for a in ce*[.8,.6,.8]+[0,.35,-.55]: bo=np.maximum(bo,np.exp(-((ph-a)**2).sum(1)/.012))
    if estil=='A':
        rg=np.random.default_rng(5); ce=rg.normal(size=(420,3)); ce/=np.linalg.norm(ce,axis=1)[:,None]; di=np.c_[X,Y-.1,Z+.35]; di/=np.maximum(np.linalg.norm(di,axis=1),1e-6)[:,None]
        dd,_=cKDTree(ce).query(di); bo=np.sqrt(np.clip(1-(dd/.16)**2,0,1)); cabell('cab_arrissat',.05+.12*puja+.07*top+.085*bo*puja,1)
    else: cabell('cab_arrissat',.05+.13*puja+.06*top+.07*bo*puja)
    # Cabell llarg i cua: base curta més una peça pròpia que cau per darrere
    base_=np.where(masc>0,np.minimum(.05+.06*puja+.05*top,.012+masc*.75),-.05*ss(0,-.1,masc)-.01); Pb=V+Ns*(base_*u)[:,None]; Pb2=suavitza(Pb,veins(cab),3,.4); kk=ss(.05,.25,masc)[:,None]; Pb=Pb*(1-kk)+Pb2*kk
    cz_=(dav+darr)/2-.05*u; rz_=(dav-darr)/2+.02*u; rx_=.74*u; nu,nv=40,22; Q=[]
    for g_ in (0,1):
        for b_ in range(nv+1):
            v_=b_/nv; y_=(ulls[1]+.42*u)*(1-v_)+(cl-1.05)*v_; ob_=np.radians(np.interp(v_,[0,.25,.55,1],[96,86,74,62]))
            esc_=np.interp(v_,[0,.15,.35,.55,.75,1],[.92,1.03,1.06,1.04,1.10,1.06])
            for a_ in range(nu+1):
                w_=a_/nu*2-1; t_=w_*ob_; on_=1+.018*np.sin(w_*23+v_*3)*(.3+v_); m_=np.sqrt(max(0,1-abs(w_)**8)); gr=(.10*m_ if g_==0 else -.02)*u*(1-.5*v_)
                Q.append([np.sin(t_)*(rx_*esc_*on_+gr),y_+.05*u*np.cos(w_*9)*v_*(v_>.95),cz_-np.cos(t_)*(rz_*esc_*on_*(1-.10*ss(.35,.7,v_)+.16*ss(.75,1,v_))+gr)])
    Q=np.array(Q); k1=(nu+1)*(nv+1); F2=[]
    for g_ in (0,1):
        for b_ in range(nv):
            for a_ in range(nu): p_=g_*k1+b_*(nu+1)+a_; q_=[p_,p_+1,p_+nu+2,p_+nu+1]; F2.append(q_[::-1] if g_==0 else q_)
    for a_ in range(nu): p_=nv*(nu+1)+a_; F2.append([p_,p_+k1,p_+k1+1,p_+1])
    for b_ in range(nv):
        for a_ in (0,nu): p_=b_*(nu+1)+a_; q_=[p_,p_+nu+1,p_+nu+1+k1,p_+k1]; F2.append(q_ if a_ else q_[::-1])
    Wh=np.zeros((len(Q),len(B))); q=ss(cl+.7,cl-.6,Q[:,1])*.6; Wh[:,B.index('cap')]=1-q; Wh[:,B.index('col3')]=q
    M=Malla(); M.posa(*tros(Pb,W,cab)); R['cab_base']=M.fi(); M=Malla(); M.posa(Q,Wh,F2); R['cab_llarg']=M.fi()
    Q=[]; F2=[]; o_=np.array([0,ulls[1]+.22*u,darr+.02*u]); nv=18; nu=14
    for b_ in range(nv+1):
        v_=b_/nv; c_=o_+np.array([0,.10*u*np.sin(v_*np.pi*.5)*(1-v_)*2-1.75*u*v_**1.5,-u*(.42*np.sin(min(1,v_*1.6)*np.pi/2)-.12*v_)]); r_=u*np.interp(v_,[0,.05,.12,.35,.7,1],[.10,.13,.17,.21,.15,.01])
        for a_ in range(nu): t_=a_/nu*2*np.pi; Q.append(c_+[np.cos(t_)*r_*1.05,np.sin(t_)*r_*.5,np.sin(t_)*r_*.9])
    for b_ in range(nv):
        for a_ in range(nu): F2.append([b_*nu+a_,b_*nu+(a_+1)%nu,(b_+1)*nu+(a_+1)%nu,(b_+1)*nu+a_])
    Q=np.array(Q); Wh=np.zeros((len(Q),len(B))); Wh[:,B.index('cap')]=1; M=Malla(); M.posa(Q,Wh,F2); R['cab_cua']=M.fi()
    # Barba: closca que s'enfonsa a la pell fora de la màscara, i així la vora surt neta
    oris=joint(V,'oris05____tail') if 'oris05____tail' in SK['joints'] else joint(V,'jaw____tail')
    bo_=(joint(V,'oris01____tail')+joint(V,'oris05____tail'))/2; my=(bo_[1]-ulls[1])/u; ax=abs(X)
    llavi=ss(1,.55,np.hypot(X/.27,(Y-my)/(.125-.05*np.clip(ax/.27,0,1))))*(Z>-.3)
    galta=np.interp(ax,[0,.25,.45,.62,.80],[my+.20,my+.10,my+.12,my+.42,my+(1.0 if estil=='B' else .62)])
    mb=np.minimum(galta-Y,np.minimum(Y-(my-1.0),(.74+Z)+.12*(Y-my)))
    boca_=np.hypot(X/.30,(Y-my)/np.where(Y>my,.095,.108))
    mbig=.075-np.hypot(np.maximum(ax-.20,0)*1.0,(Y-(my+.135-.45*np.clip(ax-.10,0,1)))*1.15)
    fb=sel('fb',lambda:[f for f in body if all((capw+collw)[f]>.9) and np.mean(Y[f])<my+1.15 and np.mean(Y[f])>my-1.25 and np.mean(Z[f])>-1.0])
    Nb2=suavitza(Nh,veins(fb),3,.5); Nb2/=np.maximum(np.linalg.norm(Nb2,axis=1),1e-6)[:,None]
    def barba(nom,m,g):
        e=np.where(m>0,np.minimum(g,.008+m*.5),-.03*ss(0,-.06,m)-.004); fs=sel(nom,lambda:[f for f in fb if np.max(m[f])>-.08]); P=V+Nb2*(e*u)[:,None]; M=Malla(); M.posa(*tros(P,W,fs)); R[nom]=M.fi()
    mple=np.maximum(np.minimum(mb,(boca_-1)*.25),np.minimum(mbig,(boca_-1)*.3))-1.5*orella; mple=np.where((ax<.24)&(Y>my+.215),-1,mple)
    barba('barba_curta',mple,.030); barba('barba_plena',mple,.030+.13*ss(my+.15,my-.45,Y)*ss(-.6,-.1,Z)); barba('barba_bigoti',np.minimum(mbig,(boca_-1)*.3),.045)
    barba('barba_perilla',np.minimum(np.minimum(.30-ax,mple),1),.055)
    from scipy.interpolate import griddata
    dv=[v for v in np.unique(np.array(fb+cab+[f for f in body if all(capw[f]>.9)])) if Nh[v,2]>.1 and Y[v]>-.1 and Y[v]<.7]
    Q=[];F2=[]
    for s_ in (1,-1):
        o=len(Q)
        for i_ in range(15):
            t_=i_/14; x_=s_*(.13+.44*t_); yc=.235+.075*np.sin(np.pi*min(1,t_*1.25)*.62)-.075*max(0,t_-.55)/.45; hh_=(.062 if estil=='A' else .046)*(1-t_**2.2)**.6*(.35+.65*min(1,t_*4)**.7)+.003
            for j_ in range(5):
                k_=j_/4*2-1; Q.append([x_,yc+k_*hh_,1-k_*k_])
        for i_ in range(14):
            for j_ in range(4): a=o+i_*5+j_; q=[a,a+5,a+6,a+1]; F2.append(q if s_>0 else q[::-1])
    Q=np.array(Q); z=griddata(np.c_[X,Y][dv],Z[dv],Q[:,:2],method='linear'); z=np.where(np.isnan(z),griddata(np.c_[X,Y][dv],Z[dv],Q[:,:2],method='nearest'),z)
    Pc=np.c_[Q[:,0]*u,Q[:,1]*u+ulls[1],(z+.004+.022*Q[:,2])*u+ulls[2]]; wq=np.zeros((len(Pc),len(B))); wq[:,B.index('cap')]=1; M=Malla(); M.posa(Pc,wq,F2); R['celles']=M.fi()
    # Tints de la pell per vèrtex: llavis, galtes i ombra de barba
    ti=np.c_[llavi, np.exp(-(((ax-.42)/.2)**2+((Y+.42)/.2)**2))*(Z>-.5), ss(-.02,.12,mple)]; uu=np.unique(np.array(pell)); R['_tint']=ti[uu]
    # Ulls: posició i radi, es dibuixen a l'app
    for s in 'LR':
        e=quads(f'helper-{s.lower()}-eye'); q=V[np.unique(np.array(e))]; R['_ull'+s]=dict(c=((q.max(0)+q.min(0))/2).tolist(),r=float((q.max(0)-q.min(0))[1]/2))
    pl=sel('pest',lambda:[f for f in quads(lambda g:'eyelashes' in g) if np.mean(V[f,1])>ulls[1]+.02*u]); vp=np.unique(np.array(pl)); bh=sel('bh',lambda:np.unique(np.array([f for f in body if all(capw[f]>.9) and np.mean(abs(Y[f]))<.35]))); _,ii=cKDTree(V[bh]).query(V[vp]); Vp=V.copy(); Vp[vp]=V[bh[ii]]+(V[vp]-V[bh[ii]])*(.30 if sexe=='h' else .55)+[0,0,.004*u]; We=np.zeros_like(W); We[:,B.index('cap')]=1; M=Malla(); M.posa(*tros(Vp,We,pl)); R['pestanyes']=M.fi()
    # Agafada
    for s in 'LR':
        a,b=joint(V,f'finger2-1.{s}____head'),joint(V,f'finger5-1.{s}____head'); c=sum(joint(V,f'finger{k}-2.{s}____head')+joint(V,f'finger{k}-3.{s}____tail') for k in(2,3,4,5))/8
        R['_grip'+s]=dict(c=c.tolist(),eix=((a-b)/np.linalg.norm(a-b)).tolist())
    R['_J']={b:Js[b].tolist() for b in B}; R['_y']=float(V[np.unique(np.array(tig)),1].min()-.16); R['_dbg']=(X,Y,Z,V,Nh)
    return R
