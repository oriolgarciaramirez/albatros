# Estat dels requisits

Actualitzat el 22/12/2026. **Fet** vol dir construït i executat en proves automàtiques o revisat en captures amb mides d'iPhone. El que només es pot comprovar en un iPhone de veritat és a l'última secció.

| Requisit | Estat | Notes |
| --- | --- | --- |
| Tecnologia, base de dades amb migracions i desplegament automàtic | Fet | |
| Disseny: pestanyes, fulls, clar i fosc, àrees segures, 44 punts, format català | Fet | |
| Primer ús i instal·lació | Fet | |
| Inici | Fet | |
| Bossa | Fet | |
| Camps: mapa, llista, cercador, filtres i ordre | Fet | |
| Fitxa de camp | Fet | Moltes dades són «No disponible»; vegeu Dades |
| Fotos amb llicència | Pendent | Cap foto comprovada. Es mostra l'ortofoto |
| Jugar: configuració, pantalla de forat, final i compartir | Fet | Imatge i CSV |
| GPS i mesura de cops | Parcial | Provat amb ubicació simulada. Falta el camp |
| Pantalla encesa | Parcial | Falta provar-ho a l'iPhone (iOS 18.4 o posterior) |
| Estadístiques i consells | Fet | |
| Meteorologia | Fet | |
| Recomanador de pal | Fet | |
| Ajustos, exportar, importar i esborrar | Fet | |
| Càlculs amb tests | Fet | 65 tests unitaris |
| Mode competició | Fet | |
| Sense connexió i versions noves | Fet | Actualització provada amb dues versions reals, també amb una ronda en curs |

## Dades

78 camps: 39 de golf i 39 de pitch and putt.

| Grup de dades | Camps que en tenen |
| --- | --- |
| Nom, tipus, municipi, coordenades i font | 78 |
| Targeta (par per forat) | 45 |
| Preu de green fee | 29 |
| Horari | 20 |
| Alguna posició de green per al GPS | 17 |

**Completes (contacte, targeta, preus i horaris), 11**: Camprodon, Costa Brava, Fontanals, Montbrú-Moià, Taradell, Terramar, El Vallès Golf (golf); Can Cuyàs, El Vallès Golf P&P, La Garriga Best 18, Mas Torrellas (pitch and putt).

El repartiment pel territori queda parcial: totes 11 són de Barcelona o Girona. A 18 camps més només els falta una dada: l'horari a 12, el green fee a 3 i la targeta a 3. A Tarragona, la més avançada és Golf Costa Daurada (falta l'horari). A Lleida, Golf Lleida (falten preus i horaris, perquè el seu web rebutja les consultes automàtiques).

**No verificats, 9**: La Graiera, La Mola, Port del Comte, Sant Feliu, Sant Vicenç de Montalt (golf); L'Ampolla, Can Dragó, La Figuerola, Salardú (pitch and putt). No surten als directoris vigents de les federacions.

**Tancats, 2**: Bonmont i Can Sant Joan.

## Auditoria del 22/12/2026 (versió 1.1.1)

Corregit:

- Els pars d'un camp sense targeta s'havien de tornar a escriure a cada ronda, en 33 camps.
- En treure el telèfon de la butxaca, el GPS ensenyava uns segons la distància d'abans.
- Un buggy apuntat per l'usuari podia sortir com a preu de jugar al camp.
- Les notes es podien perdre si es tancava el full amb el teclat obert.
- No es podia esborrar el resultat d'un forat, només canviar-lo o desfer-lo.
- Una pantalla que fallava deixava l'app en blanc.
- El botó Actualitza no feia res si era la primera sessió.
- Cada toc rellegia tot l'historial. Amb 300 rondes i un processador quatre vegades més lent, el bloqueig ha passat d'uns 140 ms a cap de mesurable.
- Quatre preus de Golf Costa Daurada i un del seu pitch and putt no coincidien amb el web.

Afegit: evolució de les rondes, distància a qualsevol punt del mapa, acompanyants habituals, 18 forats a dues voltes, preus o horaris d'11 camps més i avís quan la ruta porta al centre del camp.

## Com continuar

1. Trucar o escriure als clubs per als preus i horaris que falten, començant per Costa Daurada i Lleida.
2. Afegir targetes de pitch and putt a mesura que la federació o els clubs les publiquin.
3. Marcar greens al camp amb l'app, o millorar-los a OpenStreetMap.

## Proves pendents a l'iPhone i al camp

1. Instal·la l'app des de Safari i comprova que s'obre a pantalla completa, amb la icona i sense la barra del navegador.
2. Posa el mode avió, apunta 18 forats, tanca l'app del tot, reobre-la i mira que hi sigui tot.
3. Al tee, activa el GPS i compara la distància al centre del green amb un telèmetre o les marques del camp, en tres forats.
4. Mesura un cop de llargada coneguda.
5. Deixa la pantalla quieta tres minuts durant una ronda. No s'ha d'apagar.
6. Llegeix la targeta a ple sol, en mode clar i en mode fosc.
7. Apunta el percentatge de bateria al forat 1 i al 18, amb el GPS activat.
8. Exporta una còpia a Fitxers i importa-la.
9. Prem Com arribar-hi en dos camps i comprova la destinació.
