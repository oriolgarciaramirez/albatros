# Estat dels requisits

Versió 2.18.0, actualitzat el 23/12/2026. **Fet** vol dir construït i executat en proves automàtiques amb mides d'iPhone, amb Chromium i amb el motor de Safari (WebKit per a Linux). El que només es pot comprovar en un iPhone de veritat és a l'última secció.

| Requisit | Estat | Notes |
| --- | --- | --- |
| Nom, icona, pantalla d'arrencada, pantalla completa | Fet | Falta veure-ho instal·lat a l'iPhone |
| Presentació animada i instal·lació guiada (2.18.0) | Fet | Provat amb els dos motors. La instal·lació real des de Safari només es pot fer en un iPhone |
| Sense connexió | Fet | Provat amb Chromium. WebKit per a Linux no permet simular-ho |
| Actualitzar des de la 1.1.1 sense perdre dades | Fet | Perfil, bossa, ronda acabada, ronda a mitges, preferit i preu, amb els dos motors |
| Comptes, sincronització i mode convidat | **Pendent d'activar** | Fet i provat contra l'emulador oficial de Firebase. Falta crear el projecte (passos al README) |
| Regles de Firestore | Fet | 12 tests contra l'emulador. Falta publicar-les al projecte |
| Català, castellà i anglès | Fet | Castellà per defecte. Recorregut de l'app sense cap text per traduir |
| Unitats, ordre de l'inici, què s'apunta | Fet | |
| Contrast i accessibilitat | Fet | 40 pantalles amb axe, clar i fosc, cap incidència |
| Preferits i filtres visibles | Fet | |
| Jugadors, targeta conjunta, cops, Stableford, match play, skins | Fet | |
| Partida en curs a tota l'app, desar, sortir, descartar, avisos | Fet | Avisos només amb l'app oberta |
| Fitxa: enllaços, targeta, llibre de forats, preus, requisits, opinions | Parcial | L'estructura és feta. Moltes dades són «No disponible» |
| Fonts amagades i pantalla de crèdits | Fet | |
| Estadístiques: on perdo cops i què practico | Fet | |
| Resum, temps i targeta per compartir | Fet | |
| Mode competició | Fet | |
| Marcar i encadenar cops, mesura lliure, traça, dispersió | Parcial | Fet i provat amb ubicació simulada. Falta el camp |
| Relleu, perfil, 3D, vol, caigudes del green, distància ajustada | Fet | Validat amb punts coneguts |
| Làser: apuntar amb GPS i brúixola, i mesurar la bandera amb la càmera | Parcial | Provat amb càmera i sensors simulats, amb distàncies conegudes. Falta provar-lo al camp amb un iPhone |
| Coach: vídeo, anàlisi, comparació, pla, escalfament, rutina, metrònom, jocs | Parcial | Provat amb vídeos sintètics i càmera simulada. Falta un swing de veritat i l'iPhone |
| Vídeo de la ronda | Parcial | MP4 H.264 de 15 s, amb el forat real en 3D, el golfista i les xifres, creat amb Chromium. Falta crear-ne un a l'iPhone |
| Compartir activitat: resum, estadístiques, evolució, moments, comparativa, recorregut i adhesiu, en tres formats i quatre fons | Fet | El fitxer es compara píxel a píxel amb la vista prèvia, amb els dos motors. Falta enganxar-lo a Instagram des d'un iPhone |
| Gestos dels mapes i dels 3D: un dit, dos dits, doble toc, inèrcia i brúixola | Parcial | Provat amb dits simulats al Chromium (mapa, forat en 3D i bossa) i amb 14 proves unitàries. Falta el tacte d'un iPhone |
| Foto aèria i forat en 3D amb les xifres | Fet | També apaïsats, 1920 × 1080 |
| Swing del driver, a El meu golfista i al vídeo | Fet | Proves amb cinc complexions: impacte, mans al grip, el pal no travessa el cap, peus quiets, ordre malucs, pit, braços i pal |
| Vol de la bola: una sola física per al mapa, el 3D i el vídeo | Fet | Comprovat amb les mitjanes publicades de TrackMan. El bot i el rodolament són la part menys exacta |
| Selector de par visible sense desplaçar | Fet | 375 × 667, 390 × 844 i 1280 × 800, amb la ubicació apagada i encesa |
| Fotos reals dels clubs, amb autor i llicència, i fotos pròpies | Parcial | 12 de 78 clubs tenen fotos lliures. Als altres se'n poden posar de pròpies |
| Rècords i reptes | Fet | |
| Catàleg de material | Parcial | 86 pals, 7 boles i 2 guants. Cap accessori. 15 pals amb lofts |
| Bossa 3D amb teixits, cremalleres, corretges i potes; pals amb coll, cavitat i ranures | Fet | Disseny propi, sense cap marca |
| Pals agrupats per tipus, colors de la bossa, coach de material | Fet | |
| Logotips de marques | **No es posen** | Els fabricants no en permeten l'ús sense autorització. Vegeu DECISIONS |
| Golfista: cara per peces, onze cabells, sis barbes, estatura i complexió, pal recolzat a terra i swing | Fet | Disseny propi. Falta veure com va de fluid a l'iPhone |
| Golfista a l'inici, perfil, resum, targeta i vídeo, amb la bossa | Fet | Mai a la pantalla de forat, comprovat amb un test |
| Fotos amb llicència | Pendent | Cap foto comprovada. Es mostra l'ortofoto |
| Forats en 3D: terreny, arbres, aigua, búnquers, quatre vistes i vol | Fet | 18 recorreguts amb forats situats. Falta mesurar la fluïdesa a l'iPhone |
| Portada amb un forat real a la llum de cada hora | Fet | Necessita connexió la primera vegada |
| Mapa vectorial propi: clar, fosc, satèl·lit, relleu i 3D | Fet | 73 de 78 límits de camp. En tocar un camp s'hi acosta amb una imatge ja feta |
| Començar, compartir i canviar de forat amb menys passos | Fet | |
| Posició nova en marcar, desfer amb punt de sortida, punt per usuari, resposta als tocs | Fet | Cada prova fallava abans del canvi |
| Activitat: temps, distància caminada, ritme, final previst, progrés, cronologia i ordre de sortida | Fet | La distància, provada amb ubicació simulada. Falta el camp |
| Partides compartides: codi, unir-se, resultats al moment, conflictes, talls de xarxa, posicions, seguir per enllaç | **Pendent d'activar** | Fet i provat contra l'emulador amb diversos telèfons simulats. Falta el projecte de Firebase, i provar-ho amb dos telèfons de debò |
| Objectius, comparar rondes, mitjana per forat, mapa de densitat de cops | Fet | |
| Strokes gained | **No es fa** | Falten la situació de cada cop i una taula de referència. Vegeu DECISIONS |
| Què sabem de cada camp: confirmat, estimat o no disponible, amb data | Fet | |
| Marcador de tees i greens per a ordinador | Fet | 57 de 73 recorreguts tenen forats per situar |
| Errors habituals del codi (oxlint) i tipus | Fet | S'executen a cada desplegament. Sense cap error |
| Rondes de 9 forats a l'hàndicap estimat | **Aturat** | Falten la fórmula del resultat esperat i les valoracions de 9 forats. Vegeu DECISIONS |
| GPS i mesura de cops | Parcial | Provat amb ubicació simulada. Falta el camp |
| Pantalla encesa | Parcial | Falta provar-ho a l'iPhone (iOS 18.4 o posterior) |

Proves: 289 unitàries, 12 de regles i 164 fluxos entre els dos motors, comptes i partides compartides inclosos.

## Dades

78 camps: 39 de golf i 39 de pitch and putt.

| Grup de dades | Camps que en tenen |
| --- | --- |
| Nom, tipus, municipi, coordenades i font | 78 |
| Targeta (par per forat) | 45 |
| Green fee del club | 35 |
| Green fee orientatiu, d'una guia | 7 |
| Horari | 24 |
| Opinions | 42 |
| Requisits per jugar | 9 |
| Alguna posició de green per al GPS | 17 |

**Completes (contacte, targeta, green fee del club i horaris), 12**: Camprodon, Costa Brava, Fontanals, Llavaneres, Montbrú-Moià, Taradell, Terramar, El Vallès Golf (golf); Can Cuyàs, El Vallès Golf P&P, La Garriga Best 18, Mas Torrellas (pitch and putt).

**No verificats, 9**: La Graiera, La Mola, Port del Comte, Sant Feliu, Sant Vicenç de Montalt (golf); L'Ampolla, Can Dragó, La Figuerola, Salardú (pitch and putt). No surten als directoris vigents de les federacions.

**Tancats, 2**: Bonmont i Can Sant Joan.

**Enllaços**: 126 revisats. No s'ha pogut comprovar golflleida.com, que demana una verificació humana. No s'enllacen els webs de Pitch & Putt Lloret (porta a una pàgina aliena) i Badalona (no respon).

## Què falta

1. Activar els comptes: crear el projecte de Firebase i posar-ne la configuració.
2. Trucar o escriure als clubs per als preus, horaris i requisits que falten.
3. Afegir targetes de pitch and putt a mesura que la federació o els clubs les publiquin.
4. Situar tees i greens amb el marcador d'ordinador (passos al README).
5. Revisar els clubs un per un: serveis a 53 fitxes, horaris a 54 i green fee a 36.

## Proves pendents a l'iPhone i al camp

1. Si ja tenies Albatros, exporta una còpia, actualitza i mira que hi siguin les rondes.
2. Instal·la l'app des de Safari i comprova que s'obre a pantalla completa, amb la icona i sense la barra del navegador.
3. Posa el mode avió, apunta 18 forats, tanca l'app del tot, reobre-la i mira que hi sigui tot.
4. Al tee, activa el GPS i compara la distància al centre del green amb un telèmetre o les marques del camp, en tres forats.
5. Marca un cop de llargada coneguda, i dos més seguits. Mira la traça.
6. Grava un swing de cara i un des de darrere amb l'app Càmera a 60 fotogrames, i analitza'ls. Apunta quant triga.
7. Crea el vídeo d'una ronda i envia'l per WhatsApp.
8. Mira quina bateria gasta una volta de 18 amb el GPS encès.
9. Obre El meu golfista, gira'l i prem Birdie!. Mira si va fluid.
10. Deixa la pantalla quieta tres minuts durant una ronda. No s'ha d'apagar.
11. Llegeix la targeta a ple sol, en mode clar i en mode fosc.
12. Comparteix la targeta d'una ronda i obre Com arribar-hi en dos camps.
13. Exporta una còpia a Fitxers i importa-la.
14. Amb Firebase activat: jugueu tres forats amb dos telèfons, un d'ells en mode avió durant un forat, i mireu que en tornar hi sigui tot.
15. Amb els comptes activats: crea'n un, entra en un segon aparell i mira que hi surti una ronda nova.
