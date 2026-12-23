import type { Vector3 } from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Cop, Pal, Perfil, Posicions, Punt, Ronda } from '../tipus';
import { bd, nomPal } from '../lib/bd';
import { dadesPal } from '../lib/cops';
import { dist } from '../lib/format';
import { distancia, pla as enPla } from '../lib/geo';
import { carregaArbres, type Contorn, type Relleu } from '../lib/relleu';
import { justet } from '../lib/retrats';
import { tr } from '../lib/i18n';
import { creaRitme } from '../lib/ritme';
import { creaForat, type EscenaForat, type Pla } from '../paisatge/forat';
import { creaTraces, tramPrevist, tramsMarcats } from '../paisatge/traces';
import { liniaJoc, Llegenda } from './Relleu';
import { Icona } from './Icona';
import { Estat, Fila, FilaTria, Grup } from './components';

const SENSE: Cop[] = [], CAPP: Pal[] = [], CAPR: Ronda[] = [];
const SEGONS = (m: number) => Math.min(18, 8 + m / 50);
const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Forat en 3D: quatre punts de vista, es gira i s'amplia amb el dit, i es pot sobrevolar. */
export default function Forat3D({ campId, relleu, contorns, pos, par, perfil, titol, alt = 'min(64dvh, 540px)', vola = false, cops = SENSE, des }: { campId: string; relleu: Relleu; contorns: Contorn[]; pos: Posicions; par: number; perfil: Perfil; titol: string; alt?: string; vola?: boolean; /** Cops marcats en aquest forat */ cops?: Cop[]; /** D'on surt el vol previst: on ets, si ets al forat, o el tee */ des?: Punt }) {
  const caixa = useRef<HTMLDivElement>(null), esc = useRef<EscenaForat | null>(null), ctl = useRef<OrbitControls | null>(null), ritme = useRef<ReturnType<typeof creaRitme> | null>(null), fets = useRef({ x2: false, pend: false }), mou = useRef(0), mida = useRef<(() => void) | null>(null);
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant'), [pla, setPla] = useState<Pla | null>('aeria');
  const [volant, setVolant] = useState(false), [x2, setX2] = useState(false), [pend, setPend] = useState(false), [on, setOn] = useState(0);
  const linia = liniaJoc(pos, contorns, par);
  useEffect(() => {
    let mort = false; const c = caixa.current, cv = c?.querySelector('canvas');
    if (!c || !cv || linia.length < 2) { setEstat('error'); return; }
    let obs: ResizeObserver | undefined;
    void carregaArbres(campId).then((arbres) => {
      if (mort) return;
      try {
        const e = creaForat(cv, { relleu, contorns, arbres, pos, linia }, () => ritme.current?.demana(), { lleuger: justet() });
        const rt = creaRitme(() => { mida.current?.(); e.dibuixa(); }, (dens) => e.mida(c.clientWidth, c.clientHeight, dens), Math.min(justet() ? 1.25 : 2, devicePixelRatio)); ritme.current = rt; esc.current = e; const k = new OrbitControls(e.cam, cv); ctl.current = k; k.maxPolarAngle = 1.5; k.minDistance = 8; k.maxDistance = 1100; k.enablePan = true; k.zoomToCursor = true;
        obs = new ResizeObserver(() => { rt.refes(); rt.demana(); }); obs.observe(c);
        rt.refes(); k.target.copy(e.posaCam(e.vista('aeria'))); k.update();
        k.addEventListener('start', () => { cancelAnimationFrame(mou.current); setPla(null); });
        // La càmera no travessa mai el terreny
        k.addEventListener('change', () => { e.cam.position.y = Math.max(e.cam.position.y, e.altCam(e.cam.position) + 1.6); rt.demana(); });
        // Primer es preparen els programes gràfics, sense aturar la pantalla; el vol espera que hi hagi terreny per ensenyar
        void e.r.compileAsync(e.s, e.cam).catch(() => {}).then(() => { if (mort) return; e.dibuixa(); setEstat('llest'); });
        void Promise.race([e.llest, new Promise((ok) => setTimeout(ok, 2500))]).then(() => { if (!mort && vola) setVolant(true); }); void e.llest.then(() => rt.demana());
      } catch { setEstat('error'); }
    });
    return () => { mort = true; cancelAnimationFrame(mou.current); ritme.current?.atura(); obs?.disconnect(); ctl.current?.dispose(); esc.current?.llenca(); esc.current = null; };
    // L'escena es crea un cop per forat
    // eslint-disable-next-line
  }, []);
  useEffect(() => { const e = esc.current; const f = fets.current; if (!e || estat !== 'llest' || (f.x2 === x2 && f.pend === pend)) return; if (f.x2 !== x2) e.exagera(x2 ? 2.5 : 1); if (f.pend !== pend) e.ambPendents(pend); fets.current = { x2, pend }; ritme.current?.demana(); }, [x2, pend, estat]);
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray()) ?? CAPP, rondes = useLiveQuery(() => bd.rondes.toArray()) ?? CAPR, [palId, setPalId] = useState(''), [torna, setTorna] = useState(0), [prev, setPrev] = useState<{ alt: number; durada: number; queden: number } | null>(null);
  const meus = useMemo(() => pals.filter((p) => p.actiu && p.tipus !== 'putter').map((p) => ({ p, m: dadesPal(rondes, p).tipica ?? p.distanciaDeclarada })).filter((x): x is { p: Pal; m: number } => x.m !== null && x.m > 0), [pals, rondes]), triat = meus.find((x) => x.p.id === palId), sortida = des ?? pos.tee, sCops = JSON.stringify(cops.map((c) => [c.id, c.inici, c.final, c.palId]));
  // Els vols es calculen un sol cop per canvi; després només es pinta fins on toca
  useEffect(() => {
    const e = esc.current, c = caixa.current; if (!e || !c || estat !== 'llest' || !pals.length) return; const trams = tramsMarcats(e, cops.map((q) => ({ inici: q.inici, final: q.final, pal: pals.find((p) => p.id === q.palId)?.tipus ?? null })));
    if (triat && sortida) {
      // Apunta al punt de la línia de joc on arriba aquell pal
      let q = triat.m, cap = linia.at(-1)!; const l = [sortida, ...linia.slice(1).filter((p) => distancia(p, linia.at(-1)!) < distancia(sortida, linia.at(-1)!))]; for (let i = 1; i < l.length; i++) { const d = distancia(l[i - 1]!, l[i]!); if (q <= d) { const u = q / d; cap = { lat: l[i - 1]!.lat + (l[i]!.lat - l[i - 1]!.lat) * u, lng: l[i - 1]!.lng + (l[i]!.lng - l[i - 1]!.lng) * u }; break; } q -= d; }
      const t = tramPrevist(e, sortida, cap, triat.m, triat.p.tipus), v = t.v, g = enPla(linia[0]!, linia.at(-1)!), i = (v.n - 1) * 4; trams.push(t); setPrev({ alt: v.alt, durada: v.p[(v.cau || v.n - 1) * 4 + 3]!, queden: Math.hypot(v.p[i]! - g.e, v.p[i + 2]! + g.n) });
    } else setPrev(null);
    c.dataset.marcats = String(trams.filter((t) => !t.previst).length); c.dataset.previst = String(trams.filter((t) => t.previst).length); if (!trams.length) { ritme.current?.demana(); return; }
    const tr3 = creaTraces(e, trams), D = Math.min(9000, tr3.durada * 420); let id = 0, t0 = 0; mida.current = () => tr3.mida();
    const pas = (t: number) => { t0 ||= t; const u = quiet() ? 1 : Math.min(1, (t - t0) / D); tr3.posa(u); ritme.current?.pinta(t); if (u < 1) id = requestAnimationFrame(pas); else c.dataset.traces = 'fet'; }; delete c.dataset.traces; id = requestAnimationFrame(pas);
    return () => { cancelAnimationFrame(id); mida.current = null; tr3.llenca(); ritme.current?.demana(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estat, sCops, palId, triat?.m, sortida?.lat, sortida?.lng, x2, torna, pals.length]);
  /** De la vista d'ara a una altra sense salts: la càmera hi va volant */
  const vesA = (que: Pla) => {
    const e = esc.current, k = ctl.current; if (!e || !k) return; setVolant(false); setPla(que); cancelAnimationFrame(mou.current);
    const f = e.vista(que); if (quiet()) { k.target.copy(e.posaCam(f)); k.update(); return; }
    const a = e.cam.position.clone(), b = k.target.clone(), t0 = performance.now(), D = 1100, puja = Math.min(60, a.distanceTo(f.ull) * 0.12), m = b.clone() as Vector3;
    const pas = (t: number) => { const u = Math.min(1, (t - t0) / D), s = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2; e.cam.position.lerpVectors(a, f.ull, s); e.cam.position.y = Math.max(e.cam.position.y + Math.sin(s * Math.PI) * puja, e.altCam(e.cam.position) + 1.6); e.cam.lookAt(m.lerpVectors(b, f.mira, s)); e.temps.value = t / 1000; ritme.current?.pinta(t); if (u < 1) mou.current = requestAnimationFrame(pas); else { k.target.copy(f.mira); k.update(); caixa.current?.setAttribute('data-vista', que); } };
    mou.current = requestAnimationFrame(pas);
  };
  useEffect(() => {
    const e = esc.current, k = ctl.current; if (!volant || !e || !k) return;
    setPla(null); k.enabled = false; caixa.current?.scrollIntoView({ block: 'center', behavior: quiet() ? 'auto' : 'smooth' }); let id = 0; const t0 = performance.now(), D = SEGONS(e.llarg) * 1000;
    const pas = (t: number) => { const u = Math.min(1, (t - t0) / D); setOn(Math.round(e.vola(u) / 5) * 5); e.temps.value = t / 1000; ritme.current?.pinta(t); if (u < 1) id = requestAnimationFrame(pas); else { setVolant(false); caixa.current?.setAttribute('data-vol', 'fet'); } };
    id = requestAnimationFrame(pas);
    return () => { cancelAnimationFrame(id); k.enabled = true; k.target.copy(e.cam.position).add(e.cam.getWorldDirection(k.target.clone()).multiplyScalar(40)); k.update(); };
  }, [volant]);
  const d = pos.tee && pos.centre ? distancia(pos.tee, pos.centre) : 0;
  const prop = volant ? pos.obstacles.map((o) => ({ o, m: distancia(pos.tee!, o) })).filter((x) => x.m > on && x.m < on + 60).sort((a, b) => a.m - b.m)[0] : undefined;
  if (estat === 'error') return <Estat icona="cub" titol={tr`Vista 3D no disponible`} text={tr`Aquest telèfon no la pot dibuixar ara mateix. El perfil i les distàncies continuen funcionant.`} />;
  const VISTES: [Pla, string][] = [['zenital', tr`Zenital`], ['aeria', tr`Aèria`], ['tee', tr`Tee`], ['green', tr`Green`]];
  return (
    <>
      <div className={`tres-d ${estat === 'llest' ? 'llest' : ''}`} style={{ height: alt }} ref={caixa}>
        <canvas aria-label={tr`Vista 3D del forat. Gira amb un dit i amplia amb dos`} role="img" />
        <div className="retol">{titol}<small>{volant ? <>{tr`Al green en queden ${dist(Math.max(0, d - on), perfil.unitat)}`}{prop && ` · ${prop.o.tipus === 'aigua' ? tr`Aigua a ${dist(prop.m, perfil.unitat)} del tee` : tr`Búnquer a ${dist(prop.m, perfil.unitat)} del tee`}`}</> : dist(d, perfil.unitat)}</small></div>
        <button className="rodo ample vola" disabled={estat !== 'llest'} onClick={() => setVolant(!volant)}><Icona nom={volant ? 'x' : 'reprodueix'} mida={18} />{volant ? tr`Atura` : tr`Sobrevola'l`}</button>
        <div className="peu3d"><div className="vistes3d" role="group" aria-label={tr`Punt de vista`}>{VISTES.map(([v, t]) => <button key={v} disabled={estat !== 'llest'} aria-pressed={pla === v} onClick={() => vesA(v)}>{t}</button>)}</div><span className="credit"><a href="https://www.icgc.cat" target="_blank" rel="noreferrer">ICGC</a>, CC BY 4.0 · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></span></div>
      </div>
      <div className="botons" style={{ margin: '10px 0' }}>
        <button className="boto petit suau" aria-pressed={x2} onClick={() => setX2(!x2)}>{x2 ? tr`Relleu real` : tr`Exagera el relleu`}</button>
        <button className="boto petit suau" aria-pressed={pend} onClick={() => setPend(!pend)}>{pend ? tr`Amaga els pendents` : tr`Pendents en color`}</button>
      </div>
      {pend && <Llegenda />}
      {(meus.length > 0 || cops.length > 0) && <Grup peu={[triat && prev && tr`Amb el teu ${nomPal(triat.p)}, ${dist(triat.m, perfil.unitat)} en pla i sense vent: puja uns ${dist(prev.alt, perfil.unitat)} i en deixa ${dist(prev.queden, perfil.unitat)} al green. És una previsió calculada.`, cops.length > 0 && tr`Línia plena: cops marcats. Se'n sap l'inici i el final; l'altura és calculada.`].filter(Boolean).join(' ') || undefined}>
        {meus.length > 0 && <FilaTria titol={des ? tr`Vol previst des d'on ets` : tr`Vol previst des del tee`} valor={palId} onCanvi={setPalId} opcions={[{ v: '', t: tr`Cap` }, ...meus.map(({ p, m }) => ({ v: p.id, t: `${nomPal(p)}, ${dist(m, perfil.unitat)}` }))]} />}
        {(cops.length > 0 || triat) && <Fila icona="torna" titol={tr`Torna a veure el vol`} onClick={() => setTorna(torna + 1)} />}
      </Grup>}
      <p className="nota" style={{ margin: '4px 4px 16px' }}>{tr`Terreny i arbres mesurats des de l'avió entre 2021 i 2023. L'espècie dels arbres i la textura de la gespa són una recreació.`}</p>
    </>
  );
}
