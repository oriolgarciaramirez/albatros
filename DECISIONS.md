# Decisions

Detalls que l'encàrrec no fixava, i què s'ha triat.

## Producte

- **Nom**: Albatros. Curt, cap sota la icona i és un resultat de golf.
- **Preu de referència**: per filtrar i ordenar es fa servir el green fee general més baix. No hi compten tarifes de júnior ni de soci.
- **Gènere del tee**: es tria al perfil, perquè el course rating i el slope d'un mateix tee canvien entre homes i dones.
- **Acompanyants**: juguen des del mateix tee i amb el mateix percentatge. Sense hàndicap, no reben cops.
- **Camps sense targeta**: l'usuari copia el par i l'hàndicap de cada forat un sol cop. Queden al telèfon i a la còpia de seguretat.
- **Camps de 9 forats sense valoració a dues voltes**: el forat d'hàndicap h passa a 2h − 1 a la primera volta i 2h a la segona. No s'hi calcula hàndicap de camp.
- **Greens marcats per l'usuari en camps de 9 forats**: valen per a les dues voltes. El tee no, perquè sovint és un altre.
- **Preus apuntats per l'usuari**: només els que marca com a green fee serveixen per filtrar i ordenar.
- **Com arribar-hi en 21 camps** porta al centre del camp, perquè cap font en situa l'entrada. La fitxa ho diu.
- **Mode competició**: a més de la recomanació i els consells, amaga la línia de vent de cada forat. L'app no ajusta mai distàncies per vent ni desnivell, tampoc fora d'aquest mode.
- **Obert** vol dir que el camp surt al directori vigent de la federació catalana corresponent. No s'ha trucat als clubs.
- **Fotos**: cap. No s'ha pogut comprovar la llicència de cap foto, i es mostra l'ortofoto de l'ICGC.

## Càlculs

La referència és la versió de 2024 de les Regles del Sistema d'Hàndicap publicada per la RFEG.

- El percentatge s'aplica a l'hàndicap de camp sense arrodonir, i s'arrodoneix al final.
- L'hàndicap estimat surt a partir d'un sol diferencial, amb els ajustos de la taula 5.2a. L'encàrrec demanava la taula oficial per a menys de 20 diferencials, i aquesta comença a 1.
- No s'apliquen els límits de pujada (soft cap i hard cap) ni la reducció per resultat excepcional. Necessiten l'historial federatiu. És una raó més per la qual és una estimació.
- Sense hàndicap index, el màxim per forat és par + 5, com diu la regla per a jugadors sense hàndicap.
- En 9 forats, l'hàndicap de joc proposat és la meitat del de 18. Les fonts no donen course rating de 9 forats. El valor es pot editar.
- En 9 forats, els cops es reparteixen segons l'ordre de dificultat entre els forats que es juguen.
- Un hàndicap plus torna cops començant pel forat d'hàndicap 18.
- Una bola aixecada dona 0 punts i compta com a doble bogey net en el resultat ajustat. No suma al total de cops, i la pantalla ho indica.

## Dades

- Quan la coordenada de la federació cau fora del camp cartografiat a OpenStreetMap (13 casos, de 142 m a 5,7 km), es fa servir el centre del camp a OpenStreetMap.
- L'entrada i el fons del green es calculen a partir del contorn del green a OpenStreetMap i de la línia des del tee. No són mesures del club.
- Una posició només s'accepta si el par i la llargada del forat quadren amb la targeta de la RFEG. Se n'han descartat 2.
- No s'enllacen dos dominis de clubs que ara mostren contingut aliè: golfsantvicens.es i golfriberasalada.com.
- No es publiquen els preus del web del Pitch & Putt Golf Vendrell: el web sembla abandonat, amb un calendari de 2018.
- Golf Montanyà publica dos blocs de preus amb el mateix títol. S'hi han entrat tots dos amb una nota, sense decidir quin és el laborable.
- Torremirona té una pàgina de tarifes que el menú ja no enllaça i que no quadra amb la portada. No se n'ha fet servir el green fee.
- Pitch & Putt Vallromanes: el web del club diu 36 forats i la federació 27. S'hi han entrat els dos recorreguts del web.

## Tècnica

- **Encaminament amb `#`**: GitHub Pages només serveix fitxers. Amb `#` cap recàrrega pot donar un 404.
- **Dependències afegides**: `dexie-react-hooks` (lectura en viu de la base de dades), `ajv` (valida les fitxes en construir), `fake-indexeddb` (tests de la base de dades) i `workbox-window` (avís de versió nova, el demana `vite-plugin-pwa`). Només la primera i l'última arriben al telèfon.
- **Agrupació de marcadors pròpia**: són menys de cent camps, i la de MapLibre exigeix un servei de tipografies extern.
- **Icones pròpies** en SVG, sense SF Symbols, que tenen llicència restringida.
- **Memòria cau dels mapes**: 1.200 imatges o 90 dies. Només es desa el que s'ha mirat.
- **Actualitzacions**: l'usuari les accepta. L'avís no surt mentre hi ha una ronda en curs. Si tanca l'app del tot i la torna a obrir, iOS pot carregar la versió nova igualment; la ronda no canvia, perquè porta la seva còpia del camp.
- **Barra d'estat d'iOS** amb l'estil `default`: l'alternativa translúcida posa text blanc sobre el fons clar.
- **Doble escriptura de la ronda**: IndexedDB és asíncrona, i una prova va perdre l'últim toc quan l'app es tancava just després. Cada canvi s'escriu abans a localStorage i es recupera en tornar a obrir.
- **Posició del GPS caducada**: en tornar a l'app, una lectura de fa més de 10 segons es descarta. Amb més de 20 segons sense lectures, surt un avís.
- **Pantalla que falla**: en lloc de quedar en blanc, l'app ho diu i deixa exportar les dades.
- **Política de seguretat (CSP)**: l'app només pot connectar amb l'ICGC i Open-Meteo.
- **Avisos de `npm audit`**: 4 de gravetat moderada a `glob` i `minimatch`, dins de `vite-plugin-pwa`. Només s'executen en construir i no arriben al telèfon. L'arranjament automàtic proposa tornar a una versió antiga, i no s'ha aplicat.
- **WebKit al desplegament**: s'executa a part i no bloqueja, perquè la versió per a Linux no és exactament la de l'iPhone.
