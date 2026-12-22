import json,re,numpy as np
D='/tmp/mh/mh/makehuman/data/'
def obj(f):
    V=[];F=[];g='';G=[]
    for l in open(f):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f': F.append([int(x.split('/')[0])-1 for x in p[1:]]); G.append(g)
    return np.array(V),F,np.array(G)
V0,F,G=obj(D+'3dobjs/base.obj')
def target(f):
    d=np.zeros_like(V0)
    for l in open(D+'targets/'+f):
        if l[0]=='#' or not l.strip(): continue
        i,x,y,z=l.split(); d[int(i)]=[float(x),float(y),float(z)]
    return d
SK=json.load(open(D+'rigs/default.mhskel')); WE=json.load(open(D+'rigs/default_weights.mhw'))['weights']
MUS=dict(avg='averagemuscle',max='maxmuscle',min='minmuscle'); PES=dict(avg='averageweight',max='maxweight',min='minweight')
def cos(sexe,mus='avg',pes='avg',ideal=.6,extra=()):
    s={'h':'male','d':'female'}[sexe]
    V=V0+target(f'macrodetails/caucasian-{s}-young.target')*.5+target(f'macrodetails/african-{s}-young.target')*.2+target(f'macrodetails/asian-{s}-young.target')*.3
    V=V+target(f'macrodetails/universal-{s}-young-{MUS[mus]}-{PES[pes]}.target')
    V=V+ideal*target(f'macrodetails/proportions/{s}-young-{MUS[mus]}-{PES[pes]}-idealproportions.target')
    for f,k in extra: V=V+k*target(f)
    return V
def quads(g): return [f for f,x in zip(F,G) if (x==g if isinstance(g,str) else g(x))]
def joint(V,j): return V[SK['joints'][j]].mean(0)
def tri(fs): return [t for f in fs for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])] if len(fs[0])==4 else fs
