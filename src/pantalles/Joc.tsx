import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import type { Cop, Jugador, Pal, Perfil, Posicions, Punt, ResultatForat, Ronda } from '../tipus';
import { bd, canviaPerfil, desaRonda, nomPal } from '../lib/bd';
import { obstaclesDavant, PRECISIO_BONA } from '../lib/cops';
import { aplicaCorreccions, BUIDES } from '../lib/camps';
import { recomanaPal } from '../lib/estadistiques';
import { distancia, rumb, textVent, ventRelatiu } from '../lib/geo';
import { aMetres, dist, converteix, handicapEnter, llegeixNombre, nombre, nouId, plural, respectePar } from '../lib/format';
import { posicioNova, textErrorUbicacio, useGps, usePantallaEncesa, type EstatUbicacio } from '../lib/ganxos';
import { copsRebuts, puntsStableford } from '../lib/handicap';
import { desaMesura, llegeixMesura, mesuraSenseCops, type Mesura } from '../lib/mesura';
import { obtePrevisio, type HoraMeteo } from '../lib/meteo';
import { vibraSiPot } from '../lib/resposta';
import { ambResultat, foratsDeRonda, gir, indexForat, jugat, NOM_RESULTAT, totals, troba, type ForatJugat } from '../lib/ronda';
import { afegeixPas, desfaPas, posaAlDia } from '../lib/activitat';
import { obreRonda } from '../lib/rondaViva';
import { obreLaser } from '../lib/sensors';
import { preparaCamp } from '../lib/relleu';
import { informaPosicio, useViu } from '../lib/viu';
import { Discrepancies, TiraViva } from '../ui/Directe';
import { enrere, ves } from '../lib/encaminador';
import { historialForat, textPartida } from '../lib/partida';
import { foratReal, HistorialForat } from '../ui/LlibreForats';
import { idNota } from '../ui/Nota';
import { Traca, TriaPal } from '../ui/Cops';
import { JugaCom, useRelleu } from '../ui/Relleu';
import { VistesForat } from '../ui/VistesForat';
import { AccionsPartida, Final, useAvisosPartida } from '../ui/Partida';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, FilaText, Full, Grup, Pantalla, Score, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { Targeta } from './Ronda';
import { tr } from '../lib/i18n';

const Telemetre = lazy(() => import('../ui/Laser')), MapaForat = lazy(() => import('../ui/MapaForat'));
export const PRECISIO_MAX = PRECISIO_BONA;
const CAP_PAL: Pal[] = [];
/** Més enllà d'això, el telèfon no és en aquest forat */
const LLUNY = 1500;
/** Distància a la bandera escrita des d'un làser. Val mentre no et moguis */
type Laser = { forat: number; metres: number; des: Punt | null };
/** Un pas enrere: la ronda i el punt de sortida, que sempre van junts */
type Pas = { r: Ronda; despres: Ronda; mesura: Mesura | null };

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
  const historia = useRef<Pas[]>([]);
  const [nHist, setNHist] = useState(0);
  const [errDesa, setErrDesa] = useState(false);
  const [full, setFull] = useState<null | 'forats' | 'opcions' | 'mapa' | 'pal' | 'final' | 'historial' | 'cops' | 'laser' | 'escriuLaser'>(null);
  const [gpsActiu, setGpsActiu] = useState(() => localStorage.getItem('gps') === '1');
  const [mesura, setMesura_] = useState<Mesura | null>(() => llegeixMesura(inicial.id));
  const mesuraAra = useRef(mesura);
  const foratAra = useRef(0);
  const [marcant, setMarcant] = useState<'sortida' | 'bola' | null>(null);
  const [laser, setLaser] = useState<Laser | null>(null);
  const objectiu = useRef<{ forat: number; punt: Punt | null }>({ forat: 0, punt: null });
  const [copPendent, setCopPendent] = useState<{ inici: Mesura; final: Punt; precisio: number } | null>(null);
  const [altresPer, setAltresPer] = useState<string | null>(null);
  const { pregunta, torrada } = useAvisos();
  const gps = useGps(gpsActiu);
  const llum = usePantallaEncesa(perfil.pantallaEncesa);
  const setMesura = (m: Mesura | null) => { mesuraAra.current = m; desaMesura(m); setMesura_(m); };
  // Recorregut caminat: es guarda en aquest telèfon i, si s'ha activat, la posició va a la partida
  const p0 = gps.punt; useEffect(() => { informaPosicio(p0); if (!p0 || inicial.estat === 'acabada') return; void bd.transaction('rw', bd.rastres, async () => { const n = afegeixPas((await bd.rastres.get(inicial.id)) ?? { rondaId: inicial.id, punts: [], metres: 0 }, p0); if (n) await bd.rastres.put(n); }).catch(() => {}); }, [p0?.quan]);
  useEffect(() => () => informaPosicio(null), []);
  useEffect(() => preparaCamp(inicial.campId), []);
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

  const recorda = useCallback((despres = actual.current) => { historia.current = [...historia.current.slice(-39), { r: actual.current, despres, mesura: mesuraAra.current }]; setNHist(historia.current.length); }, []);
  // Cada canvi s'escriu a l'instant. L'estat en memòria mana, perquè la targeta respongui sempre.
  const desa = useCallback((nova: Ronda, amaga = false) => {
    if (!amaga) recorda(nova);
    actual.current = nova;
    setR(nova);
    return desaRonda(nova).then(() => setErrDesa(false), () => setErrDesa(true));
  }, []);
  // El que arriba dels altres passa per la mateixa memòria: un toc alhora no el pot trepitjar
  useEffect(() => obreRonda(inicial.id, async (f) => { const n = f(actual.current); if (n !== actual.current) await desa(n, true); }), [inicial.id]);
  // Entre llegir la ronda i obrir-la pot haver arribat el resultat d'algú
  useEffect(() => { if (inicial.directe) void bd.rondes.get(inicial.id).then((x) => { if (x && JSON.stringify(x) !== JSON.stringify(inicial)) void desa(posaAlDia(actual.current, inicial, x), true); }); }, [inicial.id]);
  const viu = useViu(inicial.id);
  const desfes = () => {
    const h = historia.current.pop();
    if (!h) return;
    setNHist(historia.current.length);
    // Només es desfà aquell pas: ni les notes, ni el que han apuntat els altres mentrestant
    void desa(desfaPas(actual.current, h.r, h.despres), true);
    setMesura(h.mesura);
    setCopPendent(null);
    torrada(tr`S'ha desfet l'últim canvi`);
  };

  const fs = foratsDeRonda(r);
  const i = Math.max(0, fs.findIndex((f) => f.numero === r.foratActual));
  const f = fs[i]!;
  foratAra.current = f.numero;
  const jo = r.jugadors.find((j) => j.jo)!;
  const res = troba(r, jo.id, f.numero);
  const t = totals(r, jo);
  const rebuts = copsRebuts(jo.handicapJoc, f.index, fs.length);
  const pos: Posicions = f.forat.posicions ?? BUIDES;
  const vesForat = (k: number) => { const g = fs[k]; if (g) { desa({ ...actual.current, foratActual: g.numero }, true); scrollTo(0, 0); } };
  const avanca = perfil.avancaSol ?? perfil.detall === 'rapid', relleu = useRef(0);
  useEffect(() => () => clearTimeout(relleu.current), []);
  const apunta = (jid: string, c: Partial<ResultatForat>) => {
    const abans = troba(actual.current, jid, f.numero), nova = ambResultat(actual.current, jid, f.numero, c); desa(nova); vibraSiPot(); clearTimeout(relleu.current);
    // Només quan el toc acaba el forat: corregir-lo després no fa saltar res
    if (avanca && inicial.estat !== 'acabada' && i < fs.length - 1 && !jugat(abans) && nova.jugadors.every((j) => jugat(troba(nova, j.id, f.numero)))) relleu.current = window.setTimeout(() => vesForat(i + 1), 1100);
  };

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
  /** Botó de la barra: demana la ubicació i, si el telèfon la té barrada, diu on es permet */
  const activaUbicacio = async () => {
    if (!gpsActiu) { await activaGps(); return; }
    const x = await posicioNova(999, 6000).catch((e: Error) => e.message);
    if (typeof x === 'string') { await pregunta({ titol: tr`Activa la ubicació`, text: textErrorUbicacio(x), accepta: tr`Entesos` }); return; }
    setGpsActiu(false); setTimeout(() => setGpsActiu(true), 0);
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
  /** Posició d'ara per marcar un punt. Si falla o és poc precisa, ho diu i no desa res sense permís. */
  const marcaPunt = async (que: 'sortida' | 'bola') => {
    if (marcant) return null;
    const forat = foratAra.current;
    for (;;) {
      setMarcant(que);
      const x = await posicioNova().catch((e: Error) => e.message).finally(() => setMarcant(null));
      if (typeof x === 'string') { if (await pregunta({ titol: tr`No s'ha pogut marcar`, text: textErrorUbicacio(x), accepta: tr`Torna-ho a provar`, cancella: tr`Ara no` })) continue; return null; }
      if (x.precisio > PRECISIO_BONA && !(await pregunta({ titol: tr`Posició poc precisa`, text: tr`El GPS pot anar errat fins a ±${nombre(Math.round(x.precisio))} m. Si esperes uns segons a cel obert, millorarà. Un cop mesurat així no comptarà per a la distància del pal.`, accepta: tr`Fes-la servir igualment`, cancella: tr`No la desis` }))) return null;
      // Mentre s'esperava el GPS s'ha canviat de forat
      return forat === foratAra.current ? x : null;
    }
  };
  const pica = async () => {
    const p = await marcaPunt('sortida');
    if (!p) return;
    const o = objectiu.current, forat = foratAra.current;
    recorda();
    setMesura({ rondaId: r.id, forat, punt: { lat: p.lat, lng: p.lng }, precisio: p.precisio, objectiu: o.forat === forat ? o.punt : null });
    vibraSiPot();
    torrada(tr`Punt de sortida marcat, ±${nombre(Math.round(p.precisio))} m. Camina fins a la bola`);
  };
  const bola = async () => {
    const p = await marcaPunt('bola'), o = mesuraAra.current;
    if (!p || !o || o.forat !== foratAra.current) return;
    if (distancia(o.punt, p) < 3) { torrada(tr`Encara ets al punt de sortida. Prem-ho quan arribis a la bola`); return; }
    setCopPendent({ inici: o, final: { lat: p.lat, lng: p.lng }, precisio: p.precisio }); setFull('pal');
  };
  const acabaCop = (palId: string | null, metresLaser: number | null) => {
    if (!copPendent) return;
    const { inici: o, final, precisio } = copPendent;
    const c: Cop = { id: nouId(), numeroForat: o.forat, palId, inici: o.punt, final, metres: distancia(o.punt, final), precisio: Math.max(o.precisio, precisio), quan: new Date().toISOString(), origen: 'gps', ...(metresLaser === null ? {} : { metresLaser }), ...(o.objectiu ? { objectiu: o.objectiu } : {}) };
    desa({ ...actual.current, cops: [...actual.current.cops, c] });
    // La bola és l'origen del cop següent
    setMesura({ rondaId: r.id, forat: o.forat, punt: final, precisio });
    objectiu.current = { forat: 0, punt: null };
    setCopPendent(null); setFull(null);
    torrada(tr`Cop desat: ${dist(metresLaser ?? c.metres, perfil.unitat)}. El següent surt d'aquí`);
  };
  const aqui = mesura?.forat === f.numero ? mesura : null;
  const corregint = inicial.estat === 'acabada';
  const surt = () => (corregint ? enrere(`/ronda/${r.id}`) : ves('/'));

  const nomBoto = (c: number) => NOM_RESULTAT(c - f.par, c);
  const chips = [f.par - 2, f.par - 1, f.par, f.par + 1, f.par + 2].filter((c) => c >= 1);
  return (
    <main className="joc" onPointerDown={() => clearTimeout(relleu.current)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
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
      {viu && viu.discrepancies.length > 0 && <Discrepancies r={r} l={viu.discrepancies} />}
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

      <Gps r={r} pos={pos} gps={gps} actiu={gpsActiu} activa={activaGps} perfil={perfil} mesura={aqui} laser={laser?.forat === f.numero ? laser : null}
        obreMapa={() => setFull('mapa')} obreLaser={() => void obreLaser(() => setFull('laser'))} obreCops={() => setFull('cops')} cops={r.cops.filter((c) => c.numeroForat === f.numero).length}
        marcant={marcant} pica={() => void pica()} bola={() => void bola()}
        cancella={() => { recorda(); setMesura(null); torrada(tr`Punt de sortida esborrat`); }} activaUbicacio={() => void activaUbicacio()}>
      <section aria-label={tr`Els teus cops al forat ${f.numero}`}>
        <div className="resultats">
          {chips.map((c) => <button key={c} className={c === f.par ? 'par' : ''} aria-pressed={res?.cops === c && !res.aixecada} onClick={() => apunta(jo.id, { cops: c, aixecada: false })}><b>{c}</b> {c === 1 ? tr`En un` : c - f.par === 2 ? tr`Doble` : nomBoto(c)}</button>)}
        </div>
        <div className="sota-resultats" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button aria-pressed={!!res && res.cops !== null && !res.aixecada && !chips.includes(res.cops)} onClick={() => setAltresPer(jo.id)}>{res && res.cops !== null && !res.aixecada && !chips.includes(res.cops) ? tr`${res.cops} cops` : tr`Altres cops`}</button>
          <button aria-pressed={!!res?.aixecada} onClick={() => apunta(jo.id, res?.aixecada ? { aixecada: false } : { aixecada: true, cops: null, putts: null })}>{tr`Bola aixecada`}</button>
        </div>
      </section>
      </Gps>

      {inicial.estat !== 'acabada' && <TiraViva r={r} />}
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
          <Grup titol={tr`Què s'apunta a cada forat`}><div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Què s'apunta a cada forat`} opcions={[{ v: 'rapid', t: tr`Ràpid` }, { v: 'normal', t: tr`Normal` }, { v: 'detallat', t: tr`Detallat` }]} valor={perfil.detall} onCanvi={(detall) => void canviaPerfil({ detall })} /></span></div><FilaInterruptor titol={tr`Passa sol al forat següent`} detall={tr`Quan tothom té resultat. Toca la pantalla per quedar-t'hi`} valor={avanca} onCanvi={(avancaSol) => void canviaPerfil({ avancaSol })} /></Grup>
          <Grup peu={llum === 'no_disponible' ? tr`Aquest navegador no permet mantenir la pantalla encesa.` : llum === 'actiu' ? tr`La pantalla es manté encesa mentre jugues.` : tr`El telèfon es bloquejarà com sempre.`}>
            <FilaInterruptor icona="sol" titol={tr`Pantalla encesa`} valor={perfil.pantallaEncesa} onCanvi={(v) => void canviaPerfil({ pantallaEncesa: v })} />
            <FilaInterruptor icona="mira" titol={tr`GPS`} detall={tr`Només funciona amb l'app oberta`} valor={gpsActiu} onCanvi={() => void activaGps()} />
          </Grup>
          <Grup peu={tr`Amaga la recomanació de pal, els consells i el vent. Consulta les regles locals de la prova.`}>
            <FilaInterruptor icona="trofeu" titol={tr`Mode competició`} valor={r.competicio} onCanvi={(v) => desa({ ...actual.current, competicio: v }, true)} />
          </Grup>
          <Grup titol={tr`Notes de la ronda`} farcit><textarea className="notes-area" aria-label={tr`Notes de la ronda`} value={r.notes} onChange={(e) => desa({ ...actual.current, notes: e.target.value }, true)} placeholder={tr`Estat del camp, sensacions…`} /></Grup>
          {r.cops.length > 0 && <Grup><Fila icona="diana" titol={tr`Cops mesurats`} detall={tr`Mira la traça, canvia el pal o esborra'n`} valor={<span className="xifra">{r.cops.length}</span>} onClick={() => setFull('cops')} cap /></Grup>}
        </Full>
      )}
      {full === 'historial' && <Full titol={tr`Forat ${f.numero}`} tanca={() => setFull(null)}><HistorialForat campId={r.campId} r={r.copia.recorregut} numero={f.numero} rondes={acabades ?? []} tret={r.id} /></Full>}
      {full === 'mapa' && <FullMapa cops={r.cops.filter((c) => c.numeroForat === f.numero)} campId={r.campId} clau={`${r.recorregutId}:${foratReal(r.copia.recorregut, f.numero)}`} f={f} pos={pos} gps={gps} centreCamp={r.copia} perfil={perfil} competicio={r.competicio} desa={desaPosicions} tanca={() => setFull(null)}
        objectiu={(punt) => { objectiu.current = { forat: f.numero, punt }; if (aqui) setMesura({ ...aqui, objectiu: punt }); }} />}
      {full === 'cops' && <Traca r={r} perfil={perfil} inicial={f.numero} canvia={(cops) => { const abans = actual.current.cops; desa({ ...actual.current, cops }); setMesura(mesuraSenseCops(mesuraAra.current, abans, cops)); }} tanca={() => setFull(null)} />}
      {full === 'escriuLaser' && <FullLaser perfil={perfil} ara={laser?.forat === f.numero ? laser.metres : null} posa={(metres) => { setLaser(metres === null ? null : { forat: f.numero, metres, des: gps.punt }); setFull(null); }} tanca={() => setFull(null)} />}
      {full === 'laser' && <Suspense fallback={null}><Telemetre perfil={perfil} forat={{ campId: r.campId, pos }} competicio={r.competicio} manual={() => setFull('escriuLaser')} posa={(metres) => { setLaser({ forat: f.numero, metres, des: gps.punt }); setFull(null); torrada(tr`Bandera a ${dist(metres, perfil.unitat)}`); }} tanca={() => setFull(null)} /></Suspense>}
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

function Gps({ r, pos, gps, actiu, activa, perfil, mesura, marcant, laser, cops, obreMapa, obreLaser, obreCops, pica, bola, cancella, activaUbicacio, children }: { children: ReactNode; activaUbicacio: () => void; r: Ronda; pos: Posicions; gps: EstatUbicacio; actiu: boolean; activa: () => void; perfil: Perfil; mesura: Mesura | null; marcant: 'sortida' | 'bola' | null; laser: Laser | null; cops: number; obreMapa: () => void; obreLaser: () => void; obreCops: () => void; pica: () => void; bola: () => void; cancella: () => void }) {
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
  // El làser val fins que et mous
  const la = laser && !(laser.des && p && distancia(laser.des, p) > Math.max(12, p.precisio * 1.5)) ? laser.metres : null;
  const u = (x: number | null) => (x === null ? '–' : nombre(Math.round(converteix(x, perfil.unitat))));
  const obs = des ? obstaclesDavant(des, pos) : [];
  const dcm = la !== null ? Math.round(la) : dc === null ? null : Math.round(dc);
  const rec = useMemo(() => (!r.competicio && dcm !== null && dcm > 15 && acabades ? recomanaPal(dcm, pals, [...acabades.filter((x) => x.id !== r.id), r]) : null), [r.competicio, dcm, pals, acabades, r.cops]);
  const vent = useVent(r, !r.competicio);
  const { relleu } = useRelleu(r.competicio ? null : r.campId);
  const rel = vent && des && pos.centre ? ventRelatiu(vent.direccio, rumb(des, pos.centre)) : null;
  const barra = <BarraUbicacio actiu={actiu} gps={gps} antic={antic} activa={activaUbicacio} />;
  if (!pos.centre && !actiu) return (
    <>
      {barra}{children}
      <section className="gps">
        <p style={{ fontWeight: 600 }}>{tr`Sense posició del green`}</p>
        <p className="nota">{tr`Marca'l al mapa o activa el GPS i marca'l quan hi arribis. Es desa per a la propera vegada.`}</p>
        <div className="gps-botons tres"><button className="boto petit suau" onClick={activa} aria-label={tr`Activa GPS`}><Icona nom="mira" mida={20} />{tr`GPS`}</button><button className="boto petit suau" onClick={obreMapa}><Icona nom="mapa" mida={20} />{tr`Mapa`}</button><button className="boto petit suau" onClick={obreLaser}><Icona nom="laser" mida={20} />{tr`Làser`}</button></div>
      </section>
    </>
  );
  const fins = mesura && p ? distancia(mesura.punt, p) : 0;
  return (
    <>
    {barra}
    <section className="gps dalt" aria-label={tr`Distàncies al green`}>
      <div className="gps-tres">
        <div><span>{tr`Entrada`}</span><b>{u(des && pos.entrada ? distancia(des, pos.entrada) : null)}</b></div>
        <div className="mig"><span>{la !== null ? tr`Bandera, amb làser` : tr`Centre del green`}</span><b>{u(la ?? dc)}</b></div>
        <div><span>{tr`Fons`}</span><b>{u(des && pos.fons ? distancia(des, pos.fons) : null)}</b></div>
      </div>
      <div className="gps-peu">
        <span>{!actiu ? tr`Des del tee. GPS apagat` : gps.error === 'denegat' ? tr`Sense permís d'ubicació` : !p ? tr`Buscant senyal GPS…` : lluny ? tr`Des del tee. Ets lluny del forat` : p.quiet ? tr`GPS ±${nombre(Math.round(p.precisio))} m, mitjana de ${p.lectures} lectures` : tr`GPS ±${nombre(Math.round(p.precisio))} m. Queda't quiet per afinar`}</span>
        <span>{perfil.unitat === 'm' ? tr`metres` : tr`iardes`}</span>
      </div>
    </section>
    {children}
    <section className="gps" aria-label={tr`Eines del forat`}>
      {!actiu ? <div className="gps-botons tres"><button className="boto petit suau" onClick={activa} aria-label={tr`Activa GPS`}><Icona nom="mira" mida={20} />{tr`GPS`}</button><button className="boto petit suau" onClick={obreMapa}><Icona nom="mapa" mida={20} />{tr`Mapa`}</button><button className="boto petit suau" onClick={obreLaser}><Icona nom="laser" mida={20} />{tr`Làser`}</button></div> : <>
        <div className="marca-cop">
          {mesura ? <><button className="boto" disabled={!!marcant} aria-busy={!!marcant} onClick={bola}><Icona nom="bola" mida={20} />{marcant ? tr`Buscant la posició…` : tr`La bola és aquí: ${p ? dist(fins, perfil.unitat) : '…'}`}</button><button className="rodo" onClick={cancella} aria-label={tr`Esborra el punt de sortida`}><Icona nom="x" /></button></>
            : <button className="boto suau" disabled={!!marcant} aria-busy={!!marcant} onClick={pica}><Icona nom="diana" mida={20} />{marcant ? tr`Buscant la posició…` : tr`Pico aquí`}</button>}
        </div>
        {mesura && fins < 3 && <p className="nota" style={{ marginTop: 6 }}>{tr`Punt de sortida marcat. Quan arribis a la bola, prem el botó.`}</p>}
        <div className="gps-botons tres"><button className="boto petit suau" onClick={obreMapa}><Icona nom="mapa" mida={20} />{tr`Mapa`}</button><button className="boto petit suau" onClick={obreLaser}><Icona nom="laser" mida={20} />{tr`Làser`}</button><button className="boto petit suau" disabled={!cops} onClick={obreCops}><Icona nom="diana" mida={20} />{tr`Cops`}{cops > 0 && ` ${cops}`}</button></div>
      </>}
      {obs.length > 0 && <div className="obstacles" role="group" tabIndex={0} aria-label={tr`Obstacles`}>{obs.map((o, k) => <span className="etiqueta" key={k}><Icona nom={o.tipus === 'aigua' ? 'gota' : 'bola'} mida={14} />{o.tipus === 'aigua' ? tr`Aigua` : tr`Búnquer`} {u(o.metres)}</span>)}</div>}
      {!r.competicio && relleu && des && pos.centre && dcm !== null && <JugaCom relleu={relleu} des={des} cap={pos.centre} metres={dcm} vent={vent && rel ? { kmh: vent.vent, angle: rel.angle } : null} perfil={perfil} />}
      {rel && vent && <p style={{ marginTop: 10, fontSize: '.9rem' }}><Icona nom="vent" mida={18} /> <span style={{ verticalAlign: 4 }}>{textVent(rel, nombre(vent.vent))}</span></p>}
      {rec && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}><Icona nom="bossa" mida={20} />{tr`Pal: ${nomPal(rec.pal)}`}<span className="cap" style={{ marginLeft: 'auto', color: 'var(--text3)' }}><Icona nom="cap" mida={16} /></span></summary>
          <p className="nota">{tr`Tens ${dist(dcm!, perfil.unitat)} fins a l'objectiu. Amb el pal ${nomPal(rec.pal)} fas ${dist(rec.mitjana, perfil.unitat)} de mitjana en ${rec.cops} cops mesurats, amb una dispersió de ±${dist(rec.dispersio, perfil.unitat)}.`} {rec.alternativa ? tr`La segona opció és ${nomPal(rec.alternativa.pal)}, amb ${dist(rec.alternativa.mitjana, perfil.unitat)}.` : ''} {tr`No té en compte ni el vent ni el desnivell: mira també Juga com a.`}</p>
        </details>
      )}
      {r.competicio && <p className="nota" style={{ marginTop: 8 }}>{tr`Mode competició. Consulta les regles locals: poden prohibir els mesuradors de distància.`}</p>}
    </section>
    </>
  );
}
/** Una sola línia: què passa amb la ubicació i com s'arregla. Es pot tancar, i no torna a sortir fins que canvia el motiu. */
function BarraUbicacio({ actiu, gps, antic, activa }: { actiu: boolean; gps: EstatUbicacio; antic: number; activa: () => void }) {
  const [tancada, setTancada] = useState(() => sessionStorage.getItem('barra-ubicacio') ?? ''), p = gps.punt;
  const [motiu, text, boto] = !actiu ? ['off', tr`Ubicació desactivada`, tr`Activa`] as const : gps.error === 'denegat' ? ['denegat', tr`Sense permís d'ubicació`, tr`Activa`] as const : gps.error ? ['error', tr`Sense senyal GPS`, tr`Reintenta`] as const
    : p && p.precisio > PRECISIO_MAX ? ['precisio', tr`GPS poc precís, ±${nombre(Math.round(p.precisio))} m`, null] as const : p && antic > 20 ? ['antic', tr`Última lectura de fa ${antic} s`, null] as const : ['', '', null] as const;
  if (!motiu || motiu === tancada) return null;
  return <div className="barra-ubicacio" role="status"><Icona nom="mira" mida={16} /><span>{text}</span>{boto && <button onClick={activa} aria-label={motiu === 'error' ? tr`Torna a buscar la ubicació` : tr`Activa la ubicació`}>{boto}</button>}<button className="tanca" onClick={() => { try { sessionStorage.setItem('barra-ubicacio', motiu); } catch { /* mode privat */ } setTancada(motiu); }} aria-label={tr`Amaga aquest avís`}><Icona nom="x" mida={14} /></button></div>;
}
function FullLaser({ perfil, ara, posa, tanca }: { perfil: Perfil; ara: number | null; posa: (m: number | null) => void; tanca: () => void }) {
  const [t, setT] = useState(ara === null ? '' : String(Math.round(converteix(ara, perfil.unitat))));
  const v = llegeixNombre(t), mal = v !== null && !(v > 0 && v < 700);
  return (
    <Full titol={tr`Distància amb làser`} tanca={tanca}>
      <Grup peu={tr`Escriu el que marca el teu telèmetre fins a la bandera. Es mostra fins que et mous o canvies de forat.`}><FilaText titol={tr`Fins a la bandera (${perfil.unitat})`} valor={t} onCanvi={setT} mode="decimal" lloc="–" error={mal ? tr`Escriu una distància vàlida.` : null} /></Grup>
      <div className="apila"><button className="boto" disabled={v === null || mal} onClick={() => posa(aMetres(v!, perfil.unitat))}>{tr`Fes-la servir`}</button>{ara !== null && <button className="boto suau" onClick={() => posa(null)}>{tr`Torna al GPS`}</button>}</div>
    </Full>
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

function FullMapa({ cops, campId, clau, f, pos, gps, centreCamp, perfil, competicio, desa, objectiu, tanca }: { cops: Cop[]; campId: string; clau: string; f: ForatJugat; pos: Posicions; gps: EstatUbicacio; centreCamp: Punt; perfil: Perfil; competicio: boolean; desa: (p: Partial<Posicions>) => Promise<void>; objectiu: (p: Punt | null) => void; tanca: () => void }) {
  const [edita, setEdita] = useState(!pos.centre);
  const centre = useRef<Punt | null>(null);
  const NOMS = { tee: tr`Tee`, entrada: tr`Entrada`, centre: tr`Centre`, fons: tr`Fons` };
  type Clau = keyof typeof NOMS;
  const [que, setQue] = useState<Clau>(!pos.centre ? 'centre' : 'tee');
  const g = gps.punt;
  const aprop = g && distancia(g, pos.centre ?? centreCamp) < LLUNY ? g : null;
  const posa = (p: Punt | null) => { if (p) void desa({ [que]: { lat: p.lat, lng: p.lng } }); };
  const obstacle = (tipus: 'bunker' | 'aigua') => { const p = centre.current; if (p) void desa({ obstacles: [...pos.obstacles, { ...p, tipus }] }); };
  return (
    <Full titol={tr`Mapa del forat ${f.numero}`} tanca={tanca} accio={<button className="rodo" aria-pressed={edita} onClick={() => setEdita(!edita)}>{edita ? tr`Fet` : tr`Corregeix`}</button>}>
      {edita ? (
        <div>
          <Suspense fallback={<Carregant text={tr`Carregant l'ortofoto…`} />}><MapaForat posicions={pos} centreCamp={centreCamp} jo={aprop} editable onCentre={(p) => { centre.current = p; }} /></Suspense>
          <div style={{ height: 14 }} />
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
          <VistesForat campId={campId} clau={clau} titol={tr`Forat ${f.numero}, par ${f.par}`} par={f.par} pos={pos} centreCamp={centreCamp} jo={aprop} perfil={perfil} competicio={competicio} onObjectiu={objectiu} cops={cops} />
          <p className="nota">{tr`Punt vermell: centre del green. Verds: entrada i fons. Negre: tee. Petits: búnquers i aigua.`} {tr`El punt 1 és també cap on apuntes: serveix per calcular la dispersió.`}</p>
        </>
      )}
    </Full>
  );
}
function Segment4<K extends string>({ valor, onCanvi, noms, pos }: { valor: K; onCanvi: (k: K) => void; noms: Record<K, string>; pos: Posicions }) {
  return <div className="opcions" role="group" aria-label={tr`Què vols marcar`}>{(Object.keys(noms) as K[]).map((k) => <button key={k} aria-pressed={k === valor} onClick={() => onCanvi(k)}>{noms[k]}{pos[k as unknown as 'tee'] ? ' ✓' : ''}</button>)}</div>;
}
