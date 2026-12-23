import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useMemo, useState } from 'react';
import type { MetricaObjectiu, Objectiu, Perfil, Ronda, TipusCamp } from '../tipus';
import { bd, canviaPerfil, nomPal } from '../lib/bd';
import { data, nombre, nouId, plural } from '../lib/format';
import { td, tr } from '../lib/i18n';
import { comparaRondes, copsDelCamp, METRIQUES, nomMetrica, progresObjectiu, rendimentForats, RONDES_OBJECTIU, valorMetrica } from '../lib/progres';
import { Avis, Carregant, Estat, Fila, FilaTria, Full, Grup, Pantalla, Pas, Score, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { rondesAcabades } from './Inici';

const MapaCalor = lazy(() => import('../ui/MapaCalor'));
const E = '/estadistiques';
const etiqueta = (r: Ronda) => `${data(r.data)} · ${r.copia.campNom}`;
const sig = (x: number) => (x > 0 ? '+' : '') + nombre(x, 1);

/** Dues rondes de costat, i forat a forat si són al mateix recorregut. */
export function Compara({ inicial }: { inicial: string | null }) {
  const rs = useLiveQuery(rondesAcabades), [a0, setA] = useState<string | null>(inicial), [b0, setB] = useState<string | null>(null);
  if (!rs) return <Pantalla titol={tr`Compara rondes`} enrereA={E}><Carregant /></Pantalla>;
  if (rs.length < 2) return <Pantalla titol={tr`Compara rondes`} enrereA={E}><Estat icona="grafic" titol={tr`Calen dues rondes acabades`} /></Pantalla>;
  const a = rs.find((r) => r.id === a0) ?? rs[0]!, altres = rs.filter((r) => r.id !== a.id), mateix = (r: Ronda) => r.campId === a.campId && r.recorregutId === a.recorregutId, b = altres.find((r) => r.id === b0) ?? altres.find((r) => mateix(r) && comparaRondes(a, r).mateixosForats) ?? altres.find(mateix) ?? altres[0]!, c = comparaRondes(a, b);
  const guany = c.forats?.filter((f) => f.a !== null && f.b !== null && f.a !== f.b) ?? [];
  return (
    <Pantalla titol={tr`Compara rondes`} enrereA={E}>
      <Grup><FilaTria titol="A" valor={a.id} onCanvi={(v) => { setA(v); if (v === b.id) setB(a.id); }} opcions={rs.map((r) => ({ v: r.id, t: etiqueta(r) }))} /><FilaTria titol="B" valor={b.id} onCanvi={setB} opcions={altres.map((r) => ({ v: r.id, t: etiqueta(r) }))} /></Grup>
      {!c.mateixosForats && <Avis to="info">{tr`No són el mateix nombre de forats, o n'hi ha sense acabar: els totals no es comparen, els percentatges sí.`}</Avis>}
      <div className="carta taula-compara grup" role="table" aria-label={tr`Comparació`}><div role="row"><span role="columnheader" /><b role="columnheader">A</b><b role="columnheader">B</b></div>
        {c.files.map((f) => <div role="row" key={f.nom}><span role="rowheader">{f.nom}</span>{(['a', 'b'] as const).map((k) => <b role="cell" key={k} className={f.millor === k ? 'guanya' : ''}>{f[k]}{f.millor === k && <><Icona nom="fet" mida={14} /><span className="nomes-lector">{tr`millor`}</span></>}</b>)}</div>)}</div>
      {c.forats && c.forats.length > 0 && <Grup titol={tr`Forat a forat`} peu={guany.length ? tr`A millor en ${plural(guany.filter((f) => f.a! < f.b!).length, tr`forat`, tr`forats`)}, B millor en ${plural(guany.filter((f) => f.b! < f.a!).length, tr`forat`, tr`forats`)}.` : undefined}>
        <div className="forats-compara"><div className="cap-compara"><span>{tr`Forat`}</span><span>A</span><span>B</span></div>{c.forats.map((f) => <div key={f.numero}><span>{f.numero}<small>{tr`Par ${f.par}`}</small></span><Score cops={f.a} par={f.par} /><Score cops={f.b} par={f.par} /></div>)}</div></Grup>}
    </Pantalla>
  );
}

/** Camps on s'ha jugat, amb el seu recorregut. */
function useCampsJugats() {
  const rs = useLiveQuery(rondesAcabades), l = useMemo(() => [...new Map((rs ?? []).map((r) => [`${r.campId}|${r.recorregutId}`, r])).entries()].map(([v, r]) => ({ v, r, n: rs!.filter((x) => `${x.campId}|${x.recorregutId}` === v).length })).sort((a, b) => b.n - a.n), [rs]);
  return { rs, l, opcions: l.map((x) => ({ v: x.v, t: `${x.r.copia.campNom}${l.filter((y) => y.r.campId === x.r.campId).length > 1 ? `, ${td(x.r.copia.recorregut.nom)}` : ''}` })) };
}
/** Mitjana sobre el par de cada forat d'un recorregut. */
export function PerForats() {
  const { rs, l, opcions } = useCampsJugats(), [k, setK] = useState<string | null>(null), t = l.find((x) => x.v === k) ?? l[0], f = useMemo(() => (t && rs ? rendimentForats(rs, t.r.campId, t.r.recorregutId) : []), [t?.v, rs]);
  if (!rs) return <Pantalla titol={tr`Forat a forat`} enrereA={E}><Carregant /></Pantalla>;
  if (!t || !f.length) return <Pantalla titol={tr`Forat a forat`} enrereA={E}><Estat icona="bandera" titol={tr`Encara no hi ha rondes`} /></Pantalla>;
  const max = Math.max(1, ...f.map((x) => Math.abs(x.sobrePar))), ord = [...f].sort((a, b) => a.sobrePar - b.sobrePar), pocs = t.n < 3;
  return (
    <Pantalla titol={tr`Forat a forat`} enrereA={E}>
      <Grup><FilaTria titol={tr`Camp`} valor={t.v} onCanvi={setK} opcions={opcions} /></Grup>
      {pocs && <Avis to="info">{tr`Només hi has jugat ${plural(t.n, tr`ronda`, tr`rondes`)}. Amb tres o més, la mitjana ja diu alguna cosa.`}</Avis>}
      {!pocs && ord.length > 3 && <div className="parell grup"><div className="dada"><span>{tr`El teu millor forat`}</span><b>{ord[0]!.numero}</b><small>{tr`${sig(ord[0]!.sobrePar)} de mitjana`}</small></div><div className="dada"><span>{tr`On més perds`}</span><b>{ord.at(-1)!.numero}</b><small>{tr`${sig(ord.at(-1)!.sobrePar)} de mitjana`}</small></div></div>}
      <Grup titol={tr`Mitjana sobre el par`} peu={tr`Una bola aixecada compta com a doble bogey. A la dreta del zero, per sobre del par.`}>
        <div className="barres-forat" role="list">{f.map((x) => <div role="listitem" key={x.numero}><b>{x.numero}</b><small>{tr`Par ${x.par}`}</small><span className="eix"><i className={x.sobrePar > 0 ? 'sobre' : 'sota'} style={{ [x.sobrePar > 0 ? 'left' : 'right']: '50%', width: `${(Math.abs(x.sobrePar) / max) * 48}%` }} /></span><b className="xifra">{sig(x.sobrePar)}</b>
          <small className="mes-dades">{[plural(x.vegades, tr`vegada`, tr`vegades`), x.millor !== null && tr`millor ${x.millor}`, x.gir !== null && tr`GIR ${nombre(x.gir)} %`, x.putts !== null && tr`${nombre(x.putts, 1)} putts`].filter(Boolean).join(' · ')}</small></div>)}</div>
      </Grup>
    </Pantalla>
  );
}
/** On acaben els cops mesurats, per camp, forat i pal. */
export function MapaCops() {
  const { rs, l, opcions } = useCampsJugats(), pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray()), [k, setK] = useState<string | null>(null), [forat, setForat] = useState('0'), [pal, setPal] = useState('');
  const amb = l.filter((x) => rs!.some((r) => `${r.campId}|${r.recorregutId}` === x.v && r.cops.length)), t = amb.find((x) => x.v === k) ?? amb[0], p = pals?.find((x) => x.id === pal) ?? null;
  const cops = useMemo(() => (t && rs ? copsDelCamp(rs, t.r.campId, t.r.recorregutId, Number(forat) || null, p) : []), [t?.v, rs, forat, pal, pals]), tots = useMemo(() => (t && rs ? copsDelCamp(rs, t.r.campId, t.r.recorregutId, null, null) : []), [t?.v, rs]);
  if (!rs || !pals) return <Pantalla titol={tr`Mapa de cops`} enrereA={E}><Carregant /></Pantalla>;
  if (!t) return <Pantalla titol={tr`Mapa de cops`} enrereA={E}><Estat icona="diana" titol={tr`Cap cop mesurat`} text={tr`Durant la ronda, activa el GPS i prem Pico aquí. En acabar-la, veuràs aquí on cauen els teus cops.`} /></Pantalla>;
  const fs = t.r.copia.recorregut.forats, f = fs.find((x) => x.numero === Number(forat));
  return (
    <Pantalla titol={tr`Mapa de cops`} enrereA={E}>
      <Grup>
        <FilaTria titol={tr`Camp`} valor={t.v} onCanvi={(v) => { setK(v); setForat('0'); }} opcions={opcions.filter((o) => amb.some((x) => x.v === o.v))} />
        <FilaTria titol={tr`Forat`} valor={forat} onCanvi={setForat} opcions={[{ v: '0', t: tr`Tots` }, ...fs.filter((x) => tots.some((c) => c.numero === x.numero)).map((x) => ({ v: String(x.numero), t: String(x.numero) }))]} />
        <FilaTria titol={tr`Pal`} valor={pal} onCanvi={setPal} opcions={[{ v: '', t: tr`Tots` }, ...pals.filter((x) => tots.some((c) => c.palId === x.id)).map((x) => ({ v: x.id, t: nomPal(x) }))]} />
      </Grup>
      <Suspense fallback={<Carregant />}><MapaCalor key={t.v} camp={{ id: t.r.campId, nom: t.r.copia.campNom, lat: t.r.copia.lat, lng: t.r.copia.lng }} cops={cops} forat={f?.posicions ?? null} /></Suspense>
      <p className="nota" style={{ margin: '10px 4px 0' }}>{cops.length >= 12 ? tr`${cops.length} cops. Com més clar, més n'hi han acabat.` : tr`${plural(cops.length, tr`cop`, tr`cops`)}. La taca de densitat surt a partir de 12.`} {tr`Només els que vas mesurar amb GPS precís.`}</p>
    </Pantalla>
  );
}

const fmt = (m: MetricaObjectiu, x: number) => { const q = METRIQUES.find((y) => y.id === m)!; return q.pct ? `${nombre(x)} %` : m === 'respecte18' ? sig(x) : nombre(x, 1); };
export function Objectius({ perfil }: { perfil: Perfil }) {
  const rs = useLiveQuery(rondesAcabades), [nou, setNou] = useState(false), { pregunta } = useAvisos(), l = perfil.objectius ?? [];
  if (!rs) return <Pantalla titol={tr`Objectius`} enrereA={E}><Carregant /></Pantalla>;
  return (
    <Pantalla titol={tr`Objectius`} enrereA={E} subtitol={tr`Mesurats amb les teves últimes ${RONDES_OBJECTIU} rondes.`}>
      {!l.length && <Estat icona="diana" titol={tr`Encara no tens cap objectiu`} text={tr`Tria què vols millorar i fins on. El progrés surt sol de les rondes que apuntes.`} />}
      {l.map((o) => { const v = valorMetrica(rs, o.metrica, o.tipus), p = progresObjectiu(o, v.valor); return (
        <section className="carta objectiu" key={o.id}><div><b>{nomMetrica(o.metrica)}</b><button className="rodo" aria-label={tr`Esborra l'objectiu`} onClick={async () => { if (await pregunta({ titol: tr`Esborrar aquest objectiu?`, accepta: tr`Esborra`, perill: true })) await canviaPerfil({ objectius: l.filter((x) => x.id !== o.id) }); }}><Icona nom="paperera" mida={18} /></button></div>
          <p><b className="xifra">{v.valor === null ? '–' : fmt(o.metrica, v.valor)}</b><span>{p?.fet ? tr`Objectiu aconseguit` : tr`meta ${fmt(o.metrica, o.meta)}`}</span></p>
          <div className={`progres ${p?.fet ? 'fet' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((p?.part ?? 0) * 100)} aria-label={nomMetrica(o.metrica)}><i style={{ width: `${(p?.part ?? 0) * 100}%` }} /></div>
          <small>{tr`Vas començar en ${fmt(o.metrica, o.inici)} el ${data(o.creat)}`}{o.tipus === 'pitch_and_putt' ? ` · ${tr`Pitch and putt`}` : ''}</small></section>); })}
      {l.length < 6 && <button className="boto" onClick={() => setNou(true)}><Icona nom="mes" mida={20} />{tr`Objectiu nou`}</button>}
      {nou && <Nou rs={rs} tanca={() => setNou(false)} posa={(o) => void canviaPerfil({ objectius: [...l, o] })} />}
    </Pantalla>
  );
}
function Nou({ rs, tanca, posa }: { rs: Ronda[]; tanca: () => void; posa: (o: Objectiu) => void }) {
  const [tipus, setTipus] = useState<TipusCamp>(rs[0]?.copia.tipus ?? 'golf'), [m, setM] = useState<MetricaObjectiu>('respecte18'), q = METRIQUES.find((x) => x.id === m)!, v = valorMetrica(rs, m, tipus), proposta = v.valor === null ? null : Math.max(q.min, Math.min(q.max, Math.round((v.valor + (q.baix ? -1 : 1) * q.pas * (q.pct ? 2 : 2)) / q.pas) * q.pas)), [meta, setMeta] = useState<number | null>(null), x = meta ?? proposta, be = v.valor !== null && x !== null && (q.baix ? x < v.valor : x > v.valor);
  return (
    <Full titol={tr`Objectiu nou`} tanca={tanca}>
      <Grup><div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Tipus de camp`} opcions={[{ v: 'golf', t: tr`Golf` }, { v: 'pitch_and_putt', t: tr`Pitch and putt` }]} valor={tipus} onCanvi={(t: TipusCamp) => { setTipus(t); setMeta(null); if (t !== 'golf' && q.golf) setM('respecte18'); }} /></span></div>
        <FilaTria titol={tr`Què`} valor={m} onCanvi={(z) => { setM(z as MetricaObjectiu); setMeta(null); }} opcions={METRIQUES.filter((z) => tipus === 'golf' || !z.golf).map((z) => ({ v: z.id, t: nomMetrica(z.id) }))} />
        <Fila titol={tr`Ara`} detall={v.rondes ? tr`En ${plural(v.rondes, tr`ronda`, tr`rondes`)}` : undefined} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{v.valor === null ? tr`Sense dades` : fmt(m, v.valor)}</b>} />
        {x !== null && <div className="fila"><span className="fila-cos"><b>{tr`Meta`}</b></span><Pas etiqueta={tr`meta`} valor={x} min={q.min} max={q.max} onCanvi={(n) => setMeta(x + (n > x ? 1 : -1) * q.pas)} text={fmt(m, x)} /></div>}</Grup>
      {v.valor === null ? <Avis>{tr`Encara no hi ha dades d'això. Apunta-ho en una ronda i podràs posar-te una meta.`}</Avis> : !be && <Avis>{tr`Ja hi ets. Posa't una meta millor que el teu valor d'ara.`}</Avis>}
      <button className="boto" disabled={!be} onClick={() => { posa({ id: nouId(), metrica: m, tipus, meta: x!, inici: v.valor!, creat: new Date().toISOString() }); tanca(); }}>{tr`Desa l'objectiu`}</button>
    </Full>
  );
}
