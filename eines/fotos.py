"""Fotos lliures dels clubs, de Wikimedia Commons. Ús: python3 eines/fotos.py  (llegeix TRIA, demana les metadades, baixa i redueix)
Només llicències CC BY, CC BY-SA, CC0 o domini públic. Va a poc a poc i respecta els límits de la Wikimedia."""
import json,time,re,html,io,os,datetime,urllib.request,urllib.parse
from PIL import Image,ImageOps
UA='RiusGolf (https://github.com/oriolgarciaramirez/albatros) python-urllib'
TRIA={
'barcelona':[('Clubhouse Club de Golf de Barcelona - entrance.JPG','Casa club'),('Club de Golf de Barcelona - Hole 1.JPG','Forat 1')],
'camiral':[('Green 3 und umliegende Seen http-reisememo.ch-^p=7993 - panoramio.jpg','Green 3 i els llacs'),('Fairway und Green 3 des Stadium Courses http-reisememo.ch-^p=7993 - panoramio.jpg','Carrer i green 3 de l\'Stadium'),('Camp de golf de Caldes de Malavella - 20260523 185249.jpg','El camp'),('Camp de golf de Caldes de Malavella - 20260523 185754.jpg','Un forat des del tee'),('Klubhaus des PGA Catalunya Golfplatzes http-reisememo.ch-^p=7993 - panoramio.jpg','Entrada'),('Camp de golf de Caldes de Malavella - 20260523 191214.jpg','Escultura a l\'entrada')],
'el-prat':[('Club de Golf del Prat - Terrassa - 20240707 192324.jpg','El camp')],
'pp-can-cuyas-golf-i-pp':[('Golf Can Cuiàs - P1300635.jpg','El camp vist des de dalt'),('Club de Golf Can Cuiàs - Sant Feliu de Llobregat - (01).jpg','El camp')],
'pp-can-rafel':[('Golf de Can Rafel - 20221119 124110.jpg','El camp'),('Golf de Can Rafel - P1040742.jpg','El camp')],
'la-mola':[('249 Can Vinyers (Matadepera), masia.jpg','Can Vinyers'),('260 Can Vinyers (Matadepera), portal principal, al carrer del Golf.jpg','Entrada de Can Vinyers')],
'sant-cugat':[('09 Club de Golf Sant Cugat (Sant Cugat del Vallès), des del passeig de Can Móra.jpg','El camp'),('07 Can Móra, Club de Golf Sant Cugat, façana del pg. de Can Móra (Sant Cugat del Vallès).jpg','Can Mora, la casa club'),('Camp de golf Sant Cugat.jpg','El camp'),('06 Can Móra, Club de Golf Sant Cugat, façana del c. Villà (Sant Cugat del Vallès).jpg','Entrada'),('Masia Can Mora golf.jpg','Can Mora, la casa club')],
'fontanals':[('Camp de Golf de Soriguerola - P1090159.jpg','El camp vist des de dalt')],
'terramar':[('Golf (3626064963).jpg','El camp'),('Golf Terramar i rodalies - P1040856.jpg','El camp')],
'pp-par3-pp-gualta':[('Golf Gualta.JPG','El camp'),('Driving Range.jpg','Camp de pràctiques')],
'pp-castell-godmar-pp-badalona':[("110 Pitch & Putt Badalona, al fons Ca l'Arquer i Can Miravitges (Pomar de Dalt, Badalona).jpg",'El camp'),('102 Pitch & Putt Badalona, als terrenys del castell de Gotmar (Pomar de Dalt, Badalona).jpg','El camp')],
'pp-sant-cebria':[('Pitch & Putt Sant Cebrià (3).jpg','Un green'),('Pitch & Putt Sant Cebrià (1).jpg','Un green'),('Pitch & Putt Sant Cebrià (2).jpg','El camp'),('Pitch & Putt Sant Cebrià (4).jpg','El camp'),('Golf de Sant Cebria-2014.JPG','El camp')],
}
def baixa(u):
    for k in range(7):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code!=429 and e.code<500: raise
            time.sleep(min(90,int(e.headers.get('Retry-After') or 0) or 15*(k+1)))
    raise SystemExit('Massa peticions: torna-ho a provar més tard')
net=lambda s:html.unescape(re.sub('<[^>]+>','',s or '')).strip()
if __name__=='__main__':
    noms=[t for l in TRIA.values() for t,_ in l]; M={}
    for i in range(0,len(noms),20):
        d=json.loads(baixa('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',titles='|'.join('File:'+n for n in noms[i:i+20]),prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth='960'))))
        inv={x['to']:x['from'] for x in d['query'].get('normalized',[])}
        for p in d['query']['pages'].values(): M[inv.get(p['title'],p['title'])[5:]]=p.get('imageinfo',[None])[0]
        time.sleep(2)
    os.makedirs('public/fotos',exist_ok=True); O={}
    for c,l in TRIA.items():
        for k,(t,peu) in enumerate(l):
            m=M.get(t)
            if not m: print('NO HI ÉS',c,t); continue
            e=m['extmetadata']; lic=e['LicenseShortName']['value']
            if not re.match(r'(CC BY|CC BY-SA|CC0|Public domain)',lic): print('llicència',lic,t); continue
            f=f'{c}-{k+1}.webp'; d=f'public/fotos/{f}'
            if not os.path.exists(d):
                im=ImageOps.exif_transpose(Image.open(io.BytesIO(baixa(m['thumburl'])))).convert('RGB'); im.thumbnail((1000,1000),Image.LANCZOS); im.save(d,quality=74,method=6); time.sleep(1.5)
            w,h=Image.open(d).size; O.setdefault(c,[]).append(dict(fitxer=f,w=w,h=h,peu=peu,autor=net(e.get('Artist',{}).get('value')) or 'Wikimedia Commons',llicencia=lic,urlLlicencia=e.get('LicenseUrl',{}).get('value') or 'https://creativecommons.org/publicdomain/',font=m['descriptionurl'],any=(re.findall(r'\d{4}',net(e.get('DateTimeOriginal',{}).get('value'))) or [None])[0])); print(c,f,lic,O[c][-1]['autor'][:40],'|',net(e.get('ImageDescription',{}).get('value'))[:110],flush=True)
    json.dump(dict(comprovat=datetime.date.today().isoformat(),fotos=O),open('dades/fotos.json','w'),ensure_ascii=False,indent=1)
