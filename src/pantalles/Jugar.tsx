import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import type { Camp, Forat, Jugador, Modalitat, Perfil, Recorregut, Ronda, Tee, TipusCamp } from '../tipus';
import { bd } from '../lib/bd';
import { aplicaCorreccions } from '../lib/camps';
import { distancia } from '../lib/geo';
import { dist, handicap, handicapEnter, llegeixHandicap, nouId } from '../lib/format';
import { ultimaUbicacio, useCamps } from '../lib/ganxos';
import { arrodoneix, handicapDeCamp } from '../lib/handicap';
import { handicapJocProposat, indexForat, parForat } from '../lib/ronda';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, FilaText, FilaTria, Full, Grup, Pantalla, Pas, PuntTee, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';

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

type Acomp = { id: string; nom: string; hi: string };
export function Jugar({ perfil, campInicial }: { perfil: Perfil; campInicial: string | null }) {
  const enCurs = useLiveQuery(async () => (await bd.rondes.where('estat').equals('en_curs').first()) ?? null);
  const { camps, error, reintenta } = useCamps();
  if (error) return <Pantalla titol="Jugar"><Estat icona="avis" titol="No s'han pogut carregar els camps"><button className="boto petit" onClick={reintenta}>Torna-ho a provar</button></Estat></Pantalla>;
  if (enCurs === undefined || !camps) return <Pantalla titol="Jugar"><Carregant /></Pantalla>;
  if (enCurs) return <EnCurs r={enCurs} />;
  return <Configura key={campInicial ?? ''} perfil={perfil} camps={camps} campInicial={campInicial} />;
}
function EnCurs({ r }: { r: Ronda }) {
  const { pregunta, torrada } = useAvisos();
  return (
    <Pantalla titol="Jugar">
      <Grup titol="Tens una ronda a mitges"><Fila titol={r.copia.campNom} detall={`${r.copia.recorregut.nom} · Forat ${r.foratActual}`} /></Grup>
      <div className="apila">
        <button className="boto" onClick={() => ves(`/ronda/${r.id}/joc`)}><Icona nom="bandera" mida={20} />Continuar ronda</button>
        <button className="boto perill" onClick={async () => { if (await pregunta({ titol: 'Descartar la ronda?', text: "S'esborrarà tot el que hi has apuntat i no es podrà recuperar.", accepta: 'Descarta', perill: true })) { await bd.rondes.delete(r.id); torrada('Ronda descartada'); } }}>Descarta-la i comença de nou</button>
      </div>
    </Pantalla>
  );
}

function Configura({ perfil, camps, campInicial }: { perfil: Perfil; camps: Camp[]; campInicial: string | null }) {
  const [campId, setCampId] = useState(campInicial);
  const [triaCamp, setTriaCamp] = useState(false);
  const camp = camps.find((c) => c.id === campId);
  return (
    <Pantalla titol="Jugar" subtitol="Prepara la targeta i surt.">
      <Grup titol="Camp"><Fila icona="mapa" titol={camp ? camp.nom : 'Tria un camp'} detall={camp?.municipi} onClick={() => setTriaCamp(true)} cap /></Grup>
      {camp ? <Detalls key={camp.id} camp={camp} perfil={perfil} /> : <button className="boto" onClick={() => setTriaCamp(true)}>Tria un camp</button>}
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
    <Full titol="Tria un camp" tanca={tanca} alt>
      <label className="cerca"><Icona nom="cerca" mida={20} /><span className="nomes-lector">Cerca</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom o municipi" autoComplete="off" /></label>
      <Grup>
        {l.map((c) => <Fila key={c.id} titol={c.nom} detall={`${c.municipi} · ${c.tipus === 'golf' ? 'Golf' : 'P&P'}`} onClick={() => tria(c.id)} valor={pref.some((p) => p.campId === c.id) ? <Icona nom="estrella" mida={18} ple /> : undefined} />)}
        <Fila icona="mes" titol="El camp no hi és" detall="Crea'l amb els pars i juga-hi" onClick={() => ves('/camp-nou')} cap />
      </Grup>
    </Full>
  );
}

function Detalls({ camp, perfil }: { camp: Camp; perfil: Perfil }) {
  const corr = useLiveQuery(() => bd.posicions.toArray()) ?? [];
  const [propi, setPropi] = useState<number[]>(() => Array(camp.nombreForats === 9 ? 9 : 18).fill(camp.tipus === 'golf' ? 4 : 3));
  const recs = useMemo(() => (camp.recorreguts.length ? camp.recorreguts : [recorregutPropi(camp.id, camp.tipus, propi)]), [camp, propi]);
  const [recId, setRecId] = useState(recs[0]!.id);
  const rec = recs.find((r) => r.id === recId)!;
  const [teeId, setTeeId] = useState(() => teePerDefecte(rec, perfil).id);
  const tee = rec.tees.find((t) => t.id === teeId) ?? teePerDefecte(rec, perfil);
  const [forats, setForats] = useState<'tots' | '1' | '2'>('tots');
  const [modalitat, setModalitat] = useState<Modalitat>('stableford');
  const [pct, setPct] = useState(100);
  const [hjManual, setHjManual] = useState<number | null>(null);
  const [competicio, setCompeticio] = useState(perfil.competicio);
  const [acomp, setAcomp] = useState<Acomp[]>([]);
  const [error, setError] = useState('');

  const te18 = rec.forats.length === 18;
  const jugats = rec.forats.map((f) => f.numero).filter((n) => !te18 || forats === 'tots' || (forats === '1' ? n <= 9 : n > 9));
  const hc = handicapDeCamp(perfil.hi, tee.slope, tee.courseRating, tee.par);
  const proposat = handicapJocProposat(hc, pct, jugats.length);
  const hj = hjManual ?? proposat ?? 0;
  const parJugat = rec.forats.filter((f) => jugats.includes(f.numero)).reduce((s, f) => s + parForat(f, tee), 0);
  const senseIndex = rec.forats.some((f) => indexForat(f, tee) === null);
  const teesVisibles = rec.tees.filter((t) => t.genere === 'mixt' || t.genere === perfil.genere).length ? rec.tees.filter((t) => t.genere === 'mixt' || t.genere === perfil.genere) : rec.tees;

  const comenca = async () => {
    const js: Jugador[] = [{ id: nouId(), nom: perfil.nom || 'Jo', hi: perfil.hi, handicapJoc: hj, jo: true }];
    for (const a of acomp) {
      const h = llegeixHandicap(a.hi);
      if (Number.isNaN(h)) { setError(`L'hàndicap de ${a.nom || 'un acompanyant'} no és vàlid.`); return; }
      const c = handicapDeCamp(h, tee.slope, tee.courseRating, tee.par);
      js.push({ id: a.id, nom: a.nom.trim() || `Acompanyant ${js.length}`, hi: h, handicapJoc: handicapJocProposat(c, pct, jugats.length) ?? (h === null ? 0 : arrodoneix(jugats.length === 9 ? h / 2 : h)), jo: false });
    }
    if (await bd.rondes.where('estat').equals('en_curs').count()) { setError('Ja tens una ronda en curs.'); return; }
    const ronda: Ronda = {
      id: nouId(), data: new Date().toISOString(), campId: camp.id, recorregutId: rec.id, teeId: tee.id, modalitat, percentatge: pct,
      handicapJoc: hj, handicapCamp: hc, hiUsat: perfil.hi, competicio, foratsJugats: jugats, jugadors: js, resultatsPerForat: [], cops: [], notes: '',
      estat: 'en_curs', foratActual: jugats[0]!, acabada: null,
      copia: structuredClone({ campNom: camp.nom, tipus: rec.tipus ?? camp.tipus, municipi: camp.municipi, lat: camp.lat, lng: camp.lng, recorregut: aplicaCorreccions(rec, corr), tee }),
    };
    await bd.rondes.add(ronda);
    ves(`/ronda/${ronda.id}/joc`);
  };
  return (
    <>
      <Grup>
        {recs.length > 1 && <FilaTria titol="Recorregut" valor={rec.id} onCanvi={(v) => { setRecId(v); setTeeId(teePerDefecte(recs.find((r) => r.id === v)!, perfil).id); setHjManual(null); }} opcions={recs.map((r) => ({ v: r.id, t: r.nom }))} />}
        {camp.recorreguts.length > 0 && <FilaTria titol="Tee" valor={tee.id} onCanvi={(v) => { setTeeId(v); setHjManual(null); }} opcions={teesVisibles.map((t) => ({ v: t.id, t: `${t.nom}${t.metres ? `, ${dist(t.metres, perfil.unitat)}` : ''}` }))} />}
        {te18 && <div className="fila"><span className="fila-cos"><Segment etiqueta="Forats" opcions={[{ v: 'tots', t: '18 forats' }, { v: '1', t: '1 a 9' }, { v: '2', t: '10 a 18' }]} valor={forats} onCanvi={(v) => { setForats(v); setHjManual(null); }} /></span></div>}
        <Fila titol={<><PuntTee color={tee.color} />Par {parJugat}</>} valor={<span className="xifra">{tee.courseRating !== null && tee.slope !== null ? `${tee.courseRating.toFixed(1).replace('.', ',')} / ${tee.slope}` : 'Sense valoració'}</span>} />
      </Grup>
      {!camp.recorreguts.length && (
        <Grup titol="Par de cada forat" peu="No tenim la targeta d'aquest camp. Copia els pars de la targeta del club.">
          {camp.nombreForats === null && <div className="fila"><span className="fila-cos"><Segment etiqueta="Nombre de forats" opcions={[{ v: '9', t: '9 forats' }, { v: '18', t: '18 forats' }]} valor={String(propi.length) as '9' | '18'} onCanvi={(v) => setPropi(Array.from({ length: Number(v) }, (_, i) => propi[i] ?? (camp.tipus === 'golf' ? 4 : 3)))} /></span></div>}
          <EditaPars pars={propi} onCanvi={setPropi} />
        </Grup>
      )}
      <Grup titol="Modalitat"><div className="fila"><span className="fila-cos"><Segment etiqueta="Modalitat" opcions={[{ v: 'stableford', t: 'Stableford' }, { v: 'stroke', t: 'Stroke play' }]} valor={modalitat} onCanvi={setModalitat} /></span></div></Grup>
      <Grup titol="Hàndicap de joc" peu={hc === null
        ? perfil.hi === null ? "No tens hàndicap index al perfil. Pots posar els cops a mà." : "Aquest tee no té course rating o slope publicats i no es pot calcular. Posa els cops a mà."
        : <>Hàndicap de camp {handicap(hc)}: index {handicap(perfil.hi!)} × ({tee.slope} / 113) + ({tee.courseRating!.toFixed(1).replace('.', ',')} − {tee.par}).{jugats.length === 9 && ' En 9 forats se’n fa servir la meitat.'} Càlcul no oficial.{senseIndex && ' Falta l’hàndicap dels forats i no es poden repartir els cops.'}</>}>
        <div className="fila"><span className="fila-cos"><b>Cops</b><small>{hjManual !== null ? 'Posat a mà' : proposat !== null ? 'Proposat' : 'Sense proposta'}</small></span><Pas etiqueta="hàndicap de joc" valor={hj} min={-10} max={72} onCanvi={setHjManual} text={handicapEnter(hj)} /></div>
        <FilaTria titol="Percentatge" valor={String(pct)} onCanvi={(v) => { setPct(Number(v)); setHjManual(null); }} opcions={[100, 95, 90, 85, 80, 75, 50].map((n) => ({ v: String(n), t: `${n} %` }))} />
      </Grup>
      <Grup titol="Acompanyants" peu={acomp.length ? "L'hàndicap és opcional. Juguen des del mateix tee i amb el mateix percentatge." : undefined}>
        {acomp.map((a, i) => (
          <div key={a.id}>
            <FilaText titol={`Nom ${i + 1}`} valor={a.nom} onCanvi={(v) => setAcomp(acomp.map((x) => (x.id === a.id ? { ...x, nom: v } : x)))} lloc="Nom" />
            <FilaText titol="Hàndicap index" valor={a.hi} onCanvi={(v) => { setError(''); setAcomp(acomp.map((x) => (x.id === a.id ? { ...x, hi: v } : x))); }} lloc="Opcional" error={Number.isNaN(llegeixHandicap(a.hi)) ? 'Escriu un número entre +10 i 54.' : null} />
            <Fila icona="paperera" perill titol={`Treu ${a.nom || 'aquest jugador'}`} onClick={() => setAcomp(acomp.filter((x) => x.id !== a.id))} />
          </div>
        ))}
        {acomp.length < 3 && <Fila icona="persona" titol="Afegeix un acompanyant" onClick={() => setAcomp([...acomp, { id: nouId(), nom: '', hi: '' }])} />}
      </Grup>
      <Grup peu="Amaga la recomanació de pal, els consells i el vent. Consulta sempre les regles locals de la prova."><FilaInterruptor icona="trofeu" titol="Mode competició" valor={competicio} onCanvi={setCompeticio} /></Grup>
      {error && <Avis to="mal">{error}</Avis>}
      <button className="boto" onClick={comenca}><Icona nom="bandera" mida={20} />Començar ronda</button>
    </>
  );
}

export function EditaPars({ pars, onCanvi, hcps, onHcps }: { pars: number[]; onCanvi: (p: number[]) => void; hcps?: string[]; onHcps?: (h: string[]) => void }) {
  return (
    <>{pars.map((p, i) => (
      <div className="fila" key={i} style={{ paddingTop: 4, paddingBottom: 4 }}>
        <span className="fila-cos"><b>Forat {i + 1}</b></span>
        {hcps && onHcps && <input type="text" inputMode="numeric" aria-label={`Hàndicap del forat ${i + 1}`} placeholder="Hcp" value={hcps[i] ?? ''} onChange={(e) => onHcps(hcps.map((h, k) => (k === i ? e.target.value.replace(/\D/g, '').slice(0, 2) : h)))} style={{ width: 52, flex: 'none' }} />}
        <Pas etiqueta={`par del forat ${i + 1}`} valor={p} min={3} max={6} onCanvi={(v) => onCanvi(pars.map((x, k) => (k === i ? v : x)))} text={`Par ${p}`} />
      </div>
    ))}</>
  );
}
