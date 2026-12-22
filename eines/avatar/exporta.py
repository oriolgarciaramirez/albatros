"""Desa cada figura: capçalera JSON + posicions int16 (base i variacions de complexió) + pesos + índexs, tot comprimit."""
from fes import *; import gzip,struct
PARTS=['pell','guantL','guantR','polo','coll','pantalo','cinturo','sabataL','sabataR','solaL','solaR','celles','pestanyes','barba_curta','barba_plena','barba_bigoti','barba_perilla','cab_rapat','cab_curt','cab_pentinat','cab_arrissat','cab_base','cab_llarg','cab_cua']
SUB=('cab_rapat','cab_curt','cab_pentinat','cab_arrissat','cab_base','polo','pantalo','sabataL','sabataR')
def fes(nom,sexe,estil,extra,dest):
    SEL.clear(); vs=[figura(sexe,m,p,estil,extra) for m,p in(('avg','avg'),('avg','min'),('avg','max'),('max','avg'))]
    a=vs[0]; y0=a['_y']; cap=dict(v=1,ossos=B,pare=[B.index(PARE[b]) if b in PARE else -1 for b in B],unitat=0.0007,parts=[]); bufs=[]
    def meta(r): q=lambda p:[round(p[0],4),round(p[1]-y0,4),round(p[2],4)]; return dict(j=[q(r['_J'][b]) for b in B],ulls=[dict(c=q(r['_ull'+s]['c']),r=round(r['_ull'+s]['r'],4)) for s in 'LR'],grip=[dict(c=q(r['_grip'+s]['c']),eix=[round(x,4) for x in r['_grip'+s]['eix']]) for s in 'LR'],cap={**r['_cap'],'ulls':q(r['_cap']['ulls']),'alt':r['_cap']['alt']-y0},botons=[q(b) for b in r['_botons']],sivella=q(r['_sivella']))
    cap['meta']=[meta(r) for r in vs]
    for k in PARTS:
        if estil=='A' and k in SUB:
            for r in vs: r[k]=subdivideix(*r[k])
        P=[r[k][0]-[0,y0,0] for r in vs]; Wt=a[k][1]; T=a[k][2]; assert all(len(p)==len(P[0]) for p in P),k
        o=np.argsort(-Wt,1)[:,:4]; w=np.take_along_axis(Wt,o,1); w/=w.sum(1,keepdims=True); w8=np.round(w*255).astype(int); w8[:,0]+=255-w8.sum(1)
        q=[np.round(P[0]/.0007)]+[np.round((p-P[0])/.0007) for p in P[1:]]; assert max(abs(x).max() for x in q)<32767
        bufs+=[*(x.astype('<i2').T.tobytes() for x in q),o.astype('u1').tobytes(),w8.astype('u1').tobytes(),T.astype('<u2').tobytes()]
        tint=k=='pell'
        if tint: bufs.append(np.round(a['_tint']*255).astype('u1').tobytes())
        cap['parts'].append(dict(n=k,v=len(P[0]),t=len(T),**({'tint':1} if tint else {})))
        if len(bufs[-1])%2: bufs[-1]+=b'\0'
    j=json.dumps(cap,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); d=struct.pack('<I',len(j))+j+b''.join(bufs); g=gzip.compress(d,9,mtime=0); open(f'{dest}/{nom}.bin','wb').write(g); print(nom,len(d)//1024,len(g)//1024,'kB')
if __name__=='__main__':
    import os; dest=sys.argv[1] if len(sys.argv)>1 else '/tmp/mh/out'; os.makedirs(dest,exist_ok=True)
    e=[(f'eyes/{s}-eye-scale-incr.target',.75) for s in 'lr']; sm=[('expression/units/caucasian/mouth-corner-puller.target',.35)]
    lr=lambda f,k:[(f.format(s),k) for s in 'lr']
    ca=lr('eyes/{}-eye-scale-incr.target',2.3)+lr('eyes/{}-eye-height2-incr.target',.5)+lr('eyes/{}-eye-bag-decr.target',1)+lr('eyes/{}-eye-bag-in.target',1)+lr('eyes/{}-eye-bag-height-decr.target',.6)+lr('cheek/{}-cheek-volume-incr.target',.35)+[('head/head-round.target',.9),('head/head-age-decr.target',1),('chin/chin-height-decr.target',.8),('chin/chin-width-decr.target',.4),('nose/nose-scale-horiz-decr.target',.8),('nose/nose-scale-vert-decr.target',.9),('nose/nose-scale-depth-decr.target',.5),('nose/nose-point-up.target',.5),('expression/units/caucasian/mouth-corner-puller.target',.75),('mouth/mouth-angles-up.target',.25),('mouth/mouth-upperlip-volume-decr.target',1),('mouth/mouth-lowerlip-volume-decr.target',.8),('mouth/mouth-scale-depth-decr.target',.4),('mouth/mouth-trans-backward.target',.3),('mouth/mouth-upperlip-height-decr.target',.15)]
    for x in 'hd': fes(x,x,'A',ca,dest)
