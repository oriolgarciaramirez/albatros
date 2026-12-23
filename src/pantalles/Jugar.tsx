import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import type { Camp, Forat, Habitual, Jugador, Modalitat, Perfil, Recorregut, Ronda, TargetaPropia, Tee, TipusCamp } from '../tipus';
import { bd } from '../lib/bd';
import { aplicaCorreccions } from '../lib/camps';
import { distancia } from '../lib/geo';
import { avuiISO, data, dist, handicap, handicapEnter, nombre, nouId, plural, respectePar } from '../lib/format';
import { codiTemps, obtePrevisio, puntCardinal, resumJoc, type Previsio } from '../lib/meteo';
import { faltaRepartir, historialCamp, nomModalitat } from '../lib/partida';
import { ultimaUbicacio, useCamps } from '../lib/ganxos';
import { handicapDeCamp } from '../lib/handicap';
import { copsDeJoc, doblaRecorregut, errorHandicaps, handicapJocProposat, indexForat, parForat } from '../lib/ronda';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, FilaQuan, FilaTria, Full, Grup, Pantalla, Pas, PuntTee, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { idNota } from '../ui/Nota';
import { usePartides } from '../ui/Partida';
import { rondesAcabades } from './Inici';
import { EditaJugador, habituals, textHi } from './Jugadors';
import { td, tr } from '../lib/i18n';
import { directeActiu, motorViu, textErrorViu } from '../lib/viu';

const SENSE: never[] = [];
const ORDRE = ['negre', 'blanc', 'groc', 'blau', 'vermell', 'rosa', 'taronja', 'verd'];
export function teePerDefecte(r: Recorregut, p: Perfil): Tee {
  const l = r.tees.filter((t) => t.genere === 'mixt' || t.genere === p.genere);
  const c = l.length ? l : r.tees;
  const i = ORDRE.indexOf(p.teeColor);
  return c.find((t) => t.color === p.teeColor) ?? [...c].sort((a, b) => Math.abs(ORDRE.indexOf(a.color) - i) - Math.abs(ORDRE.indexOf(b.color) - i))[0]!;
}
/** Recorregut mínim quan no hi ha targeta publicada: l'usuari hi posa els pars. */
export function recorregutPropi(campId: string, tipus: TipusCamp, pars: number[], hcps: (number | null)[] = pars.map(() => null), cr: number | null = null, slope: number | null = null): Recorregut {
  const id = `${campId}-propi`;
  const forats: Forat[] = pars.map((par, i) => ({ numero: i + 1, par, handicap: hcps[i] ?? null, metresPerTee: {}, posicions: null }));
  return { id, campId, nom: 'Targeta pròpia', tipus, dobleVolta: false, forats, tees: [{ id: `${id}-unic`, nom: 'Únic', color: 'gris', genere: 'mixt', courseRating: cr, slope, par: pars.reduce((a, b) => a + b, 0), metres: null }], font: '', verificat: '', fontPosicions: null };
}

export function Jugar({ perfil, campInicial }: { perfil: Perfil; campInicial: string | null }) {
  const { camps, error, reintenta } = useCamps();
  if (error) return <Pantalla titol={tr`Jugar`}><Estat icona="avis" titol={tr`No s'han pogut carregar els camps`}><button className="boto petit" onClick={reintenta}>{tr`Torna-ho a provar`}</button></Estat></Pantalla>;
  if (!camps) return <Pantalla titol={tr`Jugar`}><Carregant /></Pantalla>;
  return <Configura key={campInicial ?? ''} perfil={perfil} camps={camps} campInicial={campInicial} />;
}

function Configura({ perfil, camps, campInicial }: { perfil: Perfil; camps: Camp[]; campInicial: string | null }) {
  const rondes = useLiveQuery(rondesAcabades);
  const targetes = useLiveQuery(() => bd.targetes.toArray());
  const obertes = usePartides() ?? [];
  const [campId, setCampId] = useState(campInicial);
  const [triaCamp, setTriaCamp] = useState(false);
  const camp = camps.find((c) => c.id === campId);
  return (
    <Pantalla titol={tr`Jugar`} subtitol={tr`Prepara la targeta i surt.`}>
      {obertes.length > 0 && <Grup titol={obertes.length === 1 ? tr`Tens una partida a mitges` : tr`Tens partides a mitges`} peu={tr`Si en comences una altra, aquesta queda en pausa i la pots reprendre des d'aquí.`}>{obertes.map((r) => <Fila key={r.id} icona="bandera" titol={r.copia.campNom} detall={tr`Forat ${r.foratActual}, començada el ${data(r.data)}`} valor={tr`Continua`} a={`/ronda/${r.id}/joc`} />)}</Grup>}
      {directeActiu && <Grup><Fila icona="persones" titol={tr`Uneix-te amb un codi`} detall={tr`Entra a la partida d'un company`} a="/directe" /></Grup>}
      <Grup titol={tr`Camp`}><Fila icona="mapa" titol={camp ? camp.nom : tr`Tria un camp`} detall={camp?.municipi} onClick={() => setTriaCamp(true)} cap /></Grup>
      {camp ? (rondes && targetes ? <Detalls key={camp.id} camp={camp} perfil={perfil} rondes={rondes} targeta={targetes.find((t) => t.campId === camp.id) ?? null} /> : <Carregant />) : <button className="boto" onClick={() => setTriaCamp(true)}>{tr`Tria un camp`}</button>}
      {triaCamp && <TriaCamp camps={camps} tanca={() => setTriaCamp(false)} tria={(id) => { setCampId(id); setTriaCamp(false); }} />}
    </Pantalla>
  );
}
function TriaCamp({ camps, tria, tanca }: { camps: Camp[]; tria: (id: string) => void; tanca: () => void }) {
  const [q, setQ] = useState('');
  const pref = useLiveQuery(() => bd.preferits.toArray()) ?? [];
  const net = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const u = ultimaUbicacio();
  const l = camps.filter((c) => c.estat !== 'tancat' && net(`${c.nom} ${c.municipi}`).includes(net(q.trim())))
    .sort((a, b) => Number(pref.some((p) => p.campId === b.id)) - Number(pref.some((p) => p.campId === a.id)) || (u ? distancia(u, a) - distancia(u, b) : a.nom.localeCompare(b.nom, 'ca')));
  return (
    <Full titol={tr`Tria un camp`} tanca={tanca} alt>
      <label className="cerca"><Icona nom="cerca" mida={20} /><span className="nomes-lector">{tr`Cerca`}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr`Nom o municipi`} autoComplete="off" /></label>
      <Grup>
        {l.map((c) => <Fila key={c.id} titol={c.nom} detall={`${c.municipi} · ${c.tipus === 'golf' ? tr`Golf` : tr`P&P`}`} onClick={() => tria(c.id)} valor={pref.some((p) => p.campId === c.id) ? <Icona nom="estrella" mida={18} ple /> : undefined} />)}
        <Fila icona="mes" titol={tr`El camp no hi és`} detall={tr`Crea'l amb els pars i juga-hi`} onClick={() => ves('/camp-nou')} cap />
      </Grup>
    </Full>
  );
}

function Detalls({ camp, perfil, rondes, targeta }: { camp: Camp; perfil: Perfil; rondes: Ronda[]; targeta: TargetaPropia | null }) {
  const corr = useLiveQuery(() => bd.posicions.toArray()) ?? [];
  const guardats = useLiveQuery(habituals) ?? SENSE;
  const senseTargeta = !camp.recorreguts.length;
  const [t0] = useState(() => (targeta ? { pars: targeta.pars, hcps: targeta.hcps.map((h) => (h === null ? '' : String(h))) } : targetaBuida(camp)));
  const [propi, setPropi] = useState(t0.pars);
  const [hcps, setHcps] = useState(t0.hcps);
  // Es recorda com hi vas jugar l'última vegada
  const [abans] = useState(() => rondes.find((r) => r.campId === camp.id));
  const recs = useMemo(() => (senseTargeta ? [recorregutPropi(camp.id, camp.tipus, propi, hcps.map(aHcp))] : camp.recorreguts), [camp, senseTargeta, propi, hcps]);
  const [recId, setRecId] = useState(() => (recs.find((r) => r.id === abans?.recorregutId) ?? recs[0]!).id);
  const base = recs.find((r) => r.id === recId) ?? recs[0]!;
  const [voltes, setVoltes] = useState<'1' | '2'>(() => (base.forats.length === 9 && abans?.foratsJugats.length === 18 ? '2' : '1'));
  const rec = useMemo(() => (voltes === '2' ? doblaRecorregut(base) : base), [base, voltes]);
  const [teeId, setTeeId] = useState(() => (rec.tees.find((t) => t.id === abans?.teeId) ?? teePerDefecte(rec, perfil)).id);
  const tee = rec.tees.find((t) => t.id === teeId) ?? teePerDefecte(rec, perfil);
  const [forats, setForats] = useState<'tots' | '1' | '2'>('tots');
  const [amb, setAmb] = useState<'sol' | 'colla'>('sol');
  const [triats, setTriats] = useState<Habitual[]>([]);
  const [nou, setNou] = useState(false);
  const [modalitat, setModalitat] = useState<Modalitat>(rondes[0]?.modalitat ?? 'stableford');
  const [ambHandicap, setAmbHandicap] = useState(true);
  const [pct, setPct] = useState(100);
  const [hjManual, setHjManual] = useState<number | null>(null);
  const [competicio, setCompeticio] = useState(perfil.competicio);
  const [ara] = useState(() => new Date());
  const [dia, setDia] = useState(() => avuiISO(ara));
  const [hora, setHora] = useState(() => `${String(ara.getHours()).padStart(2, '0')}:${String(ara.getMinutes()).padStart(2, '0')}`);
  const [previsio, setPrevisio] = useState<Previsio | null>(null);
  const [error, setError] = useState('');
  const [compartida, setCompartida] = useState(false), [fent, setFent] = useState(false), { torrada } = useAvisos();

  const te18 = base.forats.length === 18;
  const jugats = rec.forats.map((f) => f.numero).filter((n) => !te18 || forats === 'tots' || (forats === '1' ? n <= 9 : n > 9));
  const hc = handicapDeCamp(perfil.hi, tee.slope, tee.courseRating, tee.par);
  const proposat = handicapJocProposat(hc, pct, jugats.length);
  const hj = hjManual ?? proposat ?? 0;
  const parJugat = rec.forats.filter((f) => jugats.includes(f.numero)).reduce((s, f) => s + parForat(f, tee), 0);
  const senseIndex = rec.forats.some((f) => indexForat(f, tee) === null);
  const teesVisibles = rec.tees.filter((t) => t.genere === 'mixt' || t.genere === perfil.genere).length ? rec.tees.filter((t) => t.genere === 'mixt' || t.genere === perfil.genere) : rec.tees;
  // Match play i skins necessiten algú a l'altra banda
  const mod: Modalitat = amb === 'sol' && (modalitat === 'match' || modalitat === 'skins') ? 'stableford' : modalitat;
  const duel = mod === 'match' || mod === 'skins';

  // Qui ha jugat amb tu abans, encara que no el tinguis desat com a habitual
  const possibles = useMemo(() => {
    const l: Habitual[] = [...guardats];
    for (const r of rondes) for (const j of r.jugadors) if (!j.jo && !/^Acompanyant \d$/.test(j.nom) && !l.some((x) => x.nom === j.nom)) l.push({ id: j.id, nom: j.nom, hi: j.hi, quan: r.data });
    return l;
  }, [rondes, guardats]);
  const tria = (h: Habitual) => { setError(''); setTriats((l) => (l.some((x) => x.id === h.id) ? l.filter((x) => x.id !== h.id) : l.length < 3 ? [...l, h] : l)); };
  const errHcp = senseTargeta ? errorHandicaps(hcps.map(aHcp)) : null;
  const inici = `${dia}T${hora.slice(0, 2)}:00`;

  const comenca = async () => {
    if (errHcp) { setError(errHcp); return; }
    const quan = new Date(`${dia}T${hora}`);
    if (Number.isNaN(quan.getTime())) { setError(tr`Revisa el dia i l'hora.`); return; }
    if (amb === 'colla' && !triats.length && !compartida) { setError(directeActiu ? tr`Tria amb qui jugues, comparteix la partida o marca Jugo sol.` : tr`Tria amb qui jugues, o marca Jugo sol.`); return; }
    const js: Jugador[] = [{ id: nouId(), nom: perfil.nom || tr`Jo`, hi: perfil.hi, handicapJoc: hj, jo: true }];
    if (amb === 'colla') for (const h of triats) {
      js.push({ id: nouId(), nom: h.nom, hi: h.hi, handicapJoc: copsDeJoc(h.hi, tee, pct, jugats.length), jo: false });
      await bd.jugadors.put({ ...h, quan: new Date().toISOString() });
    }
    const t = previsio?.hores.find((x) => x.hora === inici);
    const ronda: Ronda = {
      id: nouId(), data: quan.toISOString(), campId: camp.id, recorregutId: rec.id, teeId: tee.id, modalitat: mod, percentatge: pct,
      handicapJoc: hj, handicapCamp: hc, hiUsat: perfil.hi, competicio, foratsJugats: jugats, jugadors: js, resultatsPerForat: [], cops: [], notes: '',
      estat: 'en_curs', foratActual: jugats[0]!, acabada: null, ...(Math.abs(quan.getTime() - Date.now()) < 6 * 36e5 ? { comencada: quan.toISOString() } : {}), ...(duel ? { ambHandicap } : {}),
      temps: t ? { temp: t.temp, vent: t.vent, ratxa: t.ratxa, direccio: t.direccio, codi: t.codi } : null,
      copia: structuredClone({ campNom: camp.nom, tipus: rec.tipus ?? camp.tipus, municipi: camp.municipi, lat: camp.lat, lng: camp.lng, recorregut: aplicaCorreccions(rec, corr), tee }),
    };
    if (duel && faltaRepartir(ronda) && ambHandicap) { setError(tr`Falta l'hàndicap dels forats i no es poden repartir els cops. Jugueu sense hàndicap o completa la targeta.`); return; }
    if (senseTargeta) await bd.targetes.put({ campId: camp.id, pars: propi, hcps: hcps.map(aHcp), quan: avuiISO() });
    await bd.rondes.add(ronda);
    if (amb === 'colla' && compartida) {
      setFent(true);
      try { await (await motorViu()).crea(ronda); ves(`/ronda/${ronda.id}/joc`); ves(`/ronda/${ronda.id}/activitat`); return; }
      catch (e) { torrada(`${textErrorViu(e)} ${tr`Pots compartir-la més tard des d'Activitat.`}`); } finally { setFent(false); }
    }
    ves(`/ronda/${ronda.id}/joc`);
  };
  return (
    <>
      <Grup titol={tr`Qui juga`} peu={amb === 'colla' ? (triats.length === 3 ? tr`Sou quatre, el màxim d'un partit.` : tr`Fins a tres més. Tothom juga des del mateix tee i amb el mateix percentatge.`) : undefined}>
        <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Qui juga`} opcions={[{ v: 'sol', t: tr`Jugo sol` }, { v: 'colla', t: tr`Amb més jugadors` }]} valor={amb} onCanvi={setAmb} /></span></div>
        {amb === 'colla' && directeActiu && <FilaInterruptor icona="persones" titol={tr`Cadascú amb el seu mòbil`} detall={tr`Rebràs un codi perquè s'hi uneixin`} valor={compartida} onCanvi={(v) => { setCompartida(v); setError(''); }} />}
        {amb === 'colla' && possibles.map((j) => { const si = triats.some((x) => x.id === j.id); return <Fila key={j.id} titol={j.nom} detall={textHi(j.hi)} pressed={si} onClick={() => tria(j)} valor={si ? <span style={{ color: 'var(--accent)' }}><Icona nom="fet" /></span> : undefined} />; })}
        {amb === 'colla' && triats.length < 3 && <Fila icona="mes" titol={tr`Jugador nou`} onClick={() => setNou(true)} />}
      </Grup>
      {nou && <EditaJugador j={null} tanca={() => setNou(false)} desat={(h) => tria(h)} />}
      <Grup titol={tr`Recorregut`}>
        {recs.length > 1 && <FilaTria titol={tr`Recorregut`} valor={rec.id} onCanvi={(v) => { setRecId(v); setTeeId(teePerDefecte(recs.find((r) => r.id === v)!, perfil).id); setHjManual(null); }} opcions={recs.map((r) => ({ v: r.id, t: td(r.nom) }))} />}
        {camp.recorreguts.length > 0 && <FilaTria titol={tr`Tee`} valor={tee.id} onCanvi={(v) => { setTeeId(v); setHjManual(null); }} opcions={teesVisibles.map((t) => ({ v: t.id, t: `${td(t.nom)}${t.metres ? `, ${dist(t.metres, perfil.unitat)}` : ''}` }))} />}
        {te18 && <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Forats`} opcions={[{ v: 'tots', t: tr`18 forats` }, { v: '1', t: tr`1 a 9` }, { v: '2', t: tr`10 a 18` }]} valor={forats} onCanvi={(v) => { setForats(v); setHjManual(null); }} /></span></div>}
        {!te18 && <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Voltes`} opcions={[{ v: '1', t: tr`9 forats` }, { v: '2', t: tr`18, dues voltes` }]} valor={voltes} onCanvi={(v) => { setVoltes(v); setHjManual(null); }} /></span></div>}
        <Fila titol={<><PuntTee color={tee.color} />{tr`Par ${parJugat}`}</>} valor={<span className="xifra">{tee.courseRating !== null && tee.slope !== null ? `${nombre(tee.courseRating, 1)} / ${tee.slope}` : tr`Sense valoració`}</span>} />
      </Grup>
      {senseTargeta && (
        <section className="grup"><h2>{tr`La targeta del camp`}</h2>
          <details className="carta" open={!targeta}>
            <summary className="fila"><span className="fila-cos"><b>{targeta ? tr`La teva targeta` : tr`Copia-la de la targeta del club`}</b><small>{targeta ? tr`Desada el ${data(targeta.quan)}. Obre-la per corregir-la` : tr`Es desa per a la propera vegada`}</small></span><span className="cap"><Icona nom="cap" mida={16} /></span></summary>
            <EditaTargeta camp={camp} pars={propi} onPars={setPropi} hcps={hcps} onHcps={setHcps} />
          </details>
          <div className="peu">{tr`Hcp és l'ordre de dificultat de cada forat. Si l'omples, els cops es reparteixen bé i els punts Stableford són els nets.`}</div>
          {errHcp && <p className="error-camp" role="alert">{errHcp}</p>}
        </section>
      )}
      <Grup titol={tr`Modalitat`} peu={{ stroke: tr`Compten tots els cops.`, stableford: tr`Punts a cada forat segons el resultat net.`, match: tr`Forat a forat, tu contra cada rival. Guanya qui s'endú més forats.`, skins: tr`Cada forat val un skin per a qui el guanya sol. Si hi ha empat, s'acumula al següent.` }[mod]}>
        {amb === 'sol' ? <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Modalitat`} opcions={[{ v: 'stableford', t: nomModalitat('stableford') }, { v: 'stroke', t: nomModalitat('stroke') }]} valor={mod} onCanvi={setModalitat} /></span></div>
          : <FilaTria titol={tr`Modalitat`} valor={mod} onCanvi={(v) => setModalitat(v as Modalitat)} opcions={(['stableford', 'stroke', 'match', 'skins'] as const).map((v) => ({ v, t: nomModalitat(v) }))} />}
        {duel && <FilaInterruptor titol={tr`Amb cops d'hàndicap`} detall={tr`Qui té menys hàndicap juga a zero i la resta rep la diferència`} valor={ambHandicap} onCanvi={setAmbHandicap} />}
      </Grup>
      <Grup titol={tr`Hàndicap de joc`} peu={hc === null
        ? perfil.hi === null ? tr`No tens hàndicap index al perfil. Pots posar els cops a mà.` : tr`Aquest tee no té course rating o slope publicats i no es pot calcular. Posa els cops a mà.`
        : <>{tr`Hàndicap de camp ${handicap(hc)}: index ${handicap(perfil.hi!)} × (${tee.slope} / 113) + (${nombre(tee.courseRating!, 1)} − ${tee.par}).`} {jugats.length === 9 && tr`En 9 forats se'n fa servir la meitat.`} {tr`Càlcul no oficial.`} {senseIndex && tr`Falta l'hàndicap dels forats i no es poden repartir els cops: els punts seran els bruts.`}</>}>
        <div className="fila"><span className="fila-cos"><b>{tr`Cops`}</b><small>{hjManual !== null ? tr`Posat a mà` : proposat !== null ? tr`Proposat` : tr`Sense proposta`}</small></span><Pas etiqueta={tr`hàndicap de joc`} valor={hj} min={-10} max={72} onCanvi={setHjManual} text={handicapEnter(hj)} /></div>
        <FilaTria titol={tr`Percentatge`} valor={String(pct)} onCanvi={(v) => { setPct(Number(v)); setHjManual(null); }} opcions={[100, 95, 90, 85, 80, 75, 50].map((n) => ({ v: String(n), t: `${n} %` }))} />
      </Grup>
      <Grup titol={tr`Quan`}>
        <FilaQuan titol={tr`Dia`} tipus="date" valor={dia} onCanvi={setDia} />
        <FilaQuan titol={tr`Hora de sortida`} tipus="time" valor={hora} onCanvi={setHora} />
      </Grup>
      <ResumPrevi camp={camp} inici={inici} hores={jugats.length === 9 ? 2 : 4} rondes={rondes} posaPrevisio={setPrevisio} previsio={previsio} />
      <Grup peu={tr`Amaga la recomanació de pal, els consells i el vent. Consulta sempre les regles locals de la prova.`}><FilaInterruptor icona="trofeu" titol={tr`Mode competició`} valor={competicio} onCanvi={setCompeticio} /></Grup>
      <div className="peu-fix">
        {error && <Avis to="mal">{error}</Avis>}
        <button className="boto dos-ratlles" disabled={fent} onClick={comenca}><Icona nom="bandera" mida={20} /><span>{tr`Començar ronda`}<small>{[td(tee.nom), plural(jugats.length, tr`forat`, tr`forats`), nomModalitat(mod), tr`hàndicap ${handicapEnter(hj)}`].join(' · ')}</small></span></button>
      </div>
    </>
  );
}

/** Abans de sortir: el temps de les hores de joc i què hi has fet altres vegades. */
function ResumPrevi({ camp, inici, hores, rondes, previsio, posaPrevisio }: { camp: Camp; inici: string; hores: number; rondes: Ronda[]; previsio: Previsio | null; posaPrevisio: (p: Previsio) => void }) {
  const nota = useLiveQuery(() => bd.notes.get(idNota(camp.id, null, null)), [camp.id]);
  useEffect(() => { let mort = false; obtePrevisio(camp).then((x) => !mort && posaPrevisio(x.previsio), () => {}); return () => { mort = true; }; }, [camp.id]);
  const r = previsio ? resumJoc(previsio, inici, hores) : null, h = historialCamp(rondes, camp.id);
  return (
    <Grup titol={tr`Abans de sortir`} peu={r && <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>}>
      {r ? <Fila icona={codiTemps(r.hores[0]!.codi).icona} titol={tr`${codiTemps(r.hores[0]!.codi).text}, de ${nombre(r.tempMin)}° a ${nombre(r.tempMax)}°`} detall={<>{tr`Vent ${puntCardinal(r.direccio)} de ${nombre(r.ventMitja)} km/h, ratxes de ${nombre(r.ratxaMax)}.`} {r.pluja >= 0.1 ? tr`Pluja prevista: ${nombre(r.pluja, 1)} mm.` : tr`Sense pluja prevista.`}</>} />
        : <Fila icona="nuvol" titol={tr`Temps no disponible`} detall={tr`Només hi ha previsió per als propers dies i amb connexió.`} />}
      {r?.avisos.map((a) => <div key={a} style={{ padding: '0 12px' }}><Avis>{a}</Avis></div>)}
      <Fila icona="grafic" titol={h.rondes.length ? tr`Hi has jugat ${plural(h.rondes.length, tr`vegada`, tr`vegades`)}` : tr`És el primer cop que hi jugues`}
        detall={h.rondes.length ? [h.millor && tr`Millor: ${respectePar(h.millor.respecte)}`, h.mitjana !== null && tr`Mitjana: ${h.mitjana > 0 ? '+' : ''}${nombre(h.mitjana, 1)}`, h.pitjors.length > 0 && tr`Més difícils per a tu: ${h.pitjors.slice(0, 3).map((p) => p.numero).join(', ')}`].filter(Boolean).join(' · ') || undefined : undefined} />
      {nota?.text && <Fila icona="nota" titol={tr`La teva nota`} detall={nota.text} />}
    </Grup>
  );
}

const aHcp = (x: string) => (x ? Number(x) : null);
const targetaBuida = (c: Camp): { pars: number[]; hcps: string[] } => { const n = c.nombreForats === 9 ? 9 : 18; return { pars: Array(n).fill(c.tipus === 'golf' ? 4 : 3), hcps: Array(n).fill('') }; };
/** Pars i hàndicaps d'un camp sense targeta publicada. El nombre de forats només es tria si no el sabem. */
export function EditaTargeta({ camp, pars, onPars, hcps, onHcps }: { camp: Camp; pars: number[]; onPars: (p: number[]) => void; hcps: string[]; onHcps: (h: string[]) => void }) {
  const mida = (n: number) => { onPars(Array.from({ length: n }, (_, i) => pars[i] ?? (camp.tipus === 'golf' ? 4 : 3))); onHcps(Array.from({ length: n }, (_, i) => hcps[i] ?? '')); };
  return (
    <>
      {camp.nombreForats !== 9 && camp.nombreForats !== 18 && <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Forats de la targeta`} opcions={[{ v: '9', t: tr`9 forats` }, { v: '18', t: tr`18 forats` }]} valor={String(pars.length) as '9' | '18'} onCanvi={(v) => mida(Number(v))} /></span></div>}
      <EditaPars pars={pars} onCanvi={onPars} hcps={hcps} onHcps={onHcps} />
    </>
  );
}
export function FullTargeta({ camp, targeta, tanca }: { camp: Camp; targeta: TargetaPropia | null; tanca: () => void }) {
  const [t0] = useState(() => (targeta ? { pars: targeta.pars, hcps: targeta.hcps.map((h) => (h === null ? '' : String(h))) } : targetaBuida(camp)));
  const [pars, setPars] = useState(t0.pars);
  const [hcps, setHcps] = useState(t0.hcps);
  const err = errorHandicaps(hcps.map(aHcp));
  return (
    <Full titol={tr`La teva targeta`} tanca={tanca} alt>
      <p className="nota" style={{ marginBottom: 12 }}>{tr`Copia-la de la targeta del club. Hcp és l'ordre de dificultat i és opcional.`}</p>
      <Grup><EditaTargeta camp={camp} pars={pars} onPars={setPars} hcps={hcps} onHcps={setHcps} /></Grup>
      {err && <Avis>{err}</Avis>}
      <div className="apila">
        <button className="boto" disabled={!!err} onClick={async () => { await bd.targetes.put({ campId: camp.id, pars, hcps: hcps.map(aHcp), quan: avuiISO() }); tanca(); }}>{tr`Desa la targeta`}</button>
        {targeta && <button className="boto perill" onClick={async () => { await bd.targetes.delete(camp.id); tanca(); }}>{tr`Esborra-la`}</button>}
      </div>
    </Full>
  );
}

export function EditaPars({ pars, onCanvi, hcps, onHcps }: { pars: number[]; onCanvi: (p: number[]) => void; hcps?: string[]; onHcps?: (h: string[]) => void }) {
  return (
    <>{pars.map((p, i) => (
      <div className="fila" key={i} style={{ paddingTop: 4, paddingBottom: 4 }}>
        <span className="fila-cos"><b>{tr`Forat ${i + 1}`}</b></span>
        {hcps && onHcps && <input type="text" inputMode="numeric" aria-label={tr`Hàndicap del forat ${i + 1}`} placeholder={tr`Hcp`} value={hcps[i] ?? ''} onChange={(e) => onHcps(hcps.map((h, k) => (k === i ? e.target.value.replace(/\D/g, '').slice(0, 2) : h)))} style={{ width: 52, flex: 'none' }} />}
        <Pas etiqueta={tr`par del forat ${i + 1}`} valor={p} min={3} max={6} onCanvi={(v) => onCanvi(pars.map((x, k) => (k === i ? v : x)))} text={tr`Par ${p}`} />
      </div>
    ))}</>
  );
}
