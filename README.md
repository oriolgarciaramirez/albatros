# Albatros

App de golf i pitch and putt de Catalunya per a iPhone, en català. És una PWA estàtica: no té servidor, ni comptes, ni claus. Les dades de qui la fa servir no surten del seu telèfon.

App publicada: https://oriolgarciaramirez.github.io/albatros/

Per a qui juga, la guia és a [GUIA.md](GUIA.md). L'estat de cada requisit és a [PROGRES.md](PROGRES.md), les decisions a [DECISIONS.md](DECISIONS.md) i les fonts a [FONTS.md](FONTS.md).

## Corregir un camp sense instal·lar res

1. Obre la carpeta [`dades/camps`](dades/camps) a GitHub.
2. Prem el fitxer del camp, per exemple `terramar.json`.
3. Prem el llapis (Edit this file).
4. Canvia el valor.
5. Canvia també `font` (l'adreça web on ho has vist) i `verificat` (la data, en format `2026-12-22`) d'aquella dada.
6. Prem Commit changes.
7. Obre la pestanya Actions i espera la marca verda. Si surt vermella, la fitxa té un error i la versió publicada no canvia. Obre l'execució per veure quin camp falla.

El telèfon avisa quan hi ha la versió nova. Les correccions que l'usuari ha fet al telèfon tenen prioritat i no es toquen.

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
| `preus` | Una entrada per tarifa, en euros |
| `recorreguts` | Un per volta de 9 o 18 forats, amb els tees i els forats |
| `forats[].posicions` | Tee, entrada, centre i fons del green, i obstacles, en latitud i longitud |
| `procedencia` | Font i data de cada grup de dades |

La definició exacta és a `dades/esquema.json`. El validador comprova també la coherència: hàndicaps de forat repetits, sumes de par, coordenades fora de Catalunya, dates i preus.

## Treballar-hi en un ordinador

Cal Node 22.

```
npm ci
npm run dev        # servidor local
npm run valida     # només les fitxes
npm test           # càlculs, targeta, còpies i migracions
npm run build      # valida, comprova tipus i construeix a dist/
npx playwright install chromium webkit
npm run e2e        # fluxos amb mides d'iPhone
```

## Desplegament

Cada canvi a `main` executa `.github/workflows/desplega.yml`: tests, fluxos amb Chromium, validació de fitxes, construcció i publicació. Si falla qualsevol pas, no es publica res. Les proves amb WebKit van a part i només informen.

La ruta base surt del nom del repositori. Si canvies el nom, l'adreça canvia, i l'app instal·lada amb l'adreça antiga deixa d'actualitzar-se. Abans, exporta les dades.

## On és cada cosa

```
dades/camps/      una fitxa per camp
src/lib/          càlculs purs, base de dades, còpies, GPS, temps
src/pantalles/    una pantalla per fitxer
src/ui/           components, icones i mapes
tests/            tests unitaris
e2e/              fluxos amb Playwright
eines/            validador de fitxes i generador d'icones
```

Canvis d'esquema de la base de dades: afegeix una versió nova a `src/lib/bd.ts` amb la seva migració. No modifiquis mai una versió ja publicada.

## Llicències de les dades

Les posicions deriven d'OpenStreetMap i es distribueixen amb ODbL 1.0. El detall és a [FONTS.md](FONTS.md).
