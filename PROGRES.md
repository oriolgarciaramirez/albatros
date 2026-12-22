# Estat dels requisits

Versió 2.0.1, actualitzat el 22/12/2026. **Fet** vol dir construït i executat en proves automàtiques amb mides d'iPhone, amb Chromium i amb el motor de Safari (WebKit per a Linux). El que només es pot comprovar en un iPhone de veritat és a l'última secció.

| Requisit | Estat | Notes |
| --- | --- | --- |
| Nom, icona, pantalla d'arrencada, pantalla completa | Fet | Falta veure-ho instal·lat a l'iPhone |
| Sense connexió | Fet | Provat amb Chromium. WebKit per a Linux no permet simular-ho |
| Actualitzar des de la 1.1.1 sense perdre dades | Fet | Perfil, bossa, ronda acabada, ronda a mitges, preferit i preu, amb els dos motors |
| Comptes, sincronització i mode convidat | **Pendent d'activar** | Fet i provat contra l'emulador oficial de Firebase. Falta crear el projecte (passos al README) |
| Regles de Firestore | Fet | 5 tests contra l'emulador. Falta publicar-les al projecte |
| Català, castellà i anglès | Fet | Recorregut de l'app sense cap text per traduir |
| Tema, color, unitats, ordre de l'inici, què s'apunta | Fet | |
| Contrast i accessibilitat | Fet | 40 pantalles amb axe, clar i fosc, cap incidència |
| Preferits i filtres visibles | Fet | |
| Jugadors, targeta conjunta, cops, Stableford, match play, skins | Fet | |
| Partida en curs a tota l'app, desar, sortir, descartar, avisos | Fet | Avisos només amb l'app oberta |
| Fitxa: enllaços, targeta, llibre de forats, preus, requisits, opinions | Parcial | L'estructura és feta. Moltes dades són «No disponible» |
| Fonts amagades i pantalla de crèdits | Fet | |
| Estadístiques: on perdo cops i què practico | Fet | |
| Resum, temps i targeta per compartir | Fet | |
| Mode competició | Fet | |
| Fotos amb llicència | Pendent | Cap foto comprovada. Es mostra l'ortofoto |
| GPS i mesura de cops | Parcial | Provat amb ubicació simulada. Falta el camp |
| Pantalla encesa | Parcial | Falta provar-ho a l'iPhone (iOS 18.4 o posterior) |

Proves: 92 unitàries, 5 de regles, 27 fluxos i 6 de comptes per motor.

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
4. Marcar greens al camp amb l'app, o millorar-los a OpenStreetMap.

## Proves pendents a l'iPhone i al camp

1. Si ja tenies Albatros, exporta una còpia, actualitza i mira que hi siguin les rondes.
2. Instal·la l'app des de Safari i comprova que s'obre a pantalla completa, amb la icona i sense la barra del navegador.
3. Posa el mode avió, apunta 18 forats, tanca l'app del tot, reobre-la i mira que hi sigui tot.
4. Al tee, activa el GPS i compara la distància al centre del green amb un telèmetre o les marques del camp, en tres forats.
5. Mesura un cop de llargada coneguda.
6. Deixa la pantalla quieta tres minuts durant una ronda. No s'ha d'apagar.
7. Llegeix la targeta a ple sol, en mode clar i en mode fosc.
8. Comparteix la targeta d'una ronda i obre Com arribar-hi en dos camps.
9. Exporta una còpia a Fitxers i importa-la.
10. Amb els comptes activats: crea'n un, entra en un segon aparell i mira que hi surti una ronda nova.
