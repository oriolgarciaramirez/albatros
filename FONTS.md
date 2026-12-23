# Fonts, llicències i limitacions d'iOS

Tot es va consultar el 22/12/2026. Cada dada d'una fitxa porta la seva pròpia font i data.

## Camps

| Font | Què se n'ha tret | Condicions |
| --- | --- | --- |
| [Federació Catalana de Golf](https://www.catgolf.com/ca/camps) | Directori, contacte, coordenades | Només dades factuals. Cap text ni imatge |
| [Federació Catalana de Pitch and Putt](https://www.pitch.cat/camps/index.php) | Directori, contacte, coordenades | Només dades factuals. Cap text ni imatge |
| [RFEG](https://rfegolf.es/jugar-golf/clubes-golf-espana) | Par, hàndicap, metres, course rating, slope, serveis | Només dades factuals |
| Webs dels clubs | Preus, lloguers, horaris, requisits | Només dades factuals. L'enllaç és al fitxer de cada camp |
| [1golf.eu](https://www.1golf.eu/) | Preus orientatius de set camps, marcats amb ≈ | Només la xifra, vista als resultats de cerca |
| [Leading Courses](https://www.leadingcourses.com/) | Nota mitjana i nombre d'opinions | Només dades factuals, amb enllaç. Cap text d'opinions |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Posicions de tees, greens i obstacles; municipis via Nominatim | ODbL 1.0, amb atribució |

La base de dades de posicions és una obra derivada d'OpenStreetMap i es distribueix amb la mateixa llicència, ODbL 1.0.

## Mapes

Institut Cartogràfic i Geològic de Catalunya, servei WMTS Mapa Base (`https://geoserveis.icgc.cat/servei/catalunya/mapa-base/wmts`), capes `topografic` i `orto`, llicència CC BY 4.0. Les capes i els nivells de zoom surten del document de capacitats del mateix servei. El mapa mostra l'atribució, i no es fan descàrregues massives.

Mapa general propi (`public/mapa`, zooms 7 a 12, sense textos) i noms (`public/mapa/llocs.json`): fets amb `eines/mapa` el 23/12/2026 a partir de la base vectorial i el terreny de l'ICGC descrits aquí sota. Es regeneren amb `node eines/mapa/genera.mjs 7 11` i, per als voltants, `CAIXA=-5,8,37.5,45.8 node eines/mapa/genera.mjs 7 7`.

Imatges dels 78 camps (`public/mapa/camps`), amb els seus límits a `dades/mapes-camps.json`: fetes amb `eines/mapa/camps.mjs` el 23/12/2026 de les mateixes fonts, amb els contorns d'OpenStreetMap.

Mapa base vectorial (`mapa-base2`), tipografies i terreny de 5 m en RGB (`contextmaps-terreny-5m-rgb`) del mateix ICGC, CC BY 4.0, amb l'esquema OpenMapTiles. Adreces comprovades el 22/12/2026 als estils que publica l'ICGC a `geoserveis.icgc.cat/contextmaps/`.

Límits dels camps (`public/limits.json`): OpenStreetMap, ODbL 1.0, baixats el 22/12/2026 amb `eines/limits.py`.

Models d'elevacions del mateix servei (LiDAR 2021-2023, CC BY 4.0), alçada de la vegetació i contorns d'OpenStreetMap (ODbL 1.0), preprocessats amb `eines/relleu.py`, `eines/arbres.py` i `eines/contorns.py`. Les alçades es calibren amb els valors exactes del servei. La validació és a [DECISIONS.md](DECISIONS.md).

## Material

`public/cataleg.json`, a partir de pàgines oficials consultades el 22/12/2026: Titleist, PING, TaylorMade, Cobra, Srixon, FootJoy, i la nota de premsa oficial de Callaway. La resta del web de Callaway no es va poder llegir, perquè demana una verificació del navegador. El de Mizuno no va respondre.

## Anàlisi del swing

[MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker), model «full» de Google, Apache 2.0. Va dins de l'app. La política de seguretat bloqueja l'enviament d'estadístiques d'ús que la llibreria intenta fer.

## Figura 3D

Malla, variacions, pesos, textures de pell i d'ulls, cabells, celles, pestanyes, samarreta, pantalons i sabates de [MakeHuman](http://www.makehumancommunity.org/) i del seu paquet oficial de recursos (`makehuman_system_assets_cc0.zip`), CC0, comprovat el 23/12/2026. El coll del polo, la barba, les gorres, les ulleres, la bossa i els pals són propis. Es regenera amb `eines/avatar/realista.py` i `eines/avatar/textures.py`.

## Temps

[Open-Meteo](https://open-meteo.com/), dades amb CC BY 4.0. Gratuït per a ús no comercial i menys de 10.000 consultes al dia, sense clau. Si l'app passés a ser comercial, caldria contractar-lo.

## Comptes

[Firebase](https://firebase.google.com/pricing), pla Spark: Authentication amb correu i contrasenya, i Firestore. Límits gratuïts diaris de Firestore: 50.000 lectures, 20.000 escriptures i 1 GB desat. Si s'arriba al límit, les dades es queden al telèfon i es pugen l'endemà. No es fa servir Storage ni Functions, que demanen targeta.

## Regles

[Regles del Sistema d'Hàndicap, RFEG, 2024](https://media.rfegolf.es/ArticulosDocumentos/REGLAS/Reglas%202024/2024%20Reglas%20del%20Sistema%20de%20HANDICAPS.pdf).

## Limitacions d'iOS

- **Dades de Safari i de l'app**: van separades. Per això la primera pantalla demana instal·lar abans de desar res.
- **Esborrat als 7 dies**: Safari pot esborrar les dades d'un web que no s'ha obert en set dies d'ús. Les apps de la pantalla d'inici en queden excloses ([WebKit](https://webkit.org/tracking-prevention/)).
- **Pantalla encesa**: dins d'una app de la pantalla d'inici funciona a partir d'iOS 18.4 ([WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)). En versions anteriors, cal allargar el bloqueig automàtic a Configuració.
- **GPS**: s'atura quan l'app no és en primer pla o la pantalla es bloqueja.
- **Orientació**: iOS no deixa que un web bloquegi la rotació. L'app està pensada en vertical.
- **Instal·lació**: iOS no permet mostrar un botó d'instal·lar. Cal fer-ho des de Comparteix.
- **Emmagatzematge persistent**: l'app el demana, però ho decideix el sistema. Ajustos mostra si està concedit. La còpia de seguretat és l'única garantia.

## Programari

React, Three.js, Workbox i vite-plugin-pwa (MIT), Dexie, Firebase i MediaPipe (Apache 2.0) i MapLibre GL JS (BSD de 3 clàusules).

## Vol de la bola

- Mitjanes del PGA Tour i de l'LPGA Tour per pal (velocitat, angle, efecte, alçada, angle de caiguda i vol), de TrackMan: https://support.trackmangolf.com/hc/en-us/article_attachments/7349802113051 i https://support.trackmangolf.com/hc/en-us/article_attachments/7349801987483. Consultades el 23/12/2026.
- Forma dels coeficients de resistència i sustentació: Smits i Smith, «A new aerodynamic model of a golf ball in flight», Science and Golf II (1994). Els valors són ajustats per nosaltres a la taula anterior.
- Bot sobre la gespa: Penner, «The run of a golf ball», Canadian Journal of Physics 80 (2002). Un estudi posterior (https://link.springer.com/article/10.1007/s12283-023-00442-4) avisa que hi ha poques dades per ajustar-lo.

## Fotos dels clubs

32 fotos de 12 clubs, de Wikimedia Commons, amb llicència CC BY o CC BY-SA. Autor, llicència, enllaç i data de comprovació (23/12/2026) són a `dades/fotos.json`. Es van buscar per categoria, per nom i per coordenades (900 m al voltant de cada club) als 78 clubs. Es regeneren amb `python3 eines/fotos.py`. Les portades de l'inici (`public/portades`) són dibuixos propis amb dades de l'ICGC i d'OpenStreetMap.
