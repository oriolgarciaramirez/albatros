import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import type { Perfil } from '../../tipus';
import { bd, canviaPerfil } from '../../lib/bd';
import { ves } from '../../lib/encaminador';
import { data, nombre, nouId } from '../../lib/format';
import { usePantallaEncesa } from '../../lib/ganxos';
import { tr } from '../../lib/i18n';
import { vibraSiPot } from '../../lib/resposta';
import { historial, jocs, puntua } from '../../lib/jocs';
import { MIN_FORATS_ANALISI, onPerdoCops, textArea } from '../../lib/partida';
import { escalfament, plaSetmanal, rutinaInicial, setmana, type BlocPla } from '../../lib/pla';
import { desperta, to } from '../../lib/so';
import { Avis, Carregant, Estat, Fila, Grup, Pantalla, Pas, Segment, useAvisos } from '../../ui/components';
import { Icona } from '../../ui/Icona';
import { rondesAcabades } from '../Inici';
import { useEnviaRepte } from '../Reptes';

const nomBloc = (a: BlocPla['area']) => (a === 'escalfament' ? tr`Escalfament` : a === 'joc' ? tr`Joc` : textArea(a).nom);
export function PlaSetmanal({ perfil }: { perfil: Perfil }) {
  const rs = useLiveQuery(rondesAcabades), fetes = useLiveQuery(() => bd.practiques.where('joc').equals('pla').toArray());
  if (!rs || !fetes) return <Pantalla titol={tr`Pla de la setmana`} enrereA="/coach"><Carregant /></Pantalla>;
  const c = perfil.pla ?? { dies: 2, minuts: 45 }, an = onPerdoCops(rs.slice(0, 10)), p = plaSetmanal(an, c, setmana(), MIN_FORATS_ANALISI), fet = (id: string) => fetes.some((f) => f.id === id);
  return (
    <Pantalla titol={tr`Pla de la setmana`} enrereA="/coach" subtitol={p.ambDades ? tr`Fet amb els ${p.forats} forats amb putts de les teves últimes rondes.` : tr`Encara no hi ha prou dades teves: és un pla equilibrat. Apunta els putts de ${MIN_FORATS_ANALISI} forats i s'adaptarà.`}>
      <Grup>
        <div className="fila"><span className="fila-cos"><b>{tr`Dies per setmana`}</b></span><Pas etiqueta={tr`dies per setmana`} valor={c.dies} min={1} max={5} onCanvi={(dies) => void canviaPerfil({ pla: { ...c, dies } })} /></div>
        <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Minuts per sessió`} valor={String(c.minuts)} onCanvi={(m) => void canviaPerfil({ pla: { ...c, minuts: Number(m) } })} opcions={[30, 45, 60, 90].map((m) => ({ v: String(m), t: tr`${m} min` }))} /></span></div>
      </Grup>
      <Grup titol={tr`Repartiment`} peu={p.ambDades ? tr`En proporció als cops que perds a cada lloc, amb un mínim del 10 %.` : undefined}>{p.pesos.map((x) => <div className="perdua" key={x.area}><b>{textArea(x.area).nom}</b><b className="xifra">{nombre(x.pct * 100)} %</b><div className="barra-fina"><i className="neutre-accent" style={{ width: `${x.pct * 100}%` }} /></div></div>)}</Grup>
      {p.sessions.map((s) => (
        <Grup key={s.id} titol={tr`Sessió ${s.n}`} peu={s.lloc}>
          {s.blocs.map((b, i) => <Fila key={i} titol={b.e.nom} detall={`${nomBloc(b.area)} · ${b.e.text}`} valor={<span className="xifra">{tr`${b.minuts} min`}</span>} onClick={b.e.joc ? () => ves(`/coach/joc/${b.e.joc}`) : b.area === 'escalfament' ? () => ves('/coach/escalfament') : undefined} cap={!!b.e.joc || b.area === 'escalfament'} />)}
          <Fila icona={fet(s.id) ? 'fet' : 'mes'} titol={fet(s.id) ? tr`Sessió feta` : tr`Marca-la com a feta`} pressed={fet(s.id)} onClick={() => void (fet(s.id) ? bd.practiques.delete(s.id) : bd.practiques.put({ id: s.id, joc: 'pla', quan: new Date().toISOString(), punts: null }))} />
        </Grup>))}
      <p className="nota">{tr`El pla surt de regles fixes i canvia cada dilluns. Si tens una lesió o dolor, consulta un professional abans d'entrenar.`}</p>
    </Pantalla>
  );
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export function Escalfament() {
  const [m, setM] = useState<10 | 20 | 30>(10), [i, setI] = useState(-1), [falten, setFalten] = useState(0), [pausa, setPausa] = useState(false), l = escalfament(m);
  usePantallaEncesa(i >= 0);
  useEffect(() => { if (i < 0 || pausa || i >= l.length) return; const id = setInterval(() => setFalten((f) => { if (f > 1) return f - 1; void desperta().then((c) => { to(c, c.currentTime, 880, 0.15); to(c, c.currentTime + 0.2, 1175, 0.2); }).catch(() => {}); vibraSiPot([60, 60, 60]); setI((k) => k + 1); return l[i + 1]?.seg ?? 0; }), 1000); return () => clearInterval(id); }, [i, pausa, m]);
  const a = l[i];
  return (
    <Pantalla titol={tr`Escalfament`} enrereA="/coach">
      {i < 0 ? <>
        <Segment bloc etiqueta={tr`Temps disponible`} valor={String(m)} onCanvi={(x) => setM(Number(x) as 10)} opcions={[10, 20, 30].map((x) => ({ v: String(x), t: tr`${x} minuts` }))} />
        <Grup peu={tr`Moviments suaus. Si alguna cosa et fa mal, deixa-ho.`}>{l.map((p) => <Fila key={p.nom} titol={p.nom} detall={p.text} valor={<span className="xifra">{mmss(p.seg)}</span>} />)}</Grup>
        <button className="boto" onClick={() => { void desperta().catch(() => {}); setFalten(l[0]!.seg); setI(0); setPausa(false); }}><Icona nom="reprodueix" mida={20} />{tr`Comença l'escalfament`}</button>
      </> : a ? <div className="temporitzador" role="timer">
        <span>{tr`${i + 1} de ${l.length}`}</span><h2>{a.nom}</h2><p>{a.text}</p><b>{mmss(falten)}</b>
        <div className="progres"><i style={{ width: `${(1 - falten / a.seg) * 100}%` }} /></div>
        <div className="botons"><button className="boto suau" onClick={() => setPausa(!pausa)}>{pausa ? tr`Continua` : tr`Pausa`}</button><button className="boto" onClick={() => { setFalten(l[i + 1]?.seg ?? 0); setI(i + 1); }}>{tr`Següent`}</button></div><button className="boto enllac" onClick={() => setI(-1)}>{tr`Atura`}</button>
      </div> : <Estat icona="fet" titol={tr`A punt per jugar`} text={tr`Bona ronda.`}><button className="boto petit" onClick={() => ves('/jugar')}>{tr`Començar ronda`}</button></Estat>}
    </Pantalla>
  );
}

export function Rutina({ perfil }: { perfil: Perfil }) {
  const passos = perfil.rutina ?? rutinaInicial(), [t0, setT0] = useState<number | null>(null), [ara, setAra] = useState(0), [ultim, setUltim] = useState<number[]>([]);
  useEffect(() => { if (t0 === null) return; const id = setInterval(() => setAra(performance.now()), 100); return () => clearInterval(id); }, [t0]);
  const s = t0 === null ? 0 : (Math.max(ara, t0) - t0) / 1000, desa = (r: string[]) => void canviaPerfil({ rutina: r });
  const m = ultim.length ? ultim.reduce((a, b) => a + b, 0) / ultim.length : 0, disp = ultim.length > 2 ? Math.max(...ultim) - Math.min(...ultim) : null;
  return (
    <Pantalla titol={tr`Rutina abans del cop`} enrereA="/coach" subtitol={tr`Els mateixos passos i el mateix temps abans de cada cop. Escriu els teus.`}>
      <Grup>{passos.map((p, i) => <div className="fila" key={i}><b className="xifra" aria-hidden="true">{i + 1}</b><input className="camp-form" style={{ textAlign: 'left', width: '100%', padding: 0 }} defaultValue={p} aria-label={tr`Pas ${i + 1}`} onBlur={(e) => { const v = e.target.value.trim(); if (v !== p) desa(v ? passos.map((x, k) => (k === i ? v : x)) : passos.filter((_, k) => k !== i)); }} /></div>)}
        {passos.length < 8 && <Fila icona="mes" titol={tr`Afegeix un pas`} onClick={() => desa([...passos, tr`Pas nou`])} />}</Grup>
      <div className="temporitzador"><span>{t0 === null ? tr`Cronometra la rutina i mira si sempre dura igual` : tr`Prem quan tiris`}</span><b>{nombre(s, 1)} s</b>
        <button className="boto" onClick={() => { if (t0 === null) { const n = performance.now(); setT0(n); setAra(n); } else { setUltim([...ultim.slice(-9), s]); setT0(null); } }}>{t0 === null ? tr`Comença` : tr`He tirat`}</button>
        {ultim.length > 0 && <p>{tr`Mitjana de ${nombre(m, 1)} s en ${ultim.length} cops.`} {disp !== null && (disp <= 3 ? tr`És molt regular.` : tr`Entre el més curt i el més llarg hi ha ${nombre(disp, 1)} s: busca que s'assemblin.`)}</p>}</div>
      {perfil.rutina && <button className="boto suau" onClick={() => void canviaPerfil({ rutina: undefined })}>{tr`Torna a la rutina de sèrie`}</button>}
    </Pantalla>
  );
}

const TEMPOS = [{ v: '18/6', p: 18 / 30, b: 6 / 30 }, { v: '21/7', p: 21 / 30, b: 7 / 30 }, { v: '24/8', p: 24 / 30, b: 8 / 30 }, { v: '27/9', p: 27 / 30, b: 9 / 30 }, { v: '30/10', p: 1, b: 10 / 30 }];
export function Metronom() {
  const [tipus, setTipus] = useState<'swing' | 'putt'>('swing'), [k, setK] = useState('24/8'), [sona, setSona] = useState(false), [fase, setFase] = useState(-1), [err, setErr] = useState(false);
  usePantallaEncesa(sona);
  const T = TEMPOS.find((t) => t.v === k)!, puja = tipus === 'swing' ? T.p : T.p * 0.75, baixa = tipus === 'swing' ? T.b : (T.p * 0.75) / 2;
  useEffect(() => {
    if (!sona) { setFase(-1); return; }
    let id = 0, mort = false; const cicle = puja + baixa + 2.6;
    void desperta().then((c) => {
      if (mort) return; let prox = c.currentTime + 0.4; const cua: [number, number][] = [];
      const pas = () => { while (prox < c.currentTime + 0.5) { to(c, prox, 660); to(c, prox + puja, 880); to(c, prox + puja + baixa, 1320, 0.12, 0.7); cua.push([prox, 0], [prox + puja, 1], [prox + puja + baixa, 2], [prox + puja + baixa + 0.5, -1]); prox += cicle; } while (cua.length && cua[0]![0] <= c.currentTime) setFase(cua.shift()![1]); id = window.setTimeout(pas, 15); };
      pas();
    }).catch(() => { setErr(true); setSona(false); });
    return () => { mort = true; clearTimeout(id); };
  }, [sona, puja, baixa]);
  return (
    <Pantalla titol={tr`Metrònom`} enrereA="/coach" subtitol={tipus === 'swing' ? tr`Tres sons: comences, ets dalt de tot i impacte. La pujada dura tres vegades la baixada.` : tr`Per al putt, la pujada dura el doble de la baixada.`}>
      <Segment bloc etiqueta={tr`Tipus de cop`} valor={tipus} onCanvi={setTipus} opcions={[{ v: 'swing', t: tr`Swing, 3 a 1` }, { v: 'putt', t: tr`Putt, 2 a 1` }]} />
      <div className="metronom" aria-hidden="true">{[tr`Comença`, tr`Dalt`, tr`Impacte`].map((n, i) => <span key={n} className={fase === i ? 'ara' : ''}>{n}</span>)}</div>
      <Segment bloc etiqueta={tr`Velocitat`} valor={k} onCanvi={setK} opcions={TEMPOS.map((t) => ({ v: t.v, t: t.v }))} />
      <p className="nota" style={{ margin: '0 4px 16px' }}>{tr`Pujada de ${nombre(puja, 2)} s i baixada de ${nombre(baixa, 2)} s. Els nombres són fotogrames a 30 per segon, com se solen donar. Prova'ls i queda't el que et surti natural.`}</p>
      <button className="boto" onClick={() => setSona(!sona)}><Icona nom={sona ? 'pausa' : 'reprodueix'} mida={20} />{sona ? tr`Atura` : tr`Fes-lo sonar`}</button>
      {err && <Avis>{tr`No s'ha pogut obrir el so.`}</Avis>}
      <p className="nota" style={{ margin: '14px 4px 0' }}>{tr`Si no sents res, desactiva el mode silenci de l'iPhone i puja el volum.`}</p>
    </Pantalla>
  );
}

export function JocPractica({ id, perfil }: { id: string; perfil: Perfil }) {
  const envia = useEnviaRepte(perfil);
  const j = jocs().find((x) => x.id === id), l = useLiveQuery(() => bd.practiques.where('joc').equals(id).toArray(), [id]) ?? [], [v, setV] = useState<number[]>([]), [acabat, setAcabat] = useState<number | null>(null), desat = useRef(false);
  const { torrada } = useAvisos();
  if (!j) return <Pantalla titol={tr`Jocs de pràctica`} enrereA="/coach"><Estat icona="avis" titol={tr`Aquest joc no existeix`} /></Pantalla>;
  const h = historial(j, l), punts = puntua(j, v), i = v.length;
  const apunta = (x: number) => { const n = [...v, x]; setV(n); vibraSiPot(8); if (n.length === j.tirades.length && !desat.current) { desat.current = true; const p = puntua(j, n); setAcabat(p); void bd.practiques.put({ id: nouId(), joc: j.id, quan: new Date().toISOString(), punts: p, detall: n }).catch(() => torrada(tr`No s'ha pogut desar. Torna-ho a provar.`)); } };
  const rec = acabat !== null && h.partides.length > 1 && h.partides.slice(0, -1).every((p) => (j.millor === 'alt' ? p.punts! < acabat : p.punts! > acabat));
  return (
    <Pantalla titol={j.nom} enrereA="/coach" subtitol={j.text}>
      {acabat === null ? <div className="temporitzador">
        <span>{tr`${i + 1} de ${j.tirades.length}`}</span><h2>{j.tirades[i]}</h2><b>{punts}<small>{j.id === 'par18' ? tr` cops` : tr` punts`}</small></b>
        <div className={`respostes n${j.opcions.length}`}>{j.opcions.map((o) => <button key={o.t} onClick={() => apunta(o.v)}>{o.t}</button>)}</div>
        <button className="boto enllac" disabled={!i} onClick={() => setV(v.slice(0, -1))}><Icona nom="desfes" mida={18} />{tr`Desfés`}</button>
      </div> : <div className="temporitzador"><span>{rec ? tr`Rècord personal` : tr`Resultat`}</span><b>{acabat}<small>{j.id === 'par18' ? tr` cops, par ${j.maxim}` : tr` de ${j.maxim}`}</small></b>
        <button className="boto" onClick={() => { setV([]); setAcabat(null); desat.current = false; }}>{tr`Torna-hi`}</button>{(acabat > 0) && <button className="boto suau" onClick={() => void envia({ tipus: 'joc', joc: j.id, marca: acabat })}><Icona nom="comparteix" mida={20} />{tr`Repta un amic`}</button>}</div>}
      <Grup titol={tr`Historial`}>{h.partides.length ? <><Fila titol={tr`Millor`} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{h.millor}</b>} /><Fila titol={tr`Mitjana de les últimes 5`} valor={<span className="xifra">{nombre(h.mitjana!, 1)}</span>} /><Fila titol={tr`Últimes partides`} detall={[...h.partides].reverse().slice(0, 6).map((p) => `${data(p.quan).slice(0, 5)}: ${p.punts}`).join(' · ')} /></> : <Fila titol={tr`Encara no hi has jugat`} />}</Grup>
    </Pantalla>
  );
}
