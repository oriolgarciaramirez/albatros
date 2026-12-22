#!/usr/bin/env python3
"""Límit de cada camp i contorns nous d'OpenStreetMap (ODbL 1.0).

  python3 eines/limits.py          baixa el que falta a eines/.osm i escriu public/limits.json

Es fa servir l'API pública, un camp cada vegada i amb pausa. Un límit només s'accepta si conté la posició del camp o és a menys de 250 m.
"""
import json,glob,math,os,subprocess,time
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D=f'{R}/eines/.osm'; os.makedirs(D,exist_ok=True)
def baixa(c,d=.009):
    f=f"{D}/{c['id']}.json"
    if os.path.exists(f): return json.load(open(f))
    for k in range(4):
        r=subprocess.run(['curl','-s','-m','90','-A','rius-golf-dades/3',f"https://api.openstreetmap.org/api/0.6/map.json?bbox={c['lng']-d*1.3:.5f},{c['lat']-d:.5f},{c['lng']+d*1.3:.5f},{c['lat']+d:.5f}"],capture_output=True).stdout
        try: e=json.loads(r)['elements']; break
        except Exception: d*=.7; time.sleep(3)
    else: return []
    json.dump(e,open(f,'w')); time.sleep(1.2); return e
def dins(P,la,lo):
    k=False; j=len(P)-1
    for i in range(len(P)):
        a,b=P[i],P[j]
        if (a[0]>la)!=(b[0]>la) and lo<(b[1]-a[1])*(la-a[0])/(b[0]-a[0])+a[1]: k=not k
        j=i
    return k
def simplifica(P,t=2.5):
    """Douglas-Peucker en metres"""
    if len(P)<4: return P
    X=[(p[1]*111320*math.cos(math.radians(P[0][0])),p[0]*111320) for p in P]; guarda={0,len(P)-1}; pila=[(0,len(P)-1)]
    while pila:
        a,b=pila.pop(); m,k=0,None; (x0,y0),(x1,y1)=X[a],X[b]; L=math.hypot(x1-x0,y1-y0)
        for i in range(a+1,b):
            d=math.hypot(X[i][0]-x0,X[i][1]-y0) if L<1 else abs((x1-x0)*(y0-X[i][1])-(x0-X[i][0])*(y1-y0))/L
            if d>m: m,k=d,i
        if m>t: guarda.add(k); pila+=[(a,k),(k,b)]
    return [P[i] for i in sorted(guarda)]
o={}
for f in sorted(glob.glob(f'{R}/dades/camps/*.json')):
    c=json.load(open(f)); E=baixa(c); nd={e['id']:(e['lat'],e['lon']) for e in E if e['type']=='node'}; wy={e['id']:e for e in E if e['type']=='way'}; millor=None
    for e in E:
        if e.get('tags',{}).get('leisure')!='golf_course' or e['type']=='node': continue
        if e['type']=='way': anells=[e['nodes']]
        else:
            # Els trams exteriors de la relació s'enganxen pels extrems
            t=[list(wy[m['ref']]['nodes']) for m in e['members'] if m['type']=='way' and m['role']!='inner' and m['ref'] in wy]; anells=[]
            while t:
                a=t.pop(0)
                while a[0]!=a[-1]:
                    k=next((i for i,x in enumerate(t) if a[-1] in (x[0],x[-1])),None)
                    if k is None: break
                    x=t.pop(k); a+=x[1:] if x[0]==a[-1] else x[::-1][1:]
                anells.append(a)
        P=[[nd[n] for n in a if n in nd] for a in anells]; P=[a for a in P if len(a)>3]
        if not P: continue
        m=0 if any(dins(a,c['lat'],c['lng']) for a in P) else min(math.hypot((p[0]-c['lat'])*111320,(p[1]-c['lng'])*83000) for a in P for p in a)
        if millor is None or m<millor[0]: millor=(m,P)
    if millor and millor[0]<250: o[c['id']]=[[x for p in simplifica(a) for x in (round(p[0],5),round(p[1],5))] for a in millor[1]]
    n=sum(1 for e in E if e.get('tags',{}).get('golf') in ('green','fairway','bunker')); print(c['id'],'límit' if c['id'] in o else '—','' if not millor else round(millor[0]),n,'elements de golf',flush=True)
json.dump(dict(v=1,font='© OpenStreetMap contributors, ODbL 1.0',camps=o),open(f'{R}/public/limits.json','w'),ensure_ascii=False,separators=(',',':')); print(len(o),os.path.getsize(f'{R}/public/limits.json')//1024,'kB')
