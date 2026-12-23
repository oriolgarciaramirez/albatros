import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useMemo, useState } from 'react';
import type { Pal, Perfil, Ronda as TipusRonda } from '../tipus';
import { bd, nomPalDe } from '../lib/bd';
import { metresCop, triaCops } from '../lib/cops';
import { Traca } from '../ui/Cops';
import { codiTemps, puntCardinal } from '../lib/meteo';
import { comparaRonda, nomModalitat, onPerdoCops, textArea, textPartida } from '../lib/partida';
import { dataHora, dist, handicap, handicapEnter, nombre, plural, respectePar } from '../lib/format';
import { comparteixFitxer } from '../lib/ganxos';
import { copsRebuts, puntsStableford } from '../lib/handicap';
import { csvRonda, diferencialRonda, foratsDeRonda, indexForat, jugat, textMotiu, totals, troba, type ForatJugat } from '../lib/ronda';
import { imatgeTargeta } from '../lib/targetaImatge';
import { ves } from '../lib/encaminador';
import { Carregant, Estat, Fila, Grup, Pantalla, PuntTee, Score, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { td, tr } from '../lib/i18n';
import { llencaRonda } from '../ui/Partida';
import { activitat, horesMinuts } from '../lib/activitat';
import { useRetrat } from '../lib/retrats';
import { nomRecord, recordsNous, valorRecord } from '../lib/records';
import { rondesAcabades } from './Inici';

const VideoRonda = lazy(() => import('../ui/VideoRonda')), Compartir = lazy(() => import('../ui/Compartir'));
const CAPP: Pal[] = [], CAPR: TipusRonda[] = [];

export function Targeta({ r }: { r: TipusRonda }) {
  const fs = foratsDeRonda(r);
  const voltes = fs.length === 18 ? [fs.slice(0, 9), fs.slice(9)] : [fs];
  const suma = (l: ForatJugat[], jid: string, hj: number) => {
    let c = 0, p = 0;
    for (const f of l) { const x = troba(r, jid, f.numero); if (!jugat(x)) continue; c += x.cops ?? 0; p += puntsStableford(x.cops, x.aixecada, f.par, copsRebuts(hj, f.index, fs.length)) ?? 0; }
    return { c, p };
  };
  const files = (l: ForatJugat[]) => l.map((f) => (
    <tr key={f.numero}><th scope="row">{f.numero}</th><td className="gris">{f.par}</td><td className="gris">{indexForat(f.forat, r.copia.tee) ?? '–'}</td>
      {r.jugadors.map((j) => {
        const x = troba(r, j.id, f.numero);
        const pts = jugat(x) ? puntsStableford(x.cops, x.aixecada, f.par, copsRebuts(j.handicapJoc, f.index, fs.length)) : null;
        return <td key={j.id}><Score cops={x?.cops ?? null} par={f.par} aixecada={x?.aixecada} />{r.jugadors.length <= 2 && <small style={{ color: 'var(--text2)', marginLeft: 6, display: 'inline-block', width: 12 }}>{pts ?? ''}</small>}</td>;
      })}
    </tr>
  ));
  const filaSuma = (nom: string, l: ForatJugat[]) => <tr className="suma" key={nom}><th scope="row">{nom}</th><td>{l.reduce((s, f) => s + f.par, 0)}</td><td></td>{r.jugadors.map((j) => { const s = suma(l, j.id, j.handicapJoc); return <td key={j.id}>{s.c || '–'}{r.jugadors.length <= 2 && <small style={{ marginLeft: 6 }}>{s.p}</small>}</td>; })}</tr>;
  return (
    <div className="carta">
      <table className="targeta">
        <thead><tr><th>{tr`Forat`}</th><th>{tr`Par`}</th><th>{tr`Hcp`}</th>{r.jugadors.map((j) => <th key={j.id}>{j.nom}<br />{!j.jo && j.hi === null ? '' : `(${handicapEnter(j.handicapJoc)})`}</th>)}</tr></thead>
        <tbody>
          {voltes.flatMap((l, k) => [...files(l), ...(voltes.length > 1 ? [filaSuma(k === 0 ? tr`Anada` : tr`Tornada`, l)] : [])])}
          {filaSuma(tr`Total`, fs)}
          <tr><th scope="row">{tr`Punts`}</th><td></td><td></td>{r.jugadors.map((j) => <td key={j.id}><b>{totals(r, j).punts}</b></td>)}</tr>
        </tbody>
      </table>
    </div>
  );
}

/** Capçalera del resum, amb el golfista que ho celebra si hi ha motiu */
function Lema({ golfista, titol, text }: { golfista: string | null; titol: string; text: string }) {
  return <section className="lema"><div><h2>{titol}</h2><p>{text}</p></div>{golfista && <img src={golfista} alt="" />}</section>;
}

export function Ronda({ id, perfil }: { id: string; perfil: Perfil }) {
  const r = useLiveQuery(async () => (await bd.rondes.get(id)) ?? null, [id]);
  const pals = useLiveQuery(() => bd.pals.toArray()) ?? CAPP, rastre = useLiveQuery(() => bd.rastres.get(id), [id]);
  const totes = useLiveQuery(rondesAcabades) ?? CAPR;
  const { pregunta, torrada } = useAvisos();
  const [fent, setFent] = useState(false);
  const [traca, setTraca] = useState(false), [video, setVideo] = useState(false), [comparteix, setComparteix] = useState(false);
  const festa = useRetrat('celebra', perfil), repos = useRetrat('inici', perfil);
  const nous = useMemo(() => (r && r.estat === 'acabada' ? recordsNous(r, totes, pals) : []), [r, totes, pals]);
  if (r === undefined) return <Pantalla titol={tr`Ronda`} enrereA="/"><Carregant /></Pantalla>;
  if (!r) return <Pantalla titol={tr`Ronda`} enrereA="/"><Estat icona="avis" titol={tr`Aquesta ronda ja no hi és`} /></Pantalla>;
  const jo = r.jugadors.find((j) => j.jo)!;
  const t = totals(r, jo);
  const d = diferencialRonda(r);
  const c = comparaRonda(r, totes), an = onPerdoCops([r]), txt = textPartida(r);
  const pitjor = an.perdues[0];
  const llarg = triaCops(r.cops).filter((x) => !x.descart).sort((a, b) => b.metres - a.metres)[0]?.cop;
  const birdies = foratsDeRonda(r).filter((f) => { const q = troba(r, jo.id, f.numero); return q?.cops != null && q.cops < f.par; }).length, bo = birdies > 0 || nous.length > 0;
  const act = activitat(r, rastre, Date.now()), ambTemps = act.rellotge && r.acabada && act.durada > 6e4;
  const nomFitxer = `targeta-${r.data.slice(0, 10)}`;
  const envia = async (f: () => Promise<File>) => {
    setFent(true);
    try { const x = await comparteixFitxer(await f(), tr`Targeta de ${r.copia.campNom}`, () => pregunta({ titol: tr`La targeta és a punt`, accepta: tr`Comparteix` })); if (x === 'baixat') torrada(tr`Fitxer baixat`); }
    catch { torrada(tr`No s'ha pogut crear el fitxer`); }
    finally { setFent(false); }
  };
  return (
    <Pantalla titol={r.copia.campNom} enrereA="/rondes" subtitol={[dataHora(r.data), td(r.copia.recorregut.nom), nomModalitat(r.modalitat), r.competicio && tr`Competició`].filter(Boolean).join(' · ')}>
      {t.jugats > 0 && <Lema golfista={(bo ? festa : repos) ?? repos} titol={nous.length ? tr`Rècord nou!` : birdies ? plural(birdies, tr`birdie o millor`, tr`birdies o millor`) : t.jugats > t.aixecades ? respectePar(t.respecte) : tr`${t.punts} punts`} text={nous.length ? nomRecord(nous[0]!.id) : birdies ? tr`Bona feina, ${perfil.nom || tr`golfista`}.` : tr`Ronda desada.`} />}
      <div className="accions">
{t.jugats > 0 && <button className="fort" onClick={() => setComparteix(true)}><Icona nom="comparteix" />{tr`Comparteix`}</button>}
        {t.jugats > 0 && <button onClick={() => setVideo(true)}><Icona nom="video" />{tr`Vídeo`}</button>}
        {r.cops.length > 0 && <button onClick={() => setTraca(true)}><Icona nom="diana" />{tr`Traça`}</button>}
        <button onClick={() => ves(`/ronda/${r.id}/joc`)}><Icona nom="llapis" />{tr`Corregeix`}</button>
      </div>
      <div className="graella-dades grup">
        <div className="dada"><span>{tr`Cops`}</span><b>{t.cops || '–'}</b><small>{t.aixecades ? tr`${plural(t.aixecades, tr`bola aixecada`, tr`boles aixecades`)}, sense comptar` : t.complet ? tr`Tots els forats` : tr`${t.jugats} de ${r.foratsJugats.length} forats`}</small></div>
        <div className="dada"><span>{tr`Respecte al par`}</span><b>{t.jugats > t.aixecades ? respectePar(t.respecte) : '–'}</b><small>{t.net !== null ? tr`Net: ${t.net}` : tr`Net: falten forats`}</small></div>
        <div className="dada"><span>{tr`Punts Stableford`}</span><b>{t.punts}</b><small>{tr`Hàndicap de joc ${handicapEnter(jo.handicapJoc)}`}</small></div>
        <div className="dada"><span>{tr`Diferencial`}</span>{'valor' in d ? <b>{handicap(d.valor).replace('+', '−')}</b> : <b className="buit">{tr`No calculat`}</b>}<small>{'valor' in d ? tr`Resultat ajustat ${d.ajustat}. Estimació no oficial` : textMotiu(d.motiu)}</small></div>
      </div>
      {nous.length > 0 && <Grup titol={nous.length > 1 ? tr`Rècords personals nous` : tr`Rècord personal nou`}>{nous.map((x) => <Fila key={x.id} icona="trofeu" titol={nomRecord(x.id)} detall={x.numero ? tr`Forat ${x.numero}` : undefined} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{valorRecord(x, perfil.unitat)}</b>} a="/reptes" />)}</Grup>}
      {txt && <Grup titol={tr`Resultat de la partida`} peu={r.ambHandicap === false ? tr`A cops bruts.` : tr`Amb els cops d'hàndicap.`} farcit><b>{txt}</b></Grup>}
      <Grup titol={tr`Resum`}>
        {ambTemps && <Fila icona="rellotge" titol={[horesMinuts(act.durada), act.metres !== null && tr`${nombre(act.metres / 1000, 1)} km a peu`].filter(Boolean).join(', ')} detall={act.ritme !== null ? tr`${nombre(act.ritme, 0)} minuts per forat. Mira la cronologia` : tr`Mira la cronologia`} a={`/ronda/${r.id}/activitat`} />}
        {c && <Fila icona="grafic" titol={t.respecte < c.mitjana - 0.05 ? tr`Millor que la teva mitjana aquí` : t.respecte > c.mitjana + 0.05 ? tr`Per sobre de la teva mitjana aquí` : tr`Igual que la teva mitjana aquí`} detall={tr`Mitjana de ${c.mitjana > 0 ? '+' : ''}${nombre(c.mitjana, 1)} en ${plural(c.rondes, tr`ronda`, tr`rondes`)}.`} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{respectePar(t.respecte)}</b>} />}
        {an.forats >= 9 && pitjor && pitjor.cops > 0 ? <Fila icona="bandera" titol={tr`On has perdut més: ${textArea(pitjor.area).nom.toLowerCase()}`} detall={tr`${nombre((pitjor.cops * an.forats) / 18, 0)} cops en ${an.forats} forats amb putts apuntats.`} a="/estadistiques" />
          : an.forats < 9 && <Fila icona="bandera" titol={tr`On perds cops`} detall={tr`Apunta els putts de 9 forats o més i t'ho podrem dir.`} />}
        {r.temps && <Fila icona={codiTemps(r.temps.codi).icona} titol={tr`${codiTemps(r.temps.codi).text}, ${nombre(r.temps.temp)}°`} detall={<>{tr`Vent ${puntCardinal(r.temps.direccio)} de ${nombre(r.temps.vent)} km/h, ratxes de ${nombre(r.temps.ratxa)}.`} {tr`Previsió en sortir`}, <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></>} />}
      </Grup>
      <section className="grup"><h2>{tr`Targeta`}</h2><Targeta r={r} />
        <p className="nota" style={{ margin: '8px 4px 0' }}>{tr`Cercle: per sota del par. Quadrat: per sobre. Doble traç: dos cops o més.`} <PuntTee color={r.copia.tee.color} />{tr`Tee: ${td(r.copia.tee.nom)}`}</p></section>
      {comparteix && <Suspense fallback={null}><Compartir r={r} pals={pals} perfil={perfil} rastre={rastre} alVideo={() => { setComparteix(false); setVideo(true); }} tanca={() => setComparteix(false)} /></Suspense>}
      {video && <Suspense fallback={null}><VideoRonda r={r} pals={pals} nous={nous} perfil={perfil} golfista={(bo ? festa : repos) ?? null} extres={{ metres: act.metres, minuts: ambTemps ? act.durada / 6e4 : null }} tanca={() => setVideo(false)} /></Suspense>}
      {r.notes && <Grup titol={tr`Notes`} farcit>{r.notes}</Grup>}
      {r.cops.length > 0 && <Grup titol={tr`Cops mesurats`}><Fila icona="diana" titol={tr`Traça de cada forat`} detall={llarg && tr`El més llarg: ${dist(metresCop(llarg), perfil.unitat)}${llarg.palId ? `, ${nomPalDe(pals, llarg.palId)}` : ''}, al forat ${llarg.numeroForat}`} valor={<span className="xifra">{r.cops.length}</span>} onClick={() => setTraca(true)} cap /></Grup>}
      {traca && <Traca r={r} perfil={perfil} canvia={(cops) => void bd.rondes.update(r.id, { cops })} tanca={() => setTraca(false)} />}
      <Grup>
        {totes.length > 1 && <Fila icona="grafic" titol={tr`Compara-la amb una altra`} a={`/estadistiques/compara?a=${r.id}`} />}
        <Fila icona="nota" titol={tr`Targeta en imatge`} detall={tr`Tots els forats, amb els cops de cada jugador`} onClick={() => { if (!fent) void envia(async () => new File([await imatgeTargeta(r, bo ? festa : repos)], `${nomFitxer}.png`, { type: 'image/png' })); }} />
        <Fila icona="baixa" titol={tr`Exporta en CSV`} detall={tr`Per obrir-la amb un full de càlcul`} onClick={() => void envia(async () => new File([csvRonda(r)], `${nomFitxer}.csv`, { type: 'text/csv' }))} />
        <Fila icona="paperera" perill titol={tr`Esborra la ronda`} onClick={async () => { if (await pregunta({ titol: tr`Esborrar aquesta ronda?`, text: tr`Desapareixerà de les estadístiques i no es podrà recuperar.`, accepta: tr`Esborra`, perill: true })) { await llencaRonda(r); torrada(tr`Ronda esborrada`); ves('/', true); } }} />
      </Grup>
    </Pantalla>
  );
}
