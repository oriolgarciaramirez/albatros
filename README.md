# Riu's Golf

App de golf i pitch and putt de Catalunya per a iPhone, en català, castellà i anglès. És una PWA estàtica a GitHub Pages. Les dades es desen primer al telèfon i, si s'activen els comptes, se sincronitzen amb Firebase (pla gratuït Spark).

App publicada: https://oriolgarciaramirez.github.io/albatros/

El repositori i l'adreça es diuen `albatros`, el nom de la versió 1. No es canvien, perquè qui ja la té instal·lada perdria les dades.

Per a qui juga, la guia és a [GUIA.md](GUIA.md). L'estat de cada requisit és a [PROGRES.md](PROGRES.md), les decisions a [DECISIONS.md](DECISIONS.md) i les fonts a [FONTS.md](FONTS.md).

## Activar els comptes i les partides compartides

Mentre `src/firebase.config.ts` tingui `CONFIG = null`, l'app funciona en mode convidat, la pantalla Compte ho diu i les partides compartides no surten enlloc. Per activar-los:

1. Entra a https://console.firebase.google.com amb un compte de Google.
2. Prem Crea un projecte i posa-hi `rius-golf`. No activis Google Analytics.
3. A Authentication, prem Comença, tria Correu electrònic/contrasenya, activa només la primera opció i desa.
   Després prem Afegeix un proveïdor nou, tria Anònim, activa'l i desa. Serveix perquè un company entri a una partida amb un codi, sense crear cap compte.
4. A Authentication, Configuració, Dominis autoritzats, afegeix `oriolgarciaramirez.github.io`.
5. A Firestore Database, prem Crea base de dades, edició Standard, ubicació `europe-southwest1` (Madrid), mode producció.
6. A la pestanya Regles, esborra el que hi ha, enganxa-hi tot el contingut de [`firestore.rules`](firestore.rules) i prem Publica.
7. A la configuració del projecte, a Les teves apps, prem la icona web `</>`, posa-hi `Riu's Golf` i registra-la sense Firebase Hosting.
8. Copia el bloc `firebaseConfig` a `src/firebase.config.ts`, en lloc de `null`.

Si ja tenies el projecte creat d'abans de la versió 2.9, torna a fer el pas 6: les regles han canviat.

No canviïs mai al pla Blaze: és el que demana targeta. El bloc `firebaseConfig` és públic per disseny. El que protegeix les dades són les regles.

## Corregir un camp sense instal·lar res

1. Obre la carpeta [`dades/camps`](dades/camps) a GitHub.
2. Prem el fitxer del camp, per exemple `terramar.json`.
3. Prem el llapis (Edit this file).
4. Canvia el valor.
5. Canvia també `font` (l'adreça web on ho has vist) i `verificat` (la data, en format `2026-12-22`) d'aquella dada.
6. Prem Commit changes.
7. Obre la pestanya Actions i espera la marca verda. Si surt vermella, la fitxa té un error i la versió publicada no canvia. Obre l'execució per veure quin camp falla.

El telèfon avisa quan hi ha la versió nova. Les correccions que l'usuari ha fet al telèfon tenen prioritat i no es toquen.

## Marcar tees i greens sobre l'ortofoto

La majoria de recorreguts encara no tenen els forats situats, i sense això no hi ha distàncies al green. El marcador és una pàgina per a ordinador: https://oriolgarciaramirez.github.io/albatros/marcador.html

1. Obre-la amb Chrome o Edge en un ordinador.
2. Tria un camp de la llista de l'esquerra.
3. Prem al mapa on és el tee del forat 1. Prem després al centre del green. Passa sol al forat 2.
4. Si t'equivoques, arrossega el punt o prem Ctrl Z.
5. Quan surti Tots els forats tenen tee i green, prem Exporta. Es baixa un fitxer amb el nom del camp, per exemple `aravell.json`.
6. Obre la carpeta [`dades/camps`](dades/camps) a GitHub i prem Add file, Upload files.
7. Arrossega-hi el fitxer i prem Commit changes. GitHub substitueix el d'abans.
8. Obre la pestanya Actions i espera la marca verda.

El progrés es desa sol en aquell navegador. Per canviar d'ordinador, prem Baixa una còpia del progrés i, a l'altre, Recupera una còpia. En vermell surt el que no es pot exportar, i en negre, forats on la distància no quadra amb la targeta: poden ser correctes si fan revolt.

Les distàncies funcionen tan bon punt es publica el fitxer. El relleu, els arbres i la vista en 3D d'un camp nou necessiten, a més, `eines/relleu.py`, `eines/contorns.py` i `eines/arbres.py`.

## Afegir un camp

1. Copia un fitxer de `dades/camps` d'un camp semblant i posa-li un nom nou en minúscules i amb guions: `nou-camp.json`.
2. Posa el mateix text al camp `id`.
3. Omple les dades. El que no sàpigues és `null` (o una llista buida `[]`), mai un valor aproximat ni copiat d'un altre camp.
4. Posa `font` i `verificat` a tot el que omplis.

No cal registrar-lo enlloc: la construcció llegeix tota la carpeta.

### Camps principals del fitxer

| Clau | Què hi va |
| --- | --- |
| `tipus` | `golf` o `pitch_and_putt` |
| `estat` | `obert`, `tancat` o `no_verificat`, amb el motiu a `estatNota` |
| `puntCoordenades` | `club` si el punt és l'entrada o la casa club, `centre` si és el mig del camp |
| `preus` | Una entrada per tarifa, en euros. `orientatiu: true` si no surt del club: es mostra amb ≈ |
| `preuVariable` | El club canvia el preu segons el dia o la demanda |
| `requisits` | Què demana el club per jugar: llicència, hàndicap, roba |
| `valoracions` | Nota, nombre d'opinions, plataforma, enllaç i data |
| `recorreguts` | Un per volta de 9 o 18 forats, amb els tees i els forats |
| `forats[].posicions` | Tee, entrada, centre i fons del green, i obstacles, en latitud i longitud |
| `procedencia` | Font i data de cada grup de dades |

La definició exacta és a `dades/esquema.json`. El validador comprova també la coherència: hàndicaps de forat repetits, sumes de par, coordenades fora de Catalunya, dates i preus.

## Actualitzar el catàleg de pals, boles i guants

Tot és a `public/cataleg.json`, un model per línia. Es pot editar des de la web de GitHub, com una fitxa de camp.

1. Obre `public/cataleg.json` i prem el llapis.
2. Copia la línia d'un model semblant i canvia'n les dades.
3. A `font`, posa-hi l'adreça de la pàgina **oficial del fabricant**. A `verificat`, la data d'avui.
4. Si la pàgina no diu l'any, els lofts o les vares, esborra aquell camp. No en posis cap d'aproximat.
5. Canvia la `data` del principi del fitxer.
6. Prem **Commit changes**. Si hi ha algun error, els tests ho aturen i no es publica.

`tipus` pot ser `driver`, `fusta`, `hibrid`, `ferro`, `wedge` o `putter`. `lofts` és una llista (`[9, 10.5, 12]`) o, per als ferros, un loft per número (`{"7": 32, "PW": 44}`). Una marca sense cap model comprovat pot sortir a `marques`: només serveix per escriure-la més de pressa.

## Canviar un text o afegir una traducció

El text en català s'escriu directament al codi, dins de tr`…`. Les traduccions són a `src/textos/es.ts` i `src/textos/en.ts`, amb el text català com a clau. `npm run textos` diu quins falten, i el desplegament s'atura si en falta algun.

## Treballar-hi en un ordinador

Cal Node 22.

```
npm ci
npm run dev        # servidor local
npm run valida     # només les fitxes
npm run textos     # traduccions que falten
npm run enllacos   # comprova els enllaços dels clubs
npm test           # càlculs, sincronització, còpies i migracions
npm run build      # valida, comprova tipus i construeix a dist/
npx playwright install chromium webkit
npm run e2e        # fluxos amb mides d'iPhone
```

Les proves de comptes i de regles fan servir l'emulador oficial de Firebase, que necessita Java 21. No toquen cap projecte real:

```
npx firebase-tools@15 emulators:start --project demo-rius --only auth,firestore
npm run regles
PROVES=1 npm run e2e
```

## Desplegament

Cada canvi a `main` executa `.github/workflows/desplega.yml`: tests, traduccions, fluxos amb Chromium, validació de fitxes, construcció i publicació. Si falla qualsevol pas, no es publica res. Les proves amb WebKit i les de comptes van a part i només informen.

La ruta base surt del nom del repositori. Si canvies el nom, l'adreça canvia, i l'app instal·lada amb l'adreça antiga deixa d'actualitzar-se.

## On és cada cosa

```
dades/camps/      una fitxa per camp
public/cataleg.json   models de pals, boles i guants, amb la font oficial
public/avatar/    figura d'home i de dona, cabells i textures, fets amb eines/avatar/ (la carpeta porta la versió)
public/relleu/    alçades de cada camp, fetes amb eines/relleu.py
public/contorns/  carrers, greens, búnquers i aigua d'OpenStreetMap
public/models/    model que troba el cos al vídeo (MediaPipe)
firestore.rules   qui pot llegir i escriure al núvol
src/lib/          càlculs purs, base de dades, sincronització, còpies, GPS, temps
src/avatar/       figura, bossa i pals en 3D
src/paisatge/     forats en 3D: terreny, cel, arbres, aigua i gespa
public/limits.json    límit de cada camp, d'OpenStreetMap
src/pantalles/    una pantalla per fitxer
src/marcador/     pàgina d'ordinador per situar tees i greens
src/textos/       traduccions
src/ui/           components, partida en curs, icones i mapes
tests/            tests unitaris
regles/           tests de les regles de Firestore
e2e/              fluxos amb Playwright
eines/            validadors, enllaços, contrast i generador d'icones
```

Canvis d'esquema de la base de dades: afegeix una versió nova a `src/lib/bd.ts` amb la seva migració. No modifiquis mai una versió ja publicada. Si afegeixes una taula que s'ha de sincronitzar, posa-la també a `src/lib/copia.ts` i a `firestore.rules`. `rastres` (recorregut caminat) i `directes` (estat de les partides compartides) són només del telèfon.

## Llicències de les dades

Les posicions deriven d'OpenStreetMap i es distribueixen amb ODbL 1.0. El detall és a [FONTS.md](FONTS.md).
