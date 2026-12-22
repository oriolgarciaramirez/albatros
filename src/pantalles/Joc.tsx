import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import type { Cop, Jugador, Pal, Perfil, Posicions, Punt, ResultatForat, Ronda } from '../tipus';
import { bd, canviaPerfil, desaRonda, nomPal, nomPalDe } from '../lib/bd';
import { aplicaCorreccions, BUIDES } from '../lib/camps';
import { recomanaPal } from '../lib/estadistiques';
import { distancia, rumb, textVent, ventRelatiu } from '../lib/geo';
import { dist, converteix, handicapEnter, nombre, nouId, plural, respectePar } from '../lib/format';
import { textErrorUbicacio, useGps, usePantallaEncesa, type EstatUbicacio } from '../lib/ganxos';
import { copsRebuts, puntsStableford } from '../lib/handicap';
import { obtePrevisio, type HoraMeteo } from '../lib/meteo';
import { ambResultat, foratsDeRonda, gir, indexForat, jugat, NOM_RESULTAT, totals, troba, type ForatJugat } from '../lib/ronda';
import { enrere, ves } from '../lib/encaminador';
import { historialForat, textPartida } from '../lib/partida';
import { foratReal, HistorialForat } from '../ui/LlibreForats';
import { idNota } from '../ui/Nota';
import { AccionsPartida, Final, useAvisosPartida } from '../ui/Partida';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, Full, Grup, Pantalla, Score, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { Targeta } from './Ronda';
import { tr } from '../lib/i18n';

const MapaForat = lazy(() => import('../ui/MapaForat'));
export const PRECISIO_MAX = 15;
const CAP_PAL: Pal[] = [];
/** Més enllà d'això, el telèfon no és en aquest forat */
const LLUNY = 1500;
type Mesura = { rondaId: string; forat: number; punt: Punt; precisio: number };
const llegeixMesura = (id: string): Mesura | null => { try { const m = JSON.parse(localStorage.getItem('mesura') ?? 'null'); return m?.rondaId === id ? m : null; } catch { return null; } };
const desaMesura = (m: Mesura | null) => { try { if (m) localStorage.setItem('mesura', JSON.stringify(m)); else localStorage.removeItem('mesura'); } catch { /* sense espai */ } };

export function Joc({ id, perfil }: { id: string; perfil: Perfil }) {
  const [r, setR] = useState<Ronda | null | undefined>(undefined);
  useEffect(() => { bd.rondes.get(id).then((x) => setR(x ?? null), () => setR(null)); }, [id]);
  if (r === undefined) return <main className="joc"><Carregant text={tr`Recuperant la ronda…`} /></main>;
  if (r === null) return <Pantalla titol={tr`Ronda`} enrereA="/"><Estat icona="avis" titol={tr`Aquesta ronda ja no hi és`} /></Pantalla>;
  return <Pista inicial={r} perfil={perfil} />;
}

function Pista({ inicial, perfil }: { inicial: Ronda; perfil: Perfil }) {
  const [r, setR] = useState(inicial);
  const actual = useRef(inicial);
  const historia = useRef<Ronda[]>([]);
  const [nHist, setNHist] = useState(0);
  const [errDesa, setErrDesa] = useState(false);
  const [full, setFull] = useState<null | 'forats' | 'opcions' | 'mapa' | 'pal' | 'final' | 'historial'>(null);
  const [gpsActiu, setGpsActiu] = useState(() => localStorage.getItem('gps') === '1');
  const [mesura, setMesura_] = useState<Mesura | null>(() => llegeixMesura(inicial.id));
  const [copPendent, setCopPendent] = useState<{ inici: Mesura; final: Punt; precisio: number } | null>(null);
  const [altresPer, setAltresPer] = useState<string | null>(null);
  const { pregunta, torrada } = useAvisos();
  const gps = useGps(gpsActiu);
  const llum = usePantallaEncesa(perfil.pantallaEncesa);
  const setMesura = (m: Mesura | null) => { desaMesura(m); setMesura_(m); };
  const acabades = useLiveQuery(() => bd.rondes.where('estat').equals('acabada').toArray());
  const [vistos, setVistos] = useState<string[]>([]);
  const avisos = useAvisosPartida(r, perfil.avisos && inicial.estat !== 'acabada').filter((a) => !vistos.includes(a.id));

  // La mateixa ronda s'ha tocat des d'un altre aparell: s'agafa la versió barrejada
  useEffect(() => {
    const f = (e: Event) => {
      if (!(e as CustomEvent<string[]>).detail.includes(inicial.id)) return;
      void bd.rondes.get(inicial.id).then((x) => { if (!x) { ves('/', true); return; } historia.current = []; setNHist(0); actual.current = { ...x, foratActual: actual.current.foratActual }; setR(actual.current); });
    };
    addEventListener('ronda-remota', f);
    return () => removeEventListener('ronda-remota', f);
  }, [inicial.id]);

  // Cada canvi s'escriu a l'instant. L'estat en memòria mana, perquè la targeta respongui sempre.
  const desa = useCallback((nova: Ronda, amaga = false) => {
    if (!amaga) { historia.current = [...historia.current.slice(-39), actual.current]; setNHist(historia.current.length); }
    actual.current = nova;
    setR(nova);
    desaRonda(nova).then(() => setErrDesa(false), () => setErrDesa(true));
  }, []);
  const desfes = () => {
    const h = historia.current.pop();
    if (!h) return;
    setNHist(historia.current.length);
    desa(h, true);
    torrada(tr`S'ha desfet l'últim canvi`);
  };

  const fs = foratsDeRonda(r);
  const i = Math.max(0, fs.findIndex((f) => f.numero === r.foratActual));
  const f = fs[i]!;
  const jo = r.jugadors.find((j) => j.jo)!;
  const res = troba(r, jo.id, f.numero);
  const t = totals(r, jo);
  const rebuts = copsRebuts(jo.handicapJoc, f.index, fs.length);
  const pos: Posicions = f.forat.posicions ?? BUIDES;
  const vesForat = (k: number) => { const g = fs[k]; if (g) { desa({ ...actual.current, foratActual: g.numero }, true); scrollTo(0, 0); } };
  const apunta = (jid: string, c: Partial<ResultatForat>) => { desa(ambResultat(actual.current, jid, f.numero, c)); navigator.vibrate?.(8); };

  // Lliscar per canviar de forat
  const toc = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => { const o = e.target as HTMLElement; toc.current = o.closest('.mapa-caixa,.obstacles,input,select') || e.touches.length > 1 ? null : { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY }; };
  const onTouchEnd = (e: TouchEvent) => {
    if (!toc.current || full) return;
    const dx = e.changedTouches[0]!.clientX - toc.current.x, dy = e.changedTouches[0]!.clientY - toc.current.y;
    // Les vores queden per al gest d'enrere del sistema
    if (toc.current.x > 24 && toc.current.x < innerWidth - 24 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) vesForat(i + (dx < 0 ? 1 : -1));
    toc.current = null;
  };
  const activaGps = async () => {
    if (!gpsActiu && localStorage.getItem('gps') === null) {
      if (!(await pregunta({ titol: tr`Activar el GPS?`, text: tr`El telèfon farà servir la teva ubicació per dir-te què falta fins al green i mesurar cops. No surt del telèfon.

Només funciona amb l'app oberta i la pantalla encesa, i gasta més bateria.`, accepta: tr`Activa`, cancella: tr`Ara no` }))) return;
    }
    try { localStorage.setItem('gps', gpsActiu ? '0' : '1'); } catch { /* mode privat */ }
    setGpsActiu(!gpsActiu);
  };
  const desaPosicions = async (p: Partial<Posicions>) => {
    const clau = `${r.recorregutId}:${f.numero}`;
    const abans = await bd.posicions.get(clau);
    await bd.posicions.put({ clau, recorregutId: r.recorregutId, numero: f.numero, posicions: { ...abans?.posicions, ...p }, quan: new Date().toISOString() });
    const a = actual.current;
    const nova = { clau, recorregutId: r.recorregutId, numero: f.numero, posicions: p, quan: '' };
    desa({ ...a, copia: { ...a.copia, recorregut: aplicaCorreccions(a.copia.recorregut, [nova]) } }, true);
    torrada(tr`Posició desada`);
  };
  const acabaCop = (palId: string | null) => {
    if (!copPendent) return;
    const c: Cop = { id: nouId(), numeroForat: copPendent.inici.forat, palId, inici: copPendent.inici.punt, final: copPendent.final, metres: distancia(copPendent.inici.punt, copPendent.final), precisio: Math.max(copPendent.inici.precisio, copPendent.precisio), quan: new Date().toISOString() };
    desa({ ...actual.current, cops: [...actual.current.cops, c] });
    setCopPendent(null); setMesura(null); setFull(null);
    torrada(tr`Cop desat: ${dist(c.metres, perfil.unitat)}`);
  };
  const corregint = inicial.estat === 'acabada';
  const surt = () => (corregint ? enrere(`/ronda/${r.id}`) : ves('/'));

  const nomBoto = (c: number) => NOM_RESULTAT(c - f.par, c);
  const chips = [f.par - 2, f.par - 1, f.par, f.par + 1, f.par + 2].filter((c) => c >= 1);
  return (
    <main className="joc" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <h1 className="nomes-lector">{tr`Forat ${f.numero}, par ${f.par}`}. {r.copia.campNom}</h1>
      <div className="joc-cap">
        <button className="rodo" onClick={surt} aria-label={corregint ? tr`Torna a la ronda. Els canvis ja estan desats` : tr`Surt a l'inici. La ronda queda desada`}><Icona nom="enrere" /></button>
        <button className="rodo ample" onClick={() => setFull('forats')}>{tr`Forat ${i + 1} de ${fs.length}`} <span className="nomes-lector">{tr`Mostra tots els forats`}</span><Icona nom="llista" mida={18} /></button>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="rodo" onClick={desfes} disabled={!nHist} aria-label={tr`Desfés`}><Icona nom="desfes" /></button>
          <button className="rodo" onClick={() => setFull('opcions')} aria-label={tr`Opcions de la ronda`}><Icona nom="ajustos" /></button>
        </div>
      </div>
      {errDesa && <Avis to="mal">{tr`No s'ha pogut desar l'últim canvi. Allibera espai al telèfon i torna a apuntar el forat.`}</Avis>}
      {/* D'un en un: la targeta ha de quedar a mà */}
      {avisos.slice(0, 1).map((a) => <Avis key={a.id} to={a.to}>{a.text} <button className="tanca-avis" onClick={() => setVistos([...vistos, a.id])}>{avisos.length > 1 ? tr`Entesos, en queden ${avisos.length - 1}` : tr`Entesos`}</button></Avis>)}
      {textPartida(r) && <p className="marcador" aria-live="polite">{textPartida(r)}</p>}
      <section className="forat-cap">
        <div className="forat-num" aria-hidden="true">{f.numero}</div>
        <div className="forat-dades">
          <div><span>{tr`Par`}</span><br /><b>{f.par}</b></div>
          <div><span>{perfil.unitat === 'm' ? tr`Metres` : tr`Iardes`}</span><br /><b>{f.metres ? nombre(Math.round(converteix(f.metres, perfil.unitat))) : '–'}</b></div>
          <div><span>{tr`Hàndicap`}</span><br /><b>{indexForat(f.forat, r.copia.tee) ?? '–'}</b></div>
          <span className="rebuts">{f.index === null ? tr`Falta l'hàndicap del forat: no reps cops` : rebuts > 0 ? tr`Reps ${plural(rebuts, tr`cop`, tr`cops`)}` : rebuts < 0 ? tr`Dones ${plural(-rebuts, tr`cop`, tr`cops`)}` : tr`No hi reps cops`}</span>
        </div>
      </section>

      <Gps r={r} pos={pos} gps={gps} actiu={gpsActiu} activa={activaGps} perfil={perfil} mesura={mesura}
        obreMapa={() => setFull('mapa')}
        marca={() => {
          const p = gps.punt;
          if (!p) return;
          if (!mesura) { setMesura({ rondaId: r.id, forat: f.numero, punt: { lat: p.lat, lng: p.lng }, precisio: p.precisio }); torrada(tr`Inici marcat. Camina fins a la bola`); }
          else { setCopPendent({ inici: mesura, final: { lat: p.lat, lng: p.lng }, precisio: p.precisio }); setFull('pal'); }
        }}
        cancella={() => { setMesura(null); torrada(tr`Mesura cancel·lada`); }} />

      <section aria-label={tr`Els teus cops al forat ${f.numero}`}>
        <div className="resultats">
          {chips.map((c) => <button key={c} className={c === f.par ? 'par' : ''} aria-pressed={res?.cops === c && !res.aixecada} onClick={() => apunta(jo.id, { cops: c, aixecada: false })}><b>{c}</b> {c === 1 ? tr`En un` : c - f.par === 2 ? tr`Doble` : nomBoto(c)}</button>)}
        </div>
        <div className="sota-resultats" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button aria-pressed={!!res && res.cops !== null && !res.aixecada && !chips.includes(res.cops)} onClick={() => setAltresPer(jo.id)}>{res && res.cops !== null && !res.aixecada && !chips.includes(res.cops) ? tr`${res.cops} cops` : tr`Altres cops`}</button>
          <button aria-pressed={!!res?.aixecada} onClick={() => apunta(jo.id, res?.aixecada ? { aixecada: false } : { aixecada: true, cops: null, putts: null })}>{tr`Bola aixecada`}</button>
        </div>
      </section>

      {r.jugadors.length > 1 && (
        <Grup titol={tr`Acompanyants`}>
          {r.jugadors.filter((j) => !j.jo).map((j) => <Acompanyant key={j.id} j={j} f={f} n={fs.length} r={r} apunta={apunta} altres={() => setAltresPer(j.id)} />)}
        </Grup>
      )}
      {perfil.detall !== 'rapid' && <Detalls key={f.numero} f={f} res={res} tot={perfil.detall === 'detallat'} canvia={(c) => apunta(jo.id, c)} />}
      <Passat r={r} numero={f.numero} rondes={acabades ?? []} obre={() => setFull('historial')} />


      <div className="joc-peu">
        <button className="seg" disabled={i === 0} onClick={() => vesForat(i - 1)} aria-label={tr`Forat anterior`}><Icona nom="enrere" /></button>
        <button className="totals" onClick={() => setFull('forats')}>
          <span><span>{tr`Total`}</span> <b>{t.cops || '–'}</b></span>
          <span><span>{tr`Al par`}</span> <b>{t.jugats > t.aixecades ? respectePar(t.respecte) : '–'}</b></span>
          <span><span>{tr`Punts`}</span> <b>{t.punts}</b></span>
          <span className="nomes-lector">{tr`Mostra la targeta`}</span>
        </button>
        {i < fs.length - 1
          ? <button className={`seg ${jugat(res) ? 'fet' : ''}`} onClick={() => vesForat(i + 1)} aria-label={tr`Forat següent`}><Icona nom="cap" /></button>
          : <button className={`seg ample ${jugat(res) ? 'fet' : ''}`} onClick={() => (corregint ? surt() : setFull('final'))}>{corregint ? tr`Fet` : tr`Acaba`}</button>}
      </div>

      {altresPer && (
        <Full titol={tr`Quants cops?`} tanca={() => setAltresPer(null)}>
          <div className="graella-forats">
            {Array.from({ length: 18 }, (_, k) => k + 1).map((c) => <button key={c} style={{ fontSize: '1.3rem', fontWeight: 650, color: 'var(--text)' }} aria-label={plural(c, tr`cop`, tr`cops`)} onClick={() => { apunta(altresPer, { cops: c, aixecada: false }); setAltresPer(null); }}>{c}</button>)}
          </div>
          {jugat(troba(r, altresPer, f.numero)) && <button className="boto suau" style={{ marginTop: 16 }} onClick={() => { apunta(altresPer, { cops: null, aixecada: false, putts: null }); setAltresPer(null); torrada(tr`Forat ${f.numero} sense resultat`); }}>{tr`Esborra el resultat`}</button>}
        </Full>
      )}
      {full === 'forats' && (
        <Full titol={tr`Targeta`} tanca={() => setFull(null)} alt>
          <div className="graella-forats" style={{ marginBottom: 20 }}>
            {fs.map((g, k) => { const x = troba(r, jo.id, g.numero); return <button key={g.numero} className={k === i ? 'actual' : ''} onClick={() => { vesForat(k); setFull(null); }}><span className="nomes-lector">{tr`Forat`}</span> {g.numero} <Score cops={x?.cops ?? null} par={g.par} aixecada={x?.aixecada} /></button>; })}
          </div>
          <Targeta r={r} />
          {!corregint && <button className="boto" style={{ marginTop: 18 }} onClick={() => setFull('final')}>{tr`Acaba la ronda`}</button>}
        </Full>
      )}
      {full === 'opcions' && (
        <Full titol={tr`Opcions`} tanca={() => setFull(null)}>
          {!corregint && <AccionsPartida r={r} dins acaba={() => setFull('final')} tanca={() => setFull(null)} />}
          <Grup titol={tr`Què s'apunta a cada forat`}><div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Què s'apunta a cada forat`} opcions={[{ v: 'rapid', t: tr`Ràpid` }, { v: 'normal', t: tr`Normal` }, { v: 'detallat', t: tr`Detallat` }]} valor={perfil.detall} onCanvi={(detall) => void canviaPerfil({ detall })} /></span></div></Grup>
          <Grup peu={llum === 'no_disponible' ? tr`Aquest navegador no permet mantenir la pantalla encesa.` : llum === 'actiu' ? tr`La pantalla es manté encesa mentre jugues.` : tr`El telèfon es bloquejarà com sempre.`}>
            <FilaInterruptor icona="sol" titol={tr`Pantalla encesa`} valor={perfil.pantallaEncesa} onCanvi={(v) => void canviaPerfil({ pantallaEncesa: v })} />
            <FilaInterruptor icona="mira" titol={tr`GPS`} detall={tr`Només funciona amb l'app oberta`} valor={gpsActiu} onCanvi={() => void activaGps()} />
          </Grup>
          <Grup peu={tr`Amaga la recomanació de pal, els consells i el vent. Consulta les regles locals de la prova.`}>
            <FilaInterruptor icona="trofeu" titol={tr`Mode competició`} valor={r.competicio} onCanvi={(v) => desa({ ...actual.current, competicio: v }, true)} />
          </Grup>
          <Grup titol={tr`Notes de la ronda`} farcit><textarea className="notes-area" aria-label={tr`Notes de la ronda`} value={r.notes} onChange={(e) => desa({ ...actual.current, notes: e.target.value }, true)} placeholder={tr`Estat del camp, sensacions…`} /></Grup>
          {r.cops.length > 0 && <CopsMesurats r={r} perfil={perfil} esborra={(cid) => desa({ ...actual.current, cops: actual.current.cops.filter((c) => c.id !== cid) })} />}
        </Full>
      )}
      {full === 'historial' && <Full titol={tr`Forat ${f.numero}`} tanca={() => setFull(null)}><HistorialForat campId={r.campId} r={r.copia.recorregut} numero={f.numero} rondes={acabades ?? []} tret={r.id} /></Full>}
      {full === 'mapa' && <FullMapa f={f} pos={pos} gps={gps} centreCamp={r.copia} perfil={perfil} desa={desaPosicions} tanca={() => setFull(null)} />}
      {full === 'pal' && copPendent && <TriaPal metres={distancia(copPendent.inici.punt, copPendent.final)} precisio={Math.max(copPendent.inici.precisio, copPendent.precisio)} perfil={perfil} tria={acabaCop} tanca={() => { setCopPendent(null); setFull(null); }} />}
      {full === 'final' && <Final r={r} tanca={() => setFull(null)} />}
    </main>
  );
}

/** Una línia amb el que has fet aquí altres vegades. Obre l'historial i la nota del forat. */
function Passat({ r, numero, rondes, obre }: { r: Ronda; numero: number; rondes: Ronda[]; obre: () => void }) {
  const h = historialForat(rondes, r.campId, r.recorregutId, numero, r.id);
  const nota = useLiveQuery(() => bd.notes.get(idNota(r.campId, r.recorregutId, foratReal(r.copia.recorregut, numero))), [r.campId, r.recorregutId, numero]);
  return <Grup><Fila icona="nota" titol={h.mitjana !== null ? tr`Aquí fas ${nombre(h.mitjana, 1)} de mitjana, el millor ${h.millor}` : tr`Primer cop en aquest forat`} detall={nota?.text || tr`Historial i nota d'aquest forat`} onClick={obre} cap /></Grup>;
}

function Gps({ r, pos, gps, actiu, activa, perfil, mesura, obreMapa, marca, cancella }: { r: Ronda; pos: Posicions; gps: EstatUbicacio; actiu: boolean; activa: () => void; perfil: Perfil; mesura: Mesura | null; obreMapa: () => void; marca: () => void; cancella: () => void }) {
  const pals = useLiveQuery(() => bd.pals.toArray()) ?? CAP_PAL;
  // Només les acabades: així apuntar un cop no obliga a rellegir tot l'historial
  const acabades = useLiveQuery(() => bd.rondes.where('estat').equals('acabada').toArray());
  const p = gps.punt;
  const [ara, setAra] = useState(Date.now);
  useEffect(() => { if (!actiu) return; const id = setInterval(() => setAra(Date.now()), 5000); return () => clearInterval(id); }, [actiu]);
  const antic = p ? Math.round((ara - p.quan) / 1000) : 0;
  const lluny = p && pos.centre ? distancia(p, pos.centre) > LLUNY : false;
  const des: Punt | null = p && !lluny ? p : pos.tee;
  const dc = des && pos.centre ? distancia(des, pos.centre) : null;
  const u = (x: number | null) => (x === null ? '–' : nombre(Math.round(converteix(x, perfil.unitat))));
  const obs = des && pos.centre ? pos.obstacles.map((o) => ({ ...o, d: distancia(des, o) })).filter((o) => o.d > 8 && distancia(o, pos.centre!) < dc! + 25).sort((a, b) => a.d - b.d) : [];
  const dcm = dc === null ? null : Math.round(dc);
  const rec = useMemo(() => (!r.competicio && dcm !== null && dcm > 15 && acabades ? recomanaPal(dcm, pals, [...acabades.filter((x) => x.id !== r.id), r]) : null), [r.competicio, dcm, pals, acabades, r.cops]);
  const vent = useVent(r, !r.competicio);
  const rel = vent && des && pos.centre ? ventRelatiu(vent.direccio, rumb(des, pos.centre)) : null;
  if (!pos.centre && !actiu) return (
    <section className="gps">
      <p style={{ fontWeight: 600 }}>{tr`Sense posició del green`}</p>
      <p className="nota">{tr`Marca'l al mapa o activa el GPS i marca'l quan hi arribis. Es desa per a la propera vegada.`}</p>
      <div className="gps-botons"><button className="boto petit suau" onClick={activa}><Icona nom="mira" mida={20} />{tr`Activa GPS`}</button><button className="boto petit suau" onClick={obreMapa}><Icona nom="mapa" mida={20} />{tr`Mapa`}</button></div>
    </section>
  );
  return (
    <section className="gps" aria-label={tr`Distàncies al green`}>
      <div className="gps-tres">
        <div><span>{tr`Entrada`}</span><b>{u(des && pos.entrada ? distancia(des, pos.entrada) : null)}</b></div>
        <div className="mig"><span>{tr`Centre del green`}</span><b>{u(dc)}</b></div>
        <div><span>{tr`Fons`}</span><b>{u(des && pos.fons ? distancia(des, pos.fons) : null)}</b></div>
      </div>
      <div className="gps-peu">
        <span>{!actiu ? tr`Des del tee. GPS apagat` : gps.error === 'denegat' ? tr`Sense permís d'ubicació` : !p ? tr`Buscant senyal GPS…` : lluny ? tr`Des del tee. Ets lluny del forat` : tr`Des d'on ets, amb ±${nombre(Math.round(p.precisio))} m`}</span>
        <span>{perfil.unitat === 'm' ? tr`metres` : tr`iardes`}</span>
      </div>
      {actiu && gps.error && <div style={{ marginTop: 10 }}><Avis>{textErrorUbicacio(gps.error)}</Avis></div>}
      {actiu && p && p.precisio > PRECISIO_MAX && <div style={{ marginTop: 10 }}><Avis>{tr`El GPS és poc precís ara mateix (±${nombre(Math.round(p.precisio))} m). Espera uns segons a cel obert abans de fiar-te'n.`}</Avis></div>}
      {actiu && p && !gps.error && antic > 20 && <div style={{ marginTop: 10 }}><Avis>{tr`L'última lectura del GPS és de fa ${antic} s. Si t'has mogut, espera que s'actualitzi.`}</Avis></div>}
      {obs.length > 0 && <div className="obstacles" role="group" tabIndex={0} aria-label={tr`Obstacles`}>{obs.map((o, k) => <span className="etiqueta" key={k}><Icona nom={o.tipus === 'aigua' ? 'gota' : 'bola'} mida={14} />{o.tipus === 'aigua' ? tr`Aigua` : tr`Búnquer`} {u(o.d)}</span>)}</div>}
      {rel && vent && <p style={{ marginTop: 10, fontSize: '.9rem' }}><Icona nom="vent" mida={18} /> <span style={{ verticalAlign: 4 }}>{textVent(rel, nombre(vent.vent))}</span></p>}
      {rec && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}><Icona nom="bossa" mida={20} />{tr`Pal: ${nomPal(rec.pal)}`}<span className="cap" style={{ marginLeft: 'auto', color: 'var(--text3)' }}><Icona nom="cap" mida={16} /></span></summary>
          <p className="nota">{tr`El centre és a ${dist(dc!, perfil.unitat)}. Amb el pal ${nomPal(rec.pal)} fas ${dist(rec.mitjana, perfil.unitat)} de mitjana en ${rec.cops} cops mesurats, amb una dispersió de ±${dist(rec.dispersio, perfil.unitat)}.`} {rec.alternativa ? tr`La segona opció és ${nomPal(rec.alternativa.pal)}, amb ${dist(rec.alternativa.mitjana, perfil.unitat)}.` : ''} {tr`No té en compte ni el vent ni el desnivell.`}</p>
        </details>
      )}
      {r.competicio && <p className="nota" style={{ marginTop: 8 }}>{tr`Mode competició. Consulta les regles locals: poden prohibir els mesuradors de distància.`}</p>}
      <div className="gps-botons">
        {!actiu ? <button className="boto petit suau" onClick={activa}><Icona nom="mira" mida={20} />{tr`Activa GPS`}</button>
          : <button className={`boto petit ${mesura ? '' : 'suau'}`} disabled={!p} onClick={marca}><Icona nom="regle" mida={20} />{mesura ? tr`Final: ${p ? dist(distancia(mesura.punt, p), perfil.unitat) : '…'}` : tr`Mesura cop`}</button>}
        {mesura && actiu ? <button className="boto petit suau" onClick={cancella}>{tr`Cancel·la`}</button> : <button className="boto petit suau" onClick={obreMapa}><Icona nom="mapa" mida={20} />{tr`Mapa`}</button>}
      </div>
    </section>
  );
}

function useVent(r: Ronda, actiu: boolean): HoraMeteo | null {
  const [h, setH] = useState<HoraMeteo | null>(null);
  useEffect(() => {
    if (!actiu) { setH(null); return; }
    let mort = false;
    // Si falla, simplement no surt: el temps mai no pot aturar la targeta
    obtePrevisio(r.copia).then(({ previsio }) => {
      const a = new Date(), d = (n: number) => String(n).padStart(2, '0');
      if (!mort) setH(previsio.hores.find((x) => x.hora === `${a.getFullYear()}-${d(a.getMonth() + 1)}-${d(a.getDate())}T${d(a.getHours())}:00`) ?? null);
    }).catch(() => {});
    return () => { mort = true; };
  }, [r.campId, r.foratActual, actiu]);
  return h;
}

function Detalls({ f, res, canvia, tot }: { f: ForatJugat; res: ResultatForat | undefined; tot: boolean; canvia: (c: Partial<ResultatForat>) => void }) {
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray()) ?? [];
  const g = gir(res, f.par);
  const alterna = <T,>(ara: T | null | undefined, v: T) => (ara === v ? null : v);
  return (
    <section className="carta grup" aria-label={tr`Detalls del forat`}>
      <div className="detall"><span>{tr`Putts`}</span>
        <div className="opcions" role="group" aria-label={tr`Putts`}>{[0, 1, 2, 3, 4, 5].map((n) => <button key={n} aria-pressed={res?.putts === n} disabled={!!res?.cops && n > res.cops} onClick={() => canvia({ putts: alterna(res?.putts, n) })}>{n}</button>)}</div></div>
      {f.par > 3 && <div className="detall"><span>{tr`Carrer`}</span>
        <div className="opcions" role="group" aria-label={tr`Carrer`}>{([['esquerra', tr`Esquerra`], ['centre', tr`Centre`], ['dreta', tr`Dreta`]] as const).map(([v, t]) => <button key={v} aria-pressed={res?.carrer === v} onClick={() => canvia({ carrer: alterna(res?.carrer, v) })}>{t}</button>)}</div></div>}
      {tot && <div className="detall"><span>{tr`Green en regulació`}<em style={{ fontStyle: 'normal' }}>{res?.girManual !== null && res?.girManual !== undefined ? tr`Corregit a mà` : g === null ? tr`Surt sol amb cops i putts` : tr`Calculat`}</em></span>
        <div className="opcions" role="group" aria-label={tr`Green en regulació`}><button aria-pressed={g === true} onClick={() => canvia({ girManual: alterna(res?.girManual, true) })}>{tr`Sí`}</button><button aria-pressed={g === false} onClick={() => canvia({ girManual: alterna(res?.girManual, false) })}>{tr`No`}</button></div></div>}
      {tot && <div className="detall"><span>{tr`Búnquer`}</span>
        <div className="opcions" role="group" aria-label={tr`Búnquer`}><button aria-pressed={res?.bunker === true} onClick={() => canvia({ bunker: alterna(res?.bunker, true) })}>{tr`Sí`}</button><button aria-pressed={res?.bunker === false} onClick={() => canvia({ bunker: alterna(res?.bunker, false) })}>{tr`No`}</button></div></div>}
      <div className="detall"><span>{tr`Cops de penalitat`}</span>
        <div className="opcions" role="group" aria-label={tr`Cops de penalitat`}>{[0, 1, 2, 3, 4].map((n) => <button key={n} aria-pressed={res?.penalitats === n} onClick={() => canvia({ penalitats: alterna(res?.penalitats, n) })}>{n}</button>)}</div></div>
      {tot && <div className="fila"><label htmlFor="pal-sortida">{tr`Pal de sortida`}</label><select id="pal-sortida" value={res?.palSortida ?? ''} onChange={(e) => canvia({ palSortida: e.target.value || null })}><option value="">{tr`Sense apuntar`}</option>{pals.filter((p) => p.actiu && p.tipus !== 'putter').map((p) => <option key={p.id} value={p.nom}>{nomPal(p)}</option>)}</select></div>}
    </section>
  );
}

function Acompanyant({ j, f, n, r, apunta, altres }: { j: Jugador; f: ForatJugat; n: number; r: Ronda; apunta: (id: string, c: Partial<ResultatForat>) => void; altres: () => void }) {
  const x = troba(r, j.id, f.numero);
  const reb = copsRebuts(j.handicapJoc, f.index, n);
  const pts = jugat(x) ? puntsStableford(x.cops, x.aixecada, f.par, reb) : null;
  const t = totals(r, j);
  return (
    <div className="fila">
      <span className="fila-cos"><b>{j.nom}</b><small>{t.jugats ? `${t.cops ? `${respectePar(t.respecte)} · ` : ''}${tr`${t.punts} pts`}` : (j.hi === null ? tr`Sense hàndicap` : tr`Hàndicap de joc ${handicapEnter(j.handicapJoc)}`)}{pts !== null ? ` · ${tr`${pts} aquí`}` : ''}</small></span>
      <div className="pas" role="group" aria-label={tr`Cops de ${j.nom}`}>
        <button disabled={!x || (x.cops ?? 0) <= 1} onClick={() => apunta(j.id, { cops: x!.cops! - 1, aixecada: false })} aria-label={tr`Un cop menys per a ${j.nom}`}><Icona nom="menys" mida={20} /></button>
        <button className={`valor ${jugat(x) ? 'ple' : ''}`} style={jugat(x) ? undefined : { color: 'var(--text3)' }} onClick={() => (jugat(x) ? altres() : apunta(j.id, { cops: f.par, aixecada: false }))} aria-label={jugat(x) ? `${x.aixecada ? '–' : x.cops}, ${tr`cops de ${j.nom}. Canvia-ho`}` : `${f.par}, ${tr`apunta el par a ${j.nom}`}`}>{x?.aixecada ? '–' : x?.cops ?? f.par}</button>
        <button disabled={!jugat(x)} onClick={() => apunta(j.id, { cops: (x!.cops ?? f.par) + 1, aixecada: false })} aria-label={tr`Un cop més per a ${j.nom}`}><Icona nom="mes" mida={20} /></button>
        <button aria-pressed={!!x?.aixecada} onClick={() => apunta(j.id, x?.aixecada ? { aixecada: false } : { aixecada: true, cops: null })} aria-label={tr`Bola aixecada de ${j.nom}`} style={x?.aixecada ? { background: 'var(--accent-fons)', color: 'var(--sobre-accent)' } : undefined}><Icona nom="x" mida={18} /></button>
      </div>
    </div>
  );
}

function FullMapa({ f, pos, gps, centreCamp, perfil, desa, tanca }: { f: ForatJugat; pos: Posicions; gps: EstatUbicacio; centreCamp: Punt; perfil: Perfil; desa: (p: Partial<Posicions>) => Promise<void>; tanca: () => void }) {
  const [edita, setEdita] = useState(!pos.centre);
  const centre = useRef<Punt | null>(null);
  const NOMS = { tee: tr`Tee`, entrada: tr`Entrada`, centre: tr`Centre`, fons: tr`Fons` };
  type Clau = keyof typeof NOMS;
  const [que, setQue] = useState<Clau>(!pos.centre ? 'centre' : 'tee');
  const g = gps.punt;
  const [toc, setToc] = useState<Punt | null>(null);
  const aprop = g && distancia(g, pos.centre ?? centreCamp) < LLUNY ? g : null;
  const des = aprop ?? pos.tee;
  const posa = (p: Punt | null) => { if (p) void desa({ [que]: { lat: p.lat, lng: p.lng } }); };
  const obstacle = (tipus: 'bunker' | 'aigua') => { const p = centre.current; if (p) void desa({ obstacles: [...pos.obstacles, { ...p, tipus }] }); };
  return (
    <Full titol={tr`Mapa del forat ${f.numero}`} tanca={tanca} accio={<button className="rodo" aria-pressed={edita} onClick={() => setEdita(!edita)}>{edita ? tr`Fet` : tr`Corregeix`}</button>}>
      <Suspense fallback={<Carregant text={tr`Carregant l'ortofoto…`} />}><MapaForat posicions={pos} centreCamp={centreCamp} jo={aprop} editable={edita} onCentre={(p) => { centre.current = p; }} toc={edita ? null : toc} onToc={setToc} /></Suspense>
      {edita ? (
        <div style={{ marginTop: 14 }}>
          <Segment4 valor={que} onCanvi={setQue} noms={NOMS} pos={pos} />
          <div className="apila" style={{ marginTop: 12 }}>
            <button className="boto" onClick={() => posa(centre.current)}>{tr`Marca-ho on hi ha la creu`}</button>
            <button className="boto suau" disabled={!g || g.precisio > 30} onClick={() => posa(g)}>{g ? tr`Marca-ho on soc (±${nombre(Math.round(g.precisio))} m)` : tr`Activa el GPS per marcar-ho on ets`}</button>
            <div className="botons"><button className="boto suau" onClick={() => obstacle('bunker')}>{tr`Afegeix búnquer`}</button><button className="boto suau" onClick={() => obstacle('aigua')}>{tr`Afegeix aigua`}</button></div>
            {pos.obstacles.length > 0 && <button className="boto suau" onClick={() => void desa({ obstacles: pos.obstacles.slice(0, -1) })}>{tr`Treu l'últim obstacle`}</button>}
          </div>
          <p className="nota" style={{ marginTop: 10 }}>{tr`Les actualitzacions de l'app no esborren mai les teves correccions.`}</p>
        </div>
      ) : (
        <>
        <div className="parell" aria-live="polite" style={{ marginTop: 12 }}>
          <div className="dada"><span>{aprop ? tr`D'on ets al punt` : tr`Del tee al punt`}</span><b className={toc && des ? '' : 'buit'}>{toc && des ? dist(distancia(des, toc), perfil.unitat) : '–'}</b></div>
          <div className="dada"><span>{tr`Del punt al green`}</span><b className={toc && pos.centre ? '' : 'buit'}>{toc && pos.centre ? dist(distancia(toc, pos.centre), perfil.unitat) : '–'}</b></div>
        </div>
        <p className="nota" style={{ marginTop: 12 }}>{!toc && tr`Toca el mapa per mesurar fins a qualsevol punt.`} {pos.tee && pos.centre && tr`De tee a centre de green, en línia recta: ${dist(distancia(pos.tee, pos.centre), perfil.unitat)}.`} {tr`Punt vermell: centre del green. Verds: entrada i fons. Negre: tee. Petits: búnquers i aigua.`}</p>
        </>
      )}
    </Full>
  );
}
function Segment4<K extends string>({ valor, onCanvi, noms, pos }: { valor: K; onCanvi: (k: K) => void; noms: Record<K, string>; pos: Posicions }) {
  return <div className="opcions" role="group" aria-label={tr`Què vols marcar`}>{(Object.keys(noms) as K[]).map((k) => <button key={k} aria-pressed={k === valor} onClick={() => onCanvi(k)}>{noms[k]}{pos[k as unknown as 'tee'] ? ' ✓' : ''}</button>)}</div>;
}

function TriaPal({ metres, precisio, perfil, tria, tanca }: { metres: number; precisio: number; perfil: Perfil; tria: (id: string | null) => void; tanca: () => void }) {
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray()) ?? [];
  return (
    <Full titol={tr`Cop de ${dist(metres, perfil.unitat)}`} tanca={tanca}>
      {precisio > PRECISIO_MAX && <Avis>{tr`La mesura té una precisió de ±${nombre(Math.round(precisio))} m. Potser no val la pena desar-la.`}</Avis>}
      <Grup titol={tr`Amb quin pal?`}>{pals.filter((p) => p.actiu && p.tipus !== 'putter').map((p) => <Fila key={p.id} titol={nomPal(p)} detall={[p.marca, p.model].filter(Boolean).join(' ') || undefined} onClick={() => tria(p.id)} />)}</Grup>
      <button className="boto suau" onClick={tanca}>{tr`No desis aquest cop`}</button>
    </Full>
  );
}
function CopsMesurats({ r, perfil, esborra }: { r: Ronda; perfil: Perfil; esborra: (id: string) => void }) {
  const pals = useLiveQuery(() => bd.pals.toArray()) ?? [];
  return <Grup titol={tr`Cops mesurats`}>{r.cops.map((c) => <Fila key={c.id} titol={dist(c.metres, perfil.unitat)} detall={`${tr`Forat ${c.numeroForat}`} · ${nomPalDe(pals, c.palId)} · ±${nombre(Math.round(c.precisio))} m`} valor={<button className="rodo" onClick={() => esborra(c.id)} aria-label={tr`Esborra el cop`}><Icona nom="paperera" mida={18} /></button>} />)}</Grup>;
}
