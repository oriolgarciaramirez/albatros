#!/usr/bin/env python3
"""Contorns de greens, carrers, búnquers i aigua d'OpenStreetMap (ODbL 1.0) per als camps amb posicions.

  python3 eines/contorns.py [osm.json]     amb un fitxer ja baixat, només el converteix

Sortida: public/contorns/<camp>.json. Coordenades enteres en 1e-6 graus respecte de l'origen.
"""
import json,glob,subprocess,time,os,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); TIPUS={'green':'g','fairway':'c','bunker':'b','water_hazard':'a','lateral_water_hazard':'a','tee':'t'}
def baixa():
    E={}
    for f in sorted(glob.glob(f'{R}/dades/camps/*.json')):
        c=json.load(open(f)); P=[p for r in c['recorreguts'] for h in r['forats'] if h.get('posicions') for k in('tee','centre') if (p:=h['posicions'].get(k))]
        if len(P)<4: continue
        la=[p['lat'] for p in P]; lo=[p['lng'] for p in P]; m=.0007; a0,a1,o0,o1=min(la)-m,max(la)+m,min(lo)-m,max(lo)+m
        for i in range(2):
            for j in range(2):
                for t in range(4):
                    o=subprocess.run(['curl','-s','-m','90','-A','rius-golf-dades/3',f"https://api.openstreetmap.org/api/0.6/map.json?bbox={o0+(o1-o0)*i/2:.5f},{a0+(a1-a0)*j/2:.5f},{o0+(o1-o0)*(i+1)/2:.5f},{a0+(a1-a0)*(j+1)/2:.5f}"],capture_output=True).stdout
                    try: d=json.loads(o); break
                    except Exception: time.sleep(4); d={'elements':[]}
                nd={e['id']:e for e in d['elements'] if e['type']=='node'}
                for e in d['elements']:
                    g=e.get('tags',{}).get('golf')
                    if e['type']=='way' and g in TIPUS: E[e['id']]=dict(camp=c['id'],golf=g,geometry=[dict(lat=nd[x]['lat'],lon=nd[x]['lon']) for x in e['nodes'] if x in nd])
                time.sleep(1)
    return list(E.values())
E=json.load(open(sys.argv[1])) if len(sys.argv)>1 else baixa()
os.makedirs(f'{R}/public/contorns',exist_ok=True)
for c in sorted({e['camp'] for e in E}):
    L=[e for e in E if e['camp']==c and e['golf'] in TIPUS and len(e['geometry'])>3]
    if not any(e['golf']=='green' for e in L): continue
    la=round(min(p['lat'] for e in L for p in e['geometry']),4); lo=round(min(p['lon'] for e in L for p in e['geometry']),4)
    f=[]
    for e in L:
        q=[TIPUS[e['golf']]]
        for p in e['geometry'][:-1]: q+=[round((p['lat']-la)*1e6),round((p['lon']-lo)*1e6)]
        f.append(q)
    json.dump(dict(v=1,font='© OpenStreetMap contributors, ODbL 1.0',lat=la,lng=lo,f=f),open(f'{R}/public/contorns/{c}.json','w'),ensure_ascii=False,separators=(',',':')); print(c,len(f),os.path.getsize(f'{R}/public/contorns/{c}.json')//1024,'kB')
