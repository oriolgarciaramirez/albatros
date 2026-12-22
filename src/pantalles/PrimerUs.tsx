import { useState } from 'react';
import { bd, canviaPerfil } from '../lib/bd';
import { llegeixHandicap } from '../lib/format';
import { esIos, instalada } from '../lib/ganxos';
import type { Perfil } from '../tipus';
import { Avis, FilaText, FilaTria, Grup, Segment } from '../ui/components';
import { Icona } from '../ui/Icona';

export const COLORS_TEE = [['negre', 'Negres'], ['blanc', 'Blanques'], ['groc', 'Grogues'], ['blau', 'Blaves'], ['vermell', 'Vermelles'], ['rosa', 'Roses'], ['taronja', 'Taronges'], ['verd', 'Verdes']].map(([v, t]) => ({ v: v!, t: t! }));

export function PrimerUs({ perfil }: { perfil: Perfil }) {
  const [salta, setSalta] = useState(() => instalada() || sessionStorage.getItem('navegador') === '1');
  return salta ? <Configura perfil={perfil} /> : <Installa segueix={() => { try { sessionStorage.setItem('navegador', '1'); } catch { /* mode privat */ } setSalta(true); }} />;
}

function Installa({ segueix }: { segueix: () => void }) {
  return (
    <main className="pantalla">
      <img src={`${import.meta.env.BASE_URL}icona-192.png`} alt="" className="portada" />
      <h1 className="titol-gran">Posa Albatros a la pantalla d'inici</h1>
      <p style={{ color: 'var(--text2)' }}>Fes-ho abans de començar. L'app instal·lada i Safari desen les dades per separat, i el que apuntis aquí no passaria a l'app.</p>
      {!esIos() && <div style={{ marginTop: 16 }}><Avis to="info">Aquests passos són per a l'iPhone. Obre aquesta mateixa adreça amb Safari al telèfon.</Avis></div>}
      <ol className="passos">
        <li><span>A Safari, prem <b>Comparteix</b> <Icona nom="comparteix" mida={22} />. Si no el veus, prem abans el botó dels tres punts.</span></li>
        <li><span>Tria <b>Afegeix a la pantalla d'inici</b>. Potser has de desplaçar la llista cap avall.</span></li>
        <li><span>Prem <b>Afegeix</b> i obre Albatros des de la icona nova.</span></li>
      </ol>
      <button className="boto suau" onClick={segueix}>Continua al navegador igualment</button>
      <p className="nota" style={{ marginTop: 10, textAlign: 'center' }}>Només per fer-hi un cop d'ull. Safari pot esborrar aquestes dades si passes dies sense obrir-la.</p>
    </main>
  );
}

function Configura({ perfil }: { perfil: Perfil }) {
  const [nom, setNom] = useState(perfil.nom);
  const [hi, setHi] = useState('');
  const [tee, setTee] = useState(perfil.teeColor);
  const [genere, setGenere] = useState(perfil.genere);
  const [unitat, setUnitat] = useState(perfil.unitat);
  const h = llegeixHandicap(hi);
  const malament = Number.isNaN(h);
  return (
    <main className="pantalla">
      <div style={{ height: 'calc(var(--sat) + 28px)' }} />
      <h1 className="titol-gran">Benvingut a Albatros</h1>
      <p className="subtitol">Quatre dades per calcular bé la targeta. Ho pots canviar tot després a Ajustos.</p>
      <Grup><FilaText titol="Nom" valor={nom} onCanvi={setNom} lloc="El teu nom" /></Grup>
      <Grup peu="Opcional. Si jugues amb hàndicap plus, escriu-lo amb el signe +, per exemple +1,2.">
        <FilaText titol="Hàndicap index" valor={hi} onCanvi={setHi} lloc="18,4" error={malament ? 'Escriu un número entre +10 i 54, amb coma decimal.' : null} />
      </Grup>
      <Grup titol="Tee habitual" peu="El course rating i el slope d'un mateix tee són diferents per a homes i per a dones.">
        <FilaTria titol="Barres" valor={tee} onCanvi={setTee} opcions={COLORS_TEE} />
        <div className="fila"><span className="fila-cos"><Segment etiqueta="Valoració del tee" opcions={[{ v: 'home', t: 'Homes' }, { v: 'dona', t: 'Dones' }]} valor={genere} onCanvi={setGenere} /></span></div>
      </Grup>
      <Grup titol="Distàncies"><div className="fila"><span className="fila-cos"><Segment etiqueta="Unitat de distància" opcions={[{ v: 'm', t: 'Metres' }, { v: 'yd', t: 'Iardes' }]} valor={unitat} onCanvi={setUnitat} /></span></div></Grup>
      <button className="boto" disabled={malament} onClick={async () => {
        await canviaPerfil({ nom: nom.trim(), hi: h, teeColor: tee, genere, unitat, configurat: true });
        if (!(await bd.perfil.get('jo'))) return;
        void navigator.storage?.persist?.();
      }}>Comença</button>
    </main>
  );
}
