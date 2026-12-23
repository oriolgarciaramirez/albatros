# Decisions

Detalls que l'encàrrec no fixava, i què s'ha triat.

## Producte

- **Nom**: Riu's Golf des de la versió 2. El repositori, l'adreça i la base de dades interna conserven el nom Albatros perquè qui ja la té no perdi res.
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

## Versió 2

### Comptes i sincronització

- **Una base de dades per usuari** al telèfon. Així, en canviar d'usuari no es pot veure res de l'anterior.
- **Convidat**: es pot fer servir tot sense compte. En crear-ne un, es pot triar si es pugen les dades del telèfon. El convidat només es buida quan tot és al núvol.
- **Mateix registre canviat a dos telèfons**: es barregen camp per camp i forat per forat. Si tots dos han canviat el mateix valor, guanya l'últim que puja. Una edició guanya sobre un esborrat.
- **Tancar la sessió** esborra les dades del telèfon si són al núvol. Si en queden per pujar o no es pot comprovar, es queden al telèfon i es pugen en tornar a entrar. L'espera té un límit de temps.
- **Recuperar la contrasenya** respon el mateix tant si el correu té compte com si no, per no revelar qui n'és usuari.
- **Correu sense verificar**: es pot entrar igualment. Si el correu està mal escrit, no es podrà recuperar la contrasenya.
- **Foto de perfil** reduïda i desada amb el perfil. Firebase Storage demana targeta i no es fa servir.

### Joc

- **Diverses partides obertes**: es permeten. La partida es veu a tota l'app en una barra sobre les pestanyes.
- **Avisos**: dins de l'app (ratxes de vent, pluja, posta de sol, forats sense apuntar, partida oblidada). Les notificacions amb l'app tancada necessiten un servidor i no se'n fan.
- **Match play**: l'usuari contra cada rival per separat, amb la diferència d'hàndicaps sobre el més baix.
- **Skins**: un empat acumula el forat per al següent. No hi ha diners.
- **Millor i mitjana** d'un camp: només amb rondes completes de 18 forats.
- **On perdo cops**: la suma de les parts dona exactament els cops sobre el par. No es compara amb cap referència de professionals.

### Fitxes

- **Fonts amagades**: la fitxa no diu d'on surt cada dada. La font i la data són al fitxer del camp. Les atribucions obligatòries són al mapa, a la foto, al costat del temps i a Crèdits.
- **Preus orientatius**: quan el club no publica el preu i una guia de golf sí, es mostra amb ≈ i una nota. Serveixen per filtrar i ordenar, però no compten com a preu del club.
- **Opinions**: només la nota mitjana, el nombre i l'enllaç a la plataforma, si n'hi ha tres o més. Cap text copiat.
- **Preus contradictoris**: «No disponible», com a Sant Cugat.
- **Dades de fa més de 6 mesos**: surt un avís, sense la data.
- **Webs morts o que han canviat de propietari**: no s'enllacen.

### Idioma i aspecte

- **El català és la clau** de les traduccions. Els noms de camps, clubs i municipis no es tradueixen.
- **Canviar d'idioma** torna a muntar la pantalla. El que ja s'ha apuntat no es perd.
- **Interruptors**: fan servir el control natiu de Safari. En altres navegadors es veu un de dibuixat.

## Partides compartides

- **Primer el telèfon.** Cada mòbil escriu sempre a la seva base de dades i un motor a part ho compara amb el núvol. Sense cobertura es juga igual i, en tornar, es puja el que falta.
- **Cap conflicte es resol sol.** Cada resultat té un número de versió que puja d'un en un, i les regles del servidor ho exigeixen. Si dues persones han escrit coses diferents al mateix forat, es mostren totes dues i es tria. Els putts que només sap un no són cap conflicte.
- **Una entrada que falta no és un esborrat.** Esborrar un resultat deixa l'entrada buida. Va sortir d'una prova de tensió: una lectura vella de la targeta podia fer pujar un esborrat i un forat desapareixia a tots els mòbils.
- **Sense correu.** Qui entra amb un codi fa servir una identitat anònima de Firebase, separada del compte. Si s'esborren les dades del navegador, es perd i cal tornar a entrar.
- **Codi de vuit caràcters.** Les partides no es poden llistar: només s'hi arriba sabent-ne el codi. Amb l'enllaç es veuen els resultats i els noms; la posició i els cops, mai: les regles només els deixen llegir a qui juga.
- **La posició va apagada de sortida.** S'envia com a molt cada 30 segons i s'esborra del servidor en apagar-la o en marxar.
- **Quatre jugadors i 36 hores.** Passat aquest temps no s'hi pot escriure. Qui l'ha creat l'esborra quan vol, i l'app ho fa sola al cap d'una setmana si la torna a obrir.
- **Consum.** El límit gratuït és de 20.000 escriptures i 50.000 lectures al dia. Càlcul, no mesura: una volta de quatre de quatre hores i mitja, amb tothom compartint posició i sense parar de moure's, faria com a molt unes 2.300 escriptures i 12.000 lectures. Hi cabrien quatre partides així al dia, i unes nou sense posicions. En arribar al límit, el directe s'atura fins l'endemà i les targetes continuen.
- **L'activitat no necessita núvol.** Temps, ritme, distància i cronologia surten de la targeta. El ritme surt dels forats acabats; en una ronda apuntada un altre dia no se'n diu cap.

### Estadístiques que no hi són

- **Strokes gained.** Calen dues dades que l'app no té: la situació de cada cop (carrer, rough, búnquer, green) amb la distància que quedava, també en els putts, i una taula de referència de cops esperats que es pugui fer servir. Sense això, el número seria inventat.
- **Densitat de cops.** Surt a partir de 12 cops. Amb menys, es mostren els punts sols.

### Marcador de camps

- És una pàgina a part, no va amb l'app del telèfon i no necessita cap instal·lació.
- Es parteix del fitxer del repositori i només en canvien les posicions, la seva font i la llista de fonts. Un test ho comprova amb tots els camps.
- Mentre en quedi alguna posició d'OpenStreetMap, es conserva la seva atribució.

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

### Mapes

- **Per què s'ha canviat la solució**: abans eren imatges ja pintades per l'ICGC. No es podien girar amb el text dret, ni aixecar el terreny, ni pintar-hi golf, ni fer-ne un mode fosc. Ara són tessel·les vectorials del mateix ICGC amb un estil propi, l'ortofoto i el model d'elevacions de 5 m. Tot és CC BY 4.0, sense clau ni cost.
- S'ha mirat Apple MapKit JS (demana compte de desenvolupador de pagament) i MapTiler o Mapbox (clau i quota). Queden fora pel requisit de cost zero.
- El límit de 73 dels 78 camps surt d'OpenStreetMap (`eines/limits.py`). Només s'accepta si conté la posició del camp o és a menys de 250 m.

### Forats en 3D

- El terreny, els arbres i l'aigua són reals (LiDAR de l'ICGC i OpenStreetMap). L'espècie dels arbres, la gespa i la sorra són una recreació, i la pantalla ho diu.
- Els búnquers s'enfonsen fins a 75 cm i l'aigua es posa a l'alçada de la vora: el LiDAR no en dona la fondària.
- Només tenen vista 3D els forats amb tee i green situats.
- La portada es dibuixa un cop per forat i franja del dia, i es desa. Si l'aparell no té acceleració gràfica, queda el fons senzill.

### Rondes de 9 forats: aturat fins a tenir les dades

La regla 5.1b del WHS 2024 (RFEG, pàg. 52-53) fa el diferencial de 18 sumant el diferencial dels 9 forats jugats i el resultat esperat dels altres 9. Falten dues coses, i no s'ha posat cap aproximació:

1. **La fórmula del resultat esperat.** El document la defineix (pàg. 17), però només diu que el càlcul «està automatitzat» (procediment 3.2b/1, pàg. 42). La USGA tampoc no la publica. Hi ha fórmules que en circulen, deduïdes per tercers. Es pot demanar al comitè d'hàndicaps de la RFEG o de la Federació Catalana.
2. **El course rating i l'slope de cada volta de 9 forats, per tee.** La regla 2.2b els exigeix, i partir per la meitat els de 18 no és vàlid. Les fitxes només tenen els de 18. Els té el club, a la targeta o a la taula de valoració de la federació.

Mentrestant, la ronda de 9 forats es desa, surt a les estadístiques i explica per què no compta.

### Distàncies i relleu

- Les distàncies fan servir els radis de l'el·lipsoide GRS80. Comparades amb la geodèsica exacta, l'error és de menys d'1 cm a l'escala d'un camp.
- La mitjana del GPS no promet mai més precisió que les lectures: els seus errors s'assemblen entre ells durant minuts.
- No compta un cop amb més de 15 m d'imprecisió, impossible, o molt lluny de la resta del pal. El típic és la mediana, a partir de 5 cops. L'el·lipse, a partir de 8, i inclou uns tres de cada quatre.
- Alçades: contra 136 punts exactes de l'ICGC, el desnivell de tee a green té un error típic (mediana) de menys de 15 cm i un màxim d'1 m.
- Pendents del green: es van comparar dos vols LiDAR independents en 36 greens. Amb finestres de 2 m de radi difereixen menys de 0,5 punts en 9 de cada 10 casos. Si un green té massa soroll, no s'hi dibuixa res.
- «Juga com a»: metres, més desnivell segons l'angle de caiguda habitual, més vent (0,62 % per km/h en contra i 0,31 % a favor). És orientatiu.

### Coach

- Es va provar amb vídeos de la figura 3D, on se sap la veritat (3,1 a 1). L'anàlisi va donar entre 2,6 i 3 a 1. Per això el tempo té confiança mitjana.
- El desplaçament de malucs i la rotació vistos de cara es desvien massa: surten amb confiança baixa, sense jutjar-los.
- No es diu res de la velocitat de la bola, la cara del pal ni la trajectòria.
- El pla reparteix el temps segons els cops que es perden a cada lloc, amb un mínim del 10 % per a cadascun.

### Reptes i vídeo

- El repte sencer va dins de l'enllaç. Sense servidor no es pot comprovar si algú menteix, i la pantalla ho diu.
- La marca pròpia surt de les rondes i els jocs apuntats després d'acceptar. No s'escriu a mà.
- El vídeo es grava en temps real des del dibuix. Al mapa, la línia contínua són cops marcats, i la de punts, el recorregut del forat.

### Bossa

- El catàleg només diu el que deia la pàgina oficial. Les vares són les que ofereix el fabricant, perquè gairebé cap no diu quina és la de sèrie.
- **Sense logotips**: Callaway prohibeix fer servir els seus logotips sense permís, i el centre de mitjans de Titleist només els cedeix per a ús editorial (consultat el 23/12/2026). Dels altres no s'ha trobat cap permís que cobreixi una app. El nom de la marca, en text, sí que es fa servir per identificar el material. Si un fabricant dona permís per escrit, es poden afegir.
- La bossa i els pals 3D tenen materials PBR i detalls de construcció reals, però són un disseny propi amb la placa «RG». Imitar un model concret seria copiar-ne el disseny.
- El coach de material explica buits i solapaments i no recomana mai cap model.

### Golfista

- L'usuari ha triat l'estil 2, el de col·lecció: cap gran i acabat brillant.
- El 3D en viu només és a la pantalla del golfista. A la resta hi ha un retrat que es dibuixa un sol cop i es desa al telèfon, i es refà quan canvia la figura o la bossa. Estalvia bateria i memòria.
- Els retrats no es pugen al núvol ni entren a la còpia, perquè es poden tornar a fer. El que l'usuari ha triat sí que hi va, amb el perfil.
- Esquerrà o dretà és una sola dada, compartida amb el Coach.
- Els noms dels colors i les formes són genèrics. No hi ha cap marca ni logotip a la roba.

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
- **Actualitzacions**: l'usuari les accepta. L'avís no surt mentre es juga ni si hi ha una ronda començada en les últimes 12 hores. Si tanca l'app del tot i la torna a obrir, iOS pot carregar la versió nova igualment; la ronda no canvia, perquè porta la seva còpia del camp.
- **Barra d'estat d'iOS** amb l'estil `default`: l'alternativa translúcida posa text blanc sobre el fons clar.
- **Doble escriptura de la ronda**: IndexedDB és asíncrona, i una prova va perdre l'últim toc quan l'app es tancava just després. Cada canvi s'escriu abans a localStorage i es recupera en tornar a obrir.
- **Marcar un cop demana una posició nova**, amb `maximumAge: 0`. També es descarta la que Safari dona d'entrada si la seva hora és d'abans del toc. S'espera fins a 8 segons una lectura de ±15 m o millor. Si no arriba, l'app ho pregunta i no desa res pel seu compte.
- **Desfer** torna alhora la ronda i el punt de sortida. No toca les notes, el mode competició ni les posicions corregides, que no formen part del que es desfà.
- **Vibració**: Safari no té `navigator.vibrate`, i des d'iOS 26.5 un programa tampoc no pot fer servir el truc de l'interruptor amagat. Els interruptors de l'app són els natius, que sí que responen al dit. La resta de controls fan un pols visible, i a Android, a més, una vibració curta.
- **Posició del GPS caducada**: en tornar a l'app, una lectura de fa més de 10 segons es descarta. Amb més de 20 segons sense lectures, surt un avís.
- **Pantalla que falla**: en lloc de quedar en blanc, l'app ho diu i deixa exportar les dades.
- **Política de seguretat (CSP)**: l'app només pot connectar amb l'ICGC, Open-Meteo i els tres servidors de Firebase que fan falta per als comptes.
- **Avisos de `npm audit`**: 4 de gravetat moderada a `glob` i `minimatch`, dins de `vite-plugin-pwa`. Només s'executen en construir i no arriben al telèfon. L'arranjament automàtic proposa tornar a una versió antiga, i no s'ha aplicat.
- **WebKit al desplegament**: s'executa a part i no bloqueja, perquè la versió per a Linux no és exactament la de l'iPhone.

## 2.10.0 · Mapa de Catalunya (23/12/2026)

- **Mapa general propi.** Les tessel·les vectorials de l'ICGC pesen entre 0,7 i 2 MB cadascuna quan es veu tot el país: tardaven i deixaven el mapa buit. Ara, per sota del zoom 11, el mapa és una imatge feta per nosaltres amb les mateixes dades (relleu, boscos, rius, carreteres i comarques) i els noms van a part, en un fitxer de 38 KB. A partir del zoom 11 tornen les tessel·les vectorials, que ja són lleugeres.
- **Sempre clar.** El mapa ja no s'enfosqueix amb el tema fosc: els controls sí.
- **Pantalla sencera.** La cerca i els filtres suren a sobre. Els noms s'aparten de les marques.
- **El golfista ja no repeteix el swing** a cada canvi: només quan es prem el botó.

## 2.11.0 · Golfista realista (23/12/2026)

- **Proporcions i cara de persona.** La figura anterior era una caricatura. Ara la pell, els ulls, les celles, el cabell, la roba i les sabates surten del paquet de recursos CC0 de MakeHuman. Les textures es guarden sense color propi: el to de pell, de cabell i de roba els posa l'usuari.
- **Pesa menys.** De 1,3 MB de malles a uns 400 kB per figura, amb cada cabell en un fitxer a part que només es baixa si es tria. Ja no es baixa res del golfista en instal·lar l'app.
- **Vestir no és tornar a crear.** Un canvi de color no toca cap malla. Un canvi de cabell, barba o complexió refà només el cos, dins de la mateixa escena i sense començar cap gest.
- **Es mou com una persona:** respira, canvia el pes de cama, mira el camp, parpelleja i somriu quan ho celebra.
- **Sense targeta gràfica** la pantalla comença amb la imatge fixa. Si el telèfon va just, baixa la resolució i, si cal, es queda quiet en repòs.
- El cinturó ja no es tria: el polo el tapa. En lloc seu es tria la sola de les sabates.

## 2.12.0 · Làser dins de l'app (23/12/2026)

- **Què és i què no.** Safari no deixa que una app web faci servir el LiDAR ni cap làser del telèfon. L'app ho diu i mesura de dues maneres reals: apuntant (GPS, brúixola i contorns del forat) i amb òptica (els píxels que ocupa una bandera de 2,13 m a la imatge).
- **Sempre amb marge.** Sense calibrar, la focal es dona per 26 mm equivalents amb un 10 % de marge. El calibratge fa servir la inclinació del telèfon entre dues línies i el baixa a l'1,5 %.
- **Brúixola de l'iPhone.** Només es llegeix amb el telèfon inclinat, que és quan és fiable; després se segueix el gir amb el giroscopi. Amb «Miro la bandera» s'alinea a mà.
- **Sense desnivell.** El làser mostra distància real i prou, també en mode competició.
- Rècords deixa el lloc a Làser a l'inici. Continua a Estadístiques.

## 2.13.0 · Vídeo cinematogràfic (23/12/2026)

- **Quinze segons com a màxim.** Arribada volant al forat, swing amb càmera lenta a l'impacte, els dos millors moments sobre el terreny de debò i les xifres. Als camps sense forats situats, la càmera cau des de tot Catalunya fins al club i surt la targeta.
- **Es codifica imatge a imatge** amb WebCodecs (`mp4-muxer`, MIT): no se'n perd cap encara que el telèfon vagi just. Sense WebCodecs es grava el llenç en temps real, amb pausa mentre es prepara cada escena.
- **Es crea sol** en obrir el full, es veu mentre es fa i queda desat mentre l'app és oberta.
- **Res inventat.** De cada cop només se sap d'on surt i on arriba: l'alçada de la traça és il·lustrativa. Si no hi ha cops marcats, no es dibuixa cap traça. Una xifra que no s'ha apuntat no surt.
- Sense targeta gràfica o sense connexió es fa el vídeo en pla d'abans, també retallat a quinze segons.
- **Portades ja fetes.** El forat de l'inici el dibuixava cada telèfon en obrir l'app, i l'encallava una estona. Ara són 33 imatges fetes amb `eines/portades`, tres per camp. Els retrats del golfista esperen que ningú no toqui la pantalla.
- **Instal·lar pesa un 38 % menys** (de 7,6 a 4,7 MB): relleu, arbres i contorns es baixen en entrar al camp, i el codi que no tothom fa servir, quan es demana.
- **3D amb ritme** (`src/lib/ritme.ts`): un sol dibuix per imatge, menys resolució mentre es mou si el telèfon no hi arriba i sencera quan s'atura. En obrir un forat el terreny es calculava tres cops; ara un.
- **Fotos dels clubs.** Només amb llicència lliure i comprovada: Wikimedia Commons en té de 12 dels 78 clubs. No es copien les dels webs dels clubs. L'usuari en pot afegir de seves, que es queden al telèfon i no entren a la còpia ni al núvol.

## 2.14.0 · Compartir, swing i física del vol (23/12/2026)

- **Compartir activitat** (`src/lib/compartir.ts`, `src/ui/Compartir.tsx`). La vista prèvia és el fitxer: el mateix llenç es veu i es baixa. Les plantilles amb fons transparent no porten cap imatge. La distància només surt si el telèfon ha seguit el camí; la durada, si la ronda es va apuntar jugant. Un tall del GPS no s'uneix amb una línia.
- **Crèdits a les imatges.** La plantilla Recorregut porta «© OpenStreetMap» només quan dibuixa els forats. La foto aèria i el 3D porten també l'ICGC. A l'app no hi ha cap altra menció que les obligatòries.
- **Un sol vol** (`src/lib/vol.ts`). Mapa, 3D, foto i vídeo dibuixen el mateix càlcul: gravetat, resistència i sustentació a passos fixos de 1/120 s, contacte exacte amb el terreny, bots i rodolament. Els coeficients s'han ajustat a 23 pals publicats per TrackMan (error mitjà del vol, 1,9 %; màxim, 4,5 %).
- **Marcat i previst no es confonen.** Línia plena: un cop marcat, que comença i acaba exactament on es va marcar; l'altura del mig és calculada i es diu. Línia de punts: previsió amb la distància que tens apuntada per a aquell pal, sobre el terreny de debò i sense vent. En competició no hi ha previsió.
- **Swing** (`src/avatar/swing.ts`). Cada tipus de cop té postura, bola, amplada i tempo. La postura es resol perquè el pal toqui a terra amb el seu angle, i la cara del pal passa per la bola a l'instant de l'impacte. La vara es descriu per l'angle dins del pla del swing i això dona una acceleració seguida. És un model general; no analitza ningú.
- **No s'ha fet**: adaptar la postura al pendent. El golfista surt sempre en un escenari pla, i a la pantalla de forat no hi és per decisió de l'usuari.
- **Menys dibuixos.** La bossa i els pals del golfista s'ajunten per material (`src/avatar/fusiona.ts`): de 775 a 117 dibuixos per imatge, amb els mateixos triangles.
- **Pantalla de forat**: l'avís d'ubicació és una barra d'una línia que es pot tancar, i el resultat va abans que les eines.
- **Vídeo** també apaïsat, i a 1080 × 1920 o 1920 × 1080 si el telèfon té WebCodecs i va sobrat.

## 2.15.0 · Menys opcions, mans de debò i mapa ràpid (23/12/2026)

Tot surt d'un encàrrec de l'usuari, i mana sobre les decisions anteriors que el contradiuen.

- **Mans.** Els dits es doblegaven sobre un eix que es tornava a calcular a cada articulació, i a partir de 90° es tornaven a obrir: per això la mà semblava una manyopla. Ara l'eix és fix, el puny tanca i cada dit porta la seva ombra (`eines/avatar/fes.py`, `public/avatar/v4`).
- **Pal a terra.** En repòs i celebrant, el cap del driver toca a terra i la mà envolta la punta del grip. L'altra mà fa el puny.
- **Menys opcions.** Fora complexió i musculatura: tothom té les de sèrie, també qui les havia canviat. Queden figura, pell, cabell, barba, polo, pantalons i gorra.
- **Simulació dels cops fora**: els dotze tipus de swing d'El meu golfista i el vol previst del forat en 3D. Els cops marcats per l'usuari es continuen dibuixant. El swing del driver queda només dins del vídeo.
- **Sempre verd.** Sense tria de color ni de tema. El clar i el fosc segueixen el telèfon.
- **Castellà per defecte**, digui el que digui l'idioma del telèfon. Les versions anteriors desaven «ca» encara que ningú no l'hagués triat, i no es pot saber qui el va triar: tots passen a castellà un cop. Una tria feta a partir d'ara es conserva (`idioma-triat`).
- **Bossa només en 3D.** Mentre es prepara surt l'última imatge 3D que se'n va fer, mai un dibuix pla. Els pals van per tipus.
- **Mapa.** Els mosaics de l'ICGC dels zooms 11 a 13 pesen uns 230 kB cadascun, i són els que es travessen en acostar-se. Ara, fins al zoom 14 es fa servir el mapa propi (un zoom més, 16 MB al servidor, es baixa per trossos), i cada camp té una imatge d'uns 130 kB que surt mentre arriba el detall. Mesurat amb el mateix gest fins a Terramar: de 26 fitxers i 7,2 MB de l'ICGC a 4 fitxers i 0,17 MB. En tocar una bandera el mapa s'hi acosta directament. «Vola-hi» desapareix.

## 2.16.0 · Golfista per peces, gestos de mapa, vídeo i targetes (23/12/2026)

Tot surt de dos encàrrecs de l'usuari. El segon, sobre els avatars Mii, mana sobre la part del primer que parla del golfista.

- **Golfista per peces.** La referència és un sistema, no un disseny: cap gran, cos simple i una cara feta de peces que es trien i es mouen, giren i canvien de mida. Les formes (`src/avatar/peces.ts`), les proporcions i els materials són propis, i no hi ha cap avatar ni cap peça copiada. Tornen l'estatura i la complexió, que la 2.15.0 havia tret, perquè l'encàrrec nou les demana. Aniversari, creador i preferit no hi són: no fan res en una app de golf.
- **Cap model baixat.** El cos, el cap, el cabell i la barba es calculen al telèfon amb volums fosos (`sdf.ts`) i flocs esculpits (`cabell.ts`). Desapareixen `public/avatar` i el generador amb MakeHuman, i amb ells més d'un mega de baixada la primera vegada. Un golfista d'una versió anterior conserva figura, pell, cabell, barba, ulleres i roba.
- **Només swing.** La celebració desapareix. En repòs el pal toca a terra. Les postures del swing es van buscar perquè el pal i les mans no travessin un cap més gran, i un test ho comprova amb totes les complexions extremes.
- **Un sol reconeixedor de gestos** (`src/lib/gestos.ts`) per a tots els 3D: un dit, dos dits, doble toc i doble toc amb arrossegament. Els avisos del navegador arriben dit per dit, i decidir amb el primer feia passar una inclinació ràpida per un pinçament: ara s'espera saber què ha fet l'altre dit. Un pinçament no gira fins a 9 graus. El forat en 3D es mou amb el terreny enganxat sota els dits (`camera3d.ts`).
- **Mapes.** Mateixos ajustos a tots quatre: més inèrcia, marge de vuit píxels per distingir un toc d'un arrossegament, nord que s'enganxa i una brúixola que només surt quan cal. Inclinar amb dos dits activa el relleu sense moure la càmera.
- **Un sol bucle de dibuix** (`src/lib/ritme.ts`): dibuixa només quan alguna cosa es mou, i si el telèfon no hi arriba baixa la resolució mentre dura el moviment.
- **Vídeo.** El golfista és dins del forat de debò, amb la seva ombra. Fons desenfocat, estela de moviment calculada amb imatges intermèdies, càmera lenta a l'impacte i fosos entre plans. Als camps sense forats situats, el fons és un prat neutre que no pretén ser el camp. Puja de 6 a 8 Mb/s de base.
- **Targetes per compartir** (`src/lib/targetes.ts`). De les captures de Strava se'n pren el principi (una xifra gran, etiquetes petites, molt d'aire, el fons que tu vulguis), no el dibuix. El llenguatge és el d'una targeta de golf: cercle per sota del par, quadrat per sobre, línia acumulada respecte al par. Un percentatge sempre diu sobre quants forats. La comparació només fa servir rondes acabades, anteriors, senceres i amb els mateixos forats, i del mateix camp si n'hi ha dues o més. El que no s'ha apuntat no surt.

## 2.16.1 · Històries transparents (23/12/2026)

- En format Història, les targetes surten d'entrada com a PNG amb fons transparent. Publicació i Quadrat continuen amb fons verd. Cada grup de formats recorda el seu fons, i verd, clar i foto es poden triar igualment.
- Amb fons transparent, **Copia** passa a ser el botó principal: enganxar la imatge a la història és el camí que conserva la transparència. No s'ha provat a l'Instagram d'un iPhone real.
- La foto aèria i el forat en 3D són imatges senceres i no poden ser transparents.

## 2.17.0 · Presentació i instal·lació guiada (23/12/2026)

- La presentació és un dibuix en canvas 2D amb perspectiva feta a mà: no carrega cap imatge, vídeo ni el motor 3D, i funciona sense connexió des del primer cop.
- Surt un cop al navegador (convida a instal·lar) i un cop a l'app instal·lada (porta a les dades), i acaba amb una salutació amb el nom. Qui ja estava configurat no la veu. Es pot tornar a veure des d'Ajuda.
- Sempre es pot saltar. Amb el moviment reduït del telèfon es mostra un sol fotograma fix.
- El repositori és públic: la salutació diu "Riu", que ja és el nom de l'app, fins que la persona escriu el seu nom, que es desa només al telèfon.
- L'iPhone no deixa instal·lar des d'un botó: es dibuixa un telèfon que ensenya on tocar a cada pas. A Android, quan el navegador ho ofereix, hi ha un botó d'un sol toc.

## 2.18.0 · El cop de l'Albert (23/12/2026)

- La bola entrava tres vegades: la mateixa escena sortia al navegador, a l'app instal·lada i al final. Ara el cop es veu una sola vegada, al navegador; l'app instal·lada i el final ensenyen la targeta de jugador.
- El cop el fa ell (dit cap amunt o botó); si no toca res, surt sol al cap de 8 segons. Quatre plans: tee, seguiment de la bola, primer pla de la copa i camp en repòs.
- Els sons es generen al moment, només després d'un toc; l'interruptor de silenci de l'iPhone els calla.
- La salutació i el camp del nom diuen "Albert" per defecte, a petició de l'usuari. El nom de pila queda visible al repositori públic; el cognom no s'hi escriu enlloc més que al nom de l'app.
- Al Safari de l'iPhone una fletxa assenyala on és el botó de debò (dins dels tres punts des del Safari 26).
- La pantalla final ja no s'aparta sola: la targeta es queda fins que es toca.

Correcció 2.18.1: al motor de Safari la targeta de jugador ensenyava el dors (només el logo). Ara té una sola cara i no gira més de 90°.
