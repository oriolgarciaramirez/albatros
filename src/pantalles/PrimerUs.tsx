import { useEffect, useState } from 'react';
import { canviaPerfil } from '../lib/bd';
import { comptesActius } from '../lib/compte';
import { llegeixHandicap, nombre } from '../lib/format';
import { instalada } from '../lib/ganxos';
import { carregaIdioma, idioma, IDIOMES, preparaIdiomes, tr, type Idioma } from '../lib/i18n';
import { sessio } from '../lib/sessio';
import type { Perfil } from '../tipus';
import { FilaText, FilaTria, Grup, Segment } from '../ui/components';
import { Installacio } from '../ui/Installacio';
import { Obertura, presenta, type Mode } from '../ui/Obertura';
import { Targeta } from '../ui/Targeta';
import { FormCompte } from './Compte';

export const COLORS_TEE = () => [['negre', tr`Negres`], ['blanc', tr`Blanques`], ['groc', tr`Grogues`], ['blau', tr`Blaves`], ['vermell', tr`Vermelles`], ['rosa', tr`Roses`], ['taronja', tr`Taronges`], ['verd', tr`Verdes`]].map(([v, t]) => ({ v: v!, t: t! }));
export async function triaIdioma(i: Idioma) { await carregaIdioma(i); dispatchEvent(new Event('idioma')); }
export function TriaIdioma() {
  useEffect(preparaIdiomes, []);
  return <Segment bloc etiqueta={tr`Idioma`} opcions={IDIOMES} valor={idioma()} onCanvi={(i) => void triaIdioma(i).catch(() => {})} />;
}

type Pas = 'instala' | 'compte' | 'dades';
// Sobreviu al canvi d'idioma, que torna a muntar la pantalla
let desat: Pas | null = null;
const vistes = new Set<Mode>();
export function PrimerUs({ perfil }: { perfil: Perfil }) {
  const inicial: Pas = desat ?? (!instalada() && sessionStorage.getItem('navegador') !== '1' ? 'instala' : comptesActius && !sessio ? 'compte' : 'dades');
  const [pas, setPas_] = useState<Pas>(inicial), [, torna] = useState(0);
  const setPas = (p: Pas) => { desat = p; setPas_(p); scrollTo(0, 0); };
  // Dues presentacions, un sol cop cada una: la invitació al navegador i l'arribada a l'app ja instal·lada
  const mode: Mode | null = pas === 'instala' ? 'convida' : instalada() ? 'arriba' : null, obertura = mode !== null && !vistes.has(mode);
  const damunt = obertura && <Obertura mode={mode} nom={perfil.nom} onFet={() => { vistes.add(mode); torna((n) => n + 1); }} />;
  if (pas === 'instala') return (
    <>
      <main className="pantalla instal" inert={obertura}>
        <TriaIdioma />
        <h1 className="titol-gran">{tr`Instal·la'l, ${perfil.nom.trim() || 'Albert'}`}</h1>
        <p className="instal-text">{tr`Fes-ho ara: el que apuntis aquí al navegador no passa a l'app.`}</p>
        <Installacio />
        <button className="boto suau" onClick={() => { try { sessionStorage.setItem('navegador', '1'); } catch { /* mode privat */ } setPas(comptesActius && !sessio ? 'compte' : 'dades'); }}>{tr`Continua al navegador igualment`}</button>
        <p className="nota" style={{ marginTop: 10, textAlign: 'center' }}>{tr`Només per fer-hi un cop d'ull. Safari pot esborrar aquestes dades si passes dies sense obrir-la.`}</p>
      </main>
      {damunt}
    </>
  );
  if (pas === 'compte') return (
    <>
    <main className="pantalla" inert={obertura}>
      <img src={`${import.meta.env.BASE_URL}icona-192.png`} alt="" className="portada" />
      <TriaIdioma />
      <h1 className="titol-gran">{tr`Benvingut a Riu's Golf`}</h1>
      <p className="subtitol">{tr`Amb un compte, les teves rondes es veuen a tots els teus aparells i no es perden si canvies de telèfon.`}</p>
      <FormCompte inicial="registra" />
      <button className="boto suau" style={{ marginTop: 10 }} onClick={() => setPas('dades')}>{tr`Continua sense compte`}</button>
      <p className="nota" style={{ marginTop: 10, textAlign: 'center' }}>{tr`El pots crear més endavant i passar-hi tot el que hagis apuntat.`}</p>
    </main>
    {damunt}
    </>
  );
  return <><div inert={obertura}><Dades perfil={perfil} /></div>{damunt}</>;
}

function Dades({ perfil }: { perfil: Perfil }) {
  // L'app és un regal per a ell: el nom ja hi és, i es pot canviar
  const [nom, setNom] = useState(perfil.nom || 'Albert');
  const [hi, setHi] = useState('');
  const [tee, setTee] = useState(perfil.teeColor);
  const [genere, setGenere] = useState(perfil.genere);
  const [unitat, setUnitat] = useState(perfil.unitat);
  const h = llegeixHandicap(hi), malament = Number.isNaN(h);
  return (
    <main className="pantalla">
      <div style={{ height: 'calc(var(--sat) + 28px)' }} />
      <Targeta petita nom={nom.trim()} hcp={hi.trim() && !malament ? hi.trim() : undefined} tee={COLORS_TEE().find((c) => c.v === tee)?.t} />
      <h1 className="titol-gran">{tr`Qui juga?`}</h1>
      <p className="subtitol">{tr`Quatre dades per calcular bé la targeta. Ho pots canviar tot després a Ajustos.`}</p>
      {!comptesActius && <TriaIdioma />}
      <Grup><FilaText titol={tr`Nom`} valor={nom} onCanvi={setNom} lloc={tr`El teu nom`} /></Grup>
      <Grup peu={tr`Opcional. Si jugues amb hàndicap plus, escriu-lo amb el signe +, per exemple +${nombre(1.2, 1)}.`}>
        <FilaText titol={tr`Hàndicap index`} valor={hi} onCanvi={setHi} lloc={nombre(18.4, 1)} error={malament ? tr`Escriu un número entre +10 i 54.` : null} />
      </Grup>
      <Grup titol={tr`Tee habitual`} peu={tr`El course rating i el slope d'un mateix tee són diferents per a homes i per a dones.`}>
        <FilaTria titol={tr`Barres`} valor={tee} onCanvi={setTee} opcions={COLORS_TEE()} />
        <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Valoració del tee`} opcions={[{ v: 'home', t: tr`Homes` }, { v: 'dona', t: tr`Dones` }]} valor={genere} onCanvi={setGenere} /></span></div>
      </Grup>
      <Grup titol={tr`Distàncies`}><div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Unitat de distància`} opcions={[{ v: 'm', t: tr`Metres` }, { v: 'yd', t: tr`Iardes` }]} valor={unitat} onCanvi={setUnitat} /></span></div></Grup>
      <button className="boto" disabled={malament} onClick={async () => {
        presenta({ mode: 'final', nom: nom.trim(), hcp: hi.trim() || tr`Sense`, tee: COLORS_TEE().find((c) => c.v === tee)?.t });
        await canviaPerfil({ nom: nom.trim(), hi: h, teeColor: tee, genere, unitat, configurat: true });
        void navigator.storage?.persist?.();
      }}>{tr`Comença`}</button>
    </main>
  );
}
