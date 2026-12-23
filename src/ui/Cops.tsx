import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useMemo, useState } from 'react';
import type { Cop, Pal, Perfil, Ronda } from '../tipus';
import { bd, nomPal, nomPalDe } from '../lib/bd';
import { dadesPal, metresCop, PRECISIO_BONA, triaCops, type Descart } from '../lib/cops';
import { aMetres, converteix, dist, llegeixNombre, nombre } from '../lib/format';
import { tr } from '../lib/i18n';
import { Avis, Carregant, Fila, FilaInterruptor, FilaText, Full, Grup } from './components';
import { Icona } from './Icona';

const MapaForat = lazy(() => import('./MapaForat'));
const CAP: Pal[] = [], RES: Ronda[] = [];
export const textDescart = (d: Descart) => ({ a_ma: tr`tret per tu`, precisio: tr`GPS poc precís`, impossible: tr`distància impossible`, fora_de_serie: tr`molt diferent de la resta` })[d];

/** Un sol toc: el pal que més s'hi acosta surt marcat. */
export function GraellaPals({ metres, tria, triat }: { metres?: number; tria: (id: string) => void; triat?: string | null }) {
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray()) ?? CAP;
  const rondes = useLiveQuery(() => bd.rondes.toArray()) ?? RES;
  const l = useMemo(() => pals.filter((p) => p.actiu && p.tipus !== 'putter').map((p) => ({ p, m: dadesPal(rondes, p).tipica ?? p.distanciaDeclarada })), [pals, rondes]);
  const millor = metres === undefined ? null : l.filter((x) => x.m !== null && Math.abs(x.m - metres) < Math.max(20, metres * 0.15)).sort((a, b) => Math.abs(a.m! - metres) - Math.abs(b.m! - metres))[0]?.p.id ?? null;
  return <div className="graella-pals">{l.map(({ p }) => <button key={p.id} className={p.id === millor ? 'millor' : ''} aria-pressed={triat === undefined ? undefined : triat === p.id} onClick={() => tria(p.id)}><b>{nomPal(p)}</b>{p.id === millor && <small>{tr`el que més s'hi acosta`}</small>}</button>)}</div>;
}

export function TriaPal({ metres, precisio, perfil, tria, tanca }: { metres: number; precisio: number; perfil: Perfil; tria: (id: string | null, laser: number | null) => void; tanca: () => void }) {
  const [t, setT] = useState('');
  const v = llegeixNombre(t), mal = v !== null && !(v > 0 && v < 500), laser = v === null || mal ? null : aMetres(v, perfil.unitat);
  return (
    <Full titol={tr`Cop de ${dist(laser ?? metres, perfil.unitat)}`} tanca={tanca}>
      <p className="nota" style={{ margin: '0 4px 12px' }}>{tr`Mesurat amb GPS, precisió de ±${nombre(Math.round(precisio))} m.`}</p>
      {precisio > PRECISIO_BONA && <Avis>{tr`Amb aquesta precisió el cop es desa, però no comptarà per a la distància del pal.`}</Avis>}
      <h3 className="sr-titol">{tr`Amb quin pal?`}</h3>
      <GraellaPals metres={laser ?? metres} tria={(id) => tria(id, laser)} />
      <Grup peu={tr`Si l'has mesurat amb un làser, escriu-la abans de triar el pal. Mana sobre la del GPS.`}><FilaText titol={tr`Distància del làser (${perfil.unitat})`} valor={t} onCanvi={setT} mode="decimal" lloc={tr`Opcional`} error={mal ? tr`Escriu una distància vàlida.` : null} /></Grup>
      <div className="botons"><button className="boto suau" onClick={() => tria(null, laser)}>{tr`Desa sense pal`}</button><button className="boto suau" onClick={tanca}>{tr`No desis aquest cop`}</button></div>
    </Full>
  );
}

export function EditaCop({ c, perfil, desa, esborra, tanca }: { c: Cop; perfil: Perfil; desa: (c: Cop) => void; esborra: () => void; tanca: () => void }) {
  const [palId, setPal] = useState(c.palId), [no, setNo] = useState(!!c.noCompta);
  const [t, setT] = useState(c.metresLaser == null ? '' : String(Math.round(converteix(c.metresLaser, perfil.unitat) * 10) / 10).replace('.', ','));
  const v = llegeixNombre(t), mal = v !== null && !(v > 0 && v < 500);
  return (
    <Full titol={tr`Cop del forat ${c.numeroForat}`} tanca={tanca} accio={<button className="rodo" disabled={mal} style={{ background: 'var(--accent-fons)', color: 'var(--sobre-accent)' }} onClick={() => { desa({ ...c, palId, noCompta: no, metresLaser: v === null ? null : aMetres(v, perfil.unitat) }); tanca(); }}>{tr`Desa`}</button>}>
      <Grup peu={tr`Precisió del GPS: ±${nombre(Math.round(c.precisio))} m.`}><Fila titol={tr`Distància amb GPS`} valor={<span className="xifra">{dist(c.metres, perfil.unitat)}</span>} /><FilaText titol={tr`Distància del làser (${perfil.unitat})`} valor={t} onCanvi={setT} mode="decimal" lloc={tr`Opcional`} error={mal ? tr`Escriu una distància vàlida.` : null} /></Grup>
      <h3 className="sr-titol">{tr`Pal`}</h3><GraellaPals tria={setPal} triat={palId} />
      <Grup peu={tr`Per a un cop fallat o mal marcat.`}><FilaInterruptor titol={tr`Compta per a la distància del pal`} valor={!no} onCanvi={(x) => setNo(!x)} /></Grup>
      <button className="boto perill" onClick={() => { esborra(); tanca(); }}>{tr`Esborra el cop`}</button>
    </Full>
  );
}

/** Els cops d'un forat sobre l'ortofoto, amb la traça animada. */
export function Traca({ r, perfil, inicial, canvia, tanca }: { r: Ronda; perfil: Perfil; inicial?: number; canvia: (cops: Cop[]) => void; tanca: () => void }) {
  const pals = useLiveQuery(() => bd.pals.toArray()) ?? CAP;
  const forats = [...new Set(r.cops.map((c) => c.numeroForat))].sort((a, b) => a - b);
  const [n, setN] = useState(inicial && forats.includes(inicial) ? inicial : forats[0] ?? 1);
  const [volta, setVolta] = useState(0);
  const [edita, setEdita] = useState<Cop | null>(null);
  const cops = r.cops.filter((c) => c.numeroForat === n);
  const signatura = JSON.stringify(cops) + pals.length;
  const dibuix = useMemo(() => cops.map((c) => ({ inici: c.inici, final: c.final, nom: c.palId ? nomPalDe(pals, c.palId) : '', text: dist(metresCop(c), perfil.unitat), pal: pals.find((p) => p.id === c.palId)?.tipus ?? null })), [signatura, perfil.unitat]);
  const R = r.copia.recorregut, f = R.forats.find((x) => x.numero === n) ?? (R.dobleVolta ? R.forats.find((x) => x.numero === n - 9) : undefined);
  const estat = triaCops(cops);
  return (
    <Full titol={tr`Cops del forat ${n}`} tanca={tanca} alt>
      {forats.length > 1 && <div className="forats-tira" role="group" aria-label={tr`Tria un forat`} style={{ marginBottom: 12 }}>{forats.map((k) => <button key={k} aria-pressed={k === n} aria-label={tr`Forat ${k}`} onClick={() => setN(k)}>{k}</button>)}</div>}
      {cops.length > 0 && <Suspense fallback={<Carregant text={tr`Carregant l'ortofoto…`} />}><MapaForat key={n} campId={r.campId} posicions={{ tee: f?.posicions?.tee ?? null, entrada: null, fons: null, centre: f?.posicions?.centre ?? null, obstacles: [] }} centreCamp={r.copia} jo={null} cops={dibuix} animacio={volta} /></Suspense>}
      <button className="boto suau" style={{ margin: '12px 0 20px' }} onClick={() => setVolta(volta + 1)}><Icona nom="torna" mida={20} />{tr`Torna a veure la traça`}</button>
      <Grup titol={tr`Cops`} peu={tr`L'inici i el final són els que vas marcar. L'altura i la velocitat del vol són calculades.`}>{cops.map((c, i) => <Fila key={c.id} titol={`${i + 1}. ${c.palId ? nomPalDe(pals, c.palId) : tr`Sense pal`}`} detall={[c.metresLaser != null ? tr`Làser, escrit a mà` : `±${nombre(Math.round(c.precisio))} m`, estat[i]?.descart && tr`no compta: ${textDescart(estat[i]!.descart!)}`].filter(Boolean).join(' · ')} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{dist(metresCop(c), perfil.unitat)}</b>} onClick={() => setEdita(c)} cap />)}</Grup>
      {edita && <EditaCop c={edita} perfil={perfil} desa={(x) => canvia(r.cops.map((c) => (c.id === x.id ? x : c)))} esborra={() => canvia(r.cops.filter((c) => c.id !== edita.id))} tanca={() => setEdita(null)} />}
    </Full>
  );
}
