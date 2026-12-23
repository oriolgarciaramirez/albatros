"""Noms del mapa general: ciutats, municipis, comarques i cims. Entrada: noms trets de les tessel·les de l'ICGC. Sortida: public/mapa/llocs.json"""
import json, sys
l = json.load(open(sys.argv[1])); dins = lambda x: 0.1 < x['lng'] < 3.4 and 40.5 < x['lat'] < 42.9
A = 'Barcelona Girona Lleida Tarragona'.split()
B = ["Manresa","Vic","Figueres","Olot","Reus","Tortosa","la Seu d'Urgell","Puigcerdà","Igualada","Berga","Ripoll","Tremp","Solsona","Tàrrega","Vielha","Sort","Blanes","Palamós","Sitges","Vilafranca del Penedès","Amposta","Gandesa","Terrassa","Mataró","Granollers","Balaguer","el Pont de Suert","Montblanc","Salou"]
C = ["Sabadell","Vilanova i la Geltrú","Roses","Cambrils","Valls","Cervera","Falset","Móra d'Ebre","la Bisbal d'Empordà","Sant Feliu de Guíxols","Santa Coloma de Farners","Lloret de Mar","Banyoles","Torroella de Montgrí","Begur","Palafrugell","Cadaqués","l'Escala","Mollerussa","Agramunt","Ponts","les Borges Blanques","Artesa de Segre","la Pobla de Segur","Esterri d'Àneu","Camprodon","Sant Joan de les Abadesses","Calella","Sant Celoni","Caldes de Montbui","Martorell","Sant Cugat del Vallès","Castelldefels","Calafell","el Vendrell","Torredembarra","l'Ametlla de Mar","Sant Carles de la Ràpita","la Ràpita","Ulldecona","Flix","Cardona","Moià","Bellver de Cerdanya","Organyà","Oliana","Capdellà","Platja d'Aro","Castell-Platja d'Aro","Caldes de Malavella","Arbúcies","Súria","Calaf","Santa Coloma de Queralt","Seròs","Almenar","Alcarràs"]
muni = {x.get('nom') for x in l if x.get('c') == 'municipality'}; vist = set(); o = []
for x in l:
    if x.get('n') != 'place' or x.get('c') not in ('city', 'town') or not dins(x) or x.get('nom') in vist: continue
    n = x.get('nom'); r = 0 if n in A else 1 if n in B else 2 if n in C else 3 if n in muni else None
    if r is None: continue
    vist.add(n); o.append([n, x['lng'], x['lat'], 'v', r])
for x in l:
    if x.get('c') == 'comarca' and dins(x) and x.get('nom') not in ('País Valencià', 'Aragó', 'França'): o.append([x.get('nom'), x['lng'], x['lat'], 'c', 0])
CIM = {"Pica d’Estats","Puigmal","Pedraforca","Montardo","Turó de l'Home","Caro","la Mola","Puigsacalm","Pic de Comaloforno","Montsent","Taga","Costabona","Montagut","la Tosa","la Miranda","Comanegra","Puigpedrós","Pic de Salòria"}; fet = set()
for x in l:
    if x.get('n') == 'mountain_peak' and x.get('nom') in CIM and x.get('e') and x.get('nom') not in fet: fet.add(x.get('nom')); o.append([x.get('nom'), x['lng'], x['lat'], 'm', int(float(x['e']))])
json.dump(o, open('public/mapa/llocs.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(o), [n for n in A + B + C if n not in vist])
