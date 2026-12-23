import { esIos, instalada } from '../lib/ganxos';
import { tr } from '../lib/i18n';
import { comptesActius } from '../lib/compte';
import { Avis, Fila, Grup, Pantalla } from '../ui/components';
import { Icona } from '../ui/Icona';
import { presenta } from '../ui/Obertura';

/** Passos d'instal·lació. Es fan servir al primer ús i a la pantalla d'ajuda. */
export const PassosInstalacio = () => (
  <ol className="passos">
    <li><span>{tr`A Safari, prem`} <b>{tr`Comparteix`}</b> <Icona nom="comparteix" mida={22} />. {tr`Si no el veus, prem abans el botó dels tres punts.`}</span></li>
    <li><span>{tr`Tria`} <b>{tr`Afegeix a la pantalla d'inici`}</b>. {tr`Potser has de desplaçar la llista cap avall.`}</span></li>
    <li><span>{tr`Prem`} <b>{tr`Afegeix`}</b> {tr`i obre l'app des de la icona nova.`}</span></li>
  </ol>
);

export function Ajuda({ nom = '' }: { nom?: string }) {
  return (
    <Pantalla titol={tr`Ajuda`} enrereA="/ajustos">
      <section className="grup"><h2>{tr`Instal·lar-la a l'iPhone`}</h2>
        {instalada() ? <Avis to="info" icona="fet">{tr`Ja la tens instal·lada.`}</Avis> : !esIos() && <Avis to="info">{tr`Aquests passos són per a l'iPhone. Obre aquesta mateixa adreça amb Safari al telèfon.`}</Avis>}
        <PassosInstalacio />
        <button type="button" className="boto suau" onClick={() => presenta({ mode: 'repas', nom })}>{tr`Torna a veure la presentació`}</button>
      </section>
      <Grup titol={tr`Preguntes`}>
        <Fila titol={tr`Funciona sense cobertura?`} detall={tr`Sí. Obre-la un cop amb connexió abans d'anar al camp. Els mapes només es veuen a les zones que ja has mirat.`} />
        <Fila titol={tr`Com apunto un cop?`} detall={tr`Prem el número gran si has fet el par, o el teu resultat. Per a xifres més altes, Altres cops.`} />
        <Fila titol={tr`Puc sortir a mitja partida?`} detall={tr`Sí. Es desa sola. Amb la barra de baix hi tornes, l'acabes o la descartes.`} />
        <Fila titol={tr`Com mesuro un cop?`} detall={tr`Activa el GPS i prem Pico aquí on tens la bola. Camina fins on ha anat, prem La bola és aquí i tria el pal. El cop següent ja surt d'aquell punt.`} />
        <Fila titol={tr`Com se sap quant he caminat?`} detall={tr`Amb el GPS activat i la targeta oberta. Si el telèfon es bloqueja, aquell tros no es compta.`} />
        <Fila titol={tr`El Coach és un professor?`} detall={tr`No. És un programa amb regles fixes. Mira la silueta del vídeo i les teves estadístiques, i diu fins on se'n pot refiar.`} />
        <Fila titol={tr`On surten els vídeos del swing si canvio de telèfon?`} detall={tr`Enlloc: només són en aquest telèfon i no entren a la còpia. Si en vols guardar un, grava'l amb l'app Càmera.`} />
        <Fila titol={tr`L'hàndicap que surt és l'oficial?`} detall={tr`No. És una estimació. L'oficial és el de la federació.`} />
        <Fila titol={tr`Què vol dir «No disponible»?`} detall={tr`Que no hem trobat la dada publicada. No posem mai un valor aproximat.`} />
      </Grup>
    </Pantalla>
  );
}

export function Privacitat() {
  return (
    <Pantalla titol={tr`Privacitat`} enrereA="/ajustos">
      <Grup titol={tr`En poques paraules`} farcit>
        <p>{tr`Les teves dades són teves. No hi ha publicitat ni eines de seguiment, i no es venen ni es comparteixen amb ningú.`}</p>
      </Grup>
      <Grup titol={tr`Què es desa i on`}>
        <Fila icona="pany" titol={tr`Sense compte`} detall={tr`Tot es queda en aquest telèfon.`} />
        {comptesActius && <Fila icona="nuvolfet" titol={tr`Amb compte`} detall={tr`També es desa una còpia a Firebase, un servei de Google, amb el teu correu, el perfil, la foto, la bossa, les rondes, els jugadors habituals i les notes. Només hi pot entrar qui té el teu correu i la contrasenya.`} />}
        <Fila icona="mira" titol={tr`Ubicació`} detall={tr`Es fa servir dins del telèfon per calcular distàncies. Amb el GPS activat, es desen els cops que mesures i el recorregut que camines. El recorregut no surt mai d'aquest telèfon.`} />
        {comptesActius && <Fila icona="persones" titol={tr`Partides compartides`} detall={tr`El teu nom, l'hàndicap i els resultats pugen a Firebase i els veu qui té el codi o l'enllaç. La posició i els cops mesurats només si ho actives, i només els de la partida. Qui l'ha creat la pot esborrar del servidor.`} />}
        <Fila icona="video" titol={tr`Vídeos del swing`} detall={tr`Es graven, es desen i s'analitzen en aquest telèfon. No es pugen enlloc, tampoc amb compte.`} />
        <Fila icona="diana" titol={tr`Reptes`} detall={tr`Quan reptes un amic, el teu nom i la marca van dins de l'enllaç. Els veu qui el rep.`} />
        <Fila icona="web" titol={tr`Serveis externs`} detall={tr`Per ensenyar el temps i els mapes, l'app demana dades d'aquell camp a Open-Meteo i a l'ICGC. Reben l'adreça d'Internet del telèfon, com qualsevol web.`} />
        <Fila icona="persones" titol={tr`Altres jugadors`} detall={tr`Si apuntes amics, demana'ls permís. El seu nom i hàndicap es desen com la resta de les teves dades.`} />
      </Grup>
      <Grup titol={tr`Els teus drets`} farcit>
        <p>{tr`Pots exportar-ho tot, corregir-ho i esborrar-ho quan vulguis des d'Ajustos. Si esborres el compte, s'esborren també totes les dades del núvol, i no es poden recuperar.`}</p>
      </Grup>
    </Pantalla>
  );
}

export function Credits() {
  const f = (titol: string, detall: string, href: string) => <Fila titol={titol} detall={detall} href={href} cap />;
  return (
    <Pantalla titol={tr`Crèdits`} enrereA="/ajustos">
      <Grup titol={tr`Mapes`} peu={tr`Les posicions de tees, greens, búnquers i aigua deriven d'OpenStreetMap i es distribueixen amb la mateixa llicència.`}>
        {f(tr`Institut Cartogràfic i Geològic de Catalunya`, tr`Mapa topogràfic, ortofoto, elevacions i alçada de la vegetació, CC BY 4.0`, 'https://www.icgc.cat')}
        {f('© OpenStreetMap', tr`Dades sota llicència ODbL 1.0`, 'https://www.openstreetmap.org/copyright')}
      </Grup>
      <Grup titol={tr`Temps`}>{f('Open-Meteo', tr`Previsió meteorològica, CC BY 4.0`, 'https://open-meteo.com/')}</Grup>
      <Grup titol={tr`Càlculs`} peu={tr`Sempre són una estimació no oficial. L'hàndicap oficial només el dona la federació.`}>{f('World Handicap System', tr`Regles del Sistema d'Hàndicap, edició 2024`, 'https://media.rfegolf.es/ArticulosDocumentos/REGLAS/Reglas%202024/2024%20Reglas%20del%20Sistema%20de%20HANDICAPS.pdf')}</Grup>
      <Grup titol={tr`Programari lliure`}>{([['React', 'MIT', 'https://react.dev'], ['Dexie', 'Apache 2.0', 'https://dexie.org'], ['MapLibre GL JS', 'BSD-3-Clause', 'https://maplibre.org'], ['Firebase JS SDK', 'Apache 2.0', 'https://firebase.google.com'], ['Three.js', 'MIT', 'https://threejs.org'], ['MediaPipe', 'Apache 2.0', 'https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker'], ['Workbox', 'MIT', 'https://developer.chrome.com/docs/workbox']] as const).map(([n, l, u]) => <Fila key={n} titol={n} detall={tr`Llicència ${l}`} href={u} cap />)}</Grup>
      <p className="nota" style={{ margin: '0 4px' }}>{tr`Riu's Golf no té cap relació amb els clubs ni amb les federacions. Preus i horaris poden canviar: confirma'ls amb el club.`}</p>
    </Pantalla>
  );
}
