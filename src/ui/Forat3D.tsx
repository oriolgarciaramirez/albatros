import type { Vector3 } from 'three';
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Cop, Pal, Perfil, Posicions } from '../tipus';
import { bd } from '../lib/bd';
import { dist } from '../lib/format';
import { distancia } from '../lib/geo';
import { carregaArbres, type Contorn, type Relleu } from '../lib/relleu';
import { justet } from '../lib/retrats';
import { tr } from '../lib/i18n';
import { creaNavega, quiet, type Navega } from '../lib/camera3d';
import { creaBucle } from '../lib/ritme';
import { creaForat, type EscenaForat, type Pla } from '../paisatge/forat';
import { creaTraces, tramsMarcats } from '../paisatge/traces';
import { liniaJoc, Llegenda } from './Relleu';
import { Icona } from './Icona';
import { Estat, Fila, Grup } from './components';

const SENSE: Cop[] = [], CAPP: Pal[] = [];
const SEGONS = (m: number) => Math.min(18, 8 + m / 50);
/** Forat en 3D: quatre punts de vista, es gira i s'amplia amb el dit, i es pot sobrevolar. */
export default function Forat3D({ campId, relleu, contorns, pos, par, perfil, titol, alt = 'min(64dvh, 540px)', vola = false, cops = SENSE }: { campId: string; relleu: Relleu; contorns: Contorn[]; pos: Posicions; par: number; perfil: Perfil; titol: string; alt?: string; vola?: boolean; /** Cops marcats en aquest forat */ cops?: Cop[]; }) {
  const caixa = useRef<HTMLDivElement>(null), esc = useRef<EscenaForat | null>(null), ctl = useRef<Navega | null>(null), ritme = useRef<ReturnType<typeof creaBucle> | null>(null), animant = useRef<((t: number) => boolean) | null>(null), fets = useRef({ x2: false, pend: false }), traces = useRef<((t: number) => boolean) | null>(null), mida = useRef<(() => void) | null>(null);
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant'), [pla, setPla] = useState<Pla | null>('aeria');
  const [volant, setVolant] = useState(false), [x2, setX2] = useState(false), [pend, setPend] = useState(false), [on, setOn] = useState(0);
  const linia = liniaJoc(pos, contorns, par);
  useEffect(() => {
    let mort = false; const c = caixa.current, cv = c?.querySelector('canvas');
    if (!c || !cv || linia.length < 2) { setEstat('error'); return; }
    let obs: ResizeObserver | undefined, io: IntersectionObserver | undefined;
    void carregaArbres(campId).then((arbres) => {
      if (mort) return;
      try {
        const e = creaForat(cv, { relleu, contorns, arbres, pos, linia }, () => ritme.current?.desperta(), { lleuger: justet() });
        // Un vol o un canvi de vista porten la càmera; si no, la porta el dit
        const rt = creaBucle({ maxim: Math.min(justet() ? 1.25 : 2, devicePixelRatio), mida: (d) => e.mida(c.clientWidth, c.clientHeight, d), dibuixa: () => { mida.current?.(); e.dibuixa(); }, pas: (dt, t) => { e.temps.value = t / 1000; const an = animant.current; if (an) { if (an(t)) return true; animant.current = null; } const tr3 = traces.current?.(t) ?? false; return (ctl.current?.pas(dt) ?? false) || tr3; } });
        ritme.current = rt; if (__PROVES__) (globalThis as { camProva?: unknown }).camProva = e.cam; esc.current = e; ctl.current = creaNavega(e.cam, cv, { alt: e.altCam, min: 9, max: 1000, dins: e.dins, desperta: () => rt.desperta(), inici: () => { animant.current = null; setPla(null); } });
        obs = new ResizeObserver(() => { rt.refes(); rt.desperta(); }); obs.observe(c); io = new IntersectionObserver(([x]) => rt.veu(!!x?.isIntersecting)); io.observe(cv);
        rt.refes(); ctl.current.agafa(e.posaCam(e.vista('aeria')));
        // Primer es preparen els programes gràfics, sense aturar la pantalla; el vol espera que hi hagi terreny per ensenyar
        void e.r.compileAsync(e.s, e.cam).catch(() => {}).then(() => { if (mort) return; e.dibuixa(); setEstat('llest'); });
        void Promise.race([e.llest, new Promise((ok) => setTimeout(ok, 2500))]).then(() => { if (!mort && vola) setVolant(true); }); void e.llest.then(() => rt.desperta());
      } catch { setEstat('error'); }
    });
    return () => { mort = true; ritme.current?.atura(); obs?.disconnect(); io?.disconnect(); ctl.current?.atura(); esc.current?.llenca(); esc.current = null; };
    // L'escena es crea un cop per forat
    // eslint-disable-next-line
  }, []);
  useEffect(() => { const e = esc.current; const f = fets.current; if (!e || estat !== 'llest' || (f.x2 === x2 && f.pend === pend)) return; if (f.x2 !== x2) e.exagera(x2 ? 2.5 : 1); if (f.pend !== pend) e.ambPendents(pend); fets.current = { x2, pend }; ritme.current?.desperta(); }, [x2, pend, estat]);
  const pals = useLiveQuery(() => bd.pals.toArray()) ?? CAPP, [torna, setTorna] = useState(0), sCops = JSON.stringify(cops.map((c) => [c.id, c.inici, c.final, c.palId]));
  // Els vols es calculen un sol cop per canvi; després només es pinta fins on toca
  useEffect(() => {
    const e = esc.current, c = caixa.current; if (!e || !c || estat !== 'llest' || !pals.length) return; const trams = tramsMarcats(e, cops.map((q) => ({ inici: q.inici, final: q.final, pal: pals.find((p) => p.id === q.palId)?.tipus ?? null })));
    c.dataset.marcats = String(trams.length); if (!trams.length) { ritme.current?.desperta(); return; }
    const tr3 = creaTraces(e, trams), D = Math.min(9000, tr3.durada * 420); let t0 = 0, fet = false; mida.current = () => tr3.mida(); delete c.dataset.traces;
    traces.current = (t) => { if (fet) return false; t0 ||= t; const u = quiet() ? 1 : Math.min(1, (t - t0) / D); tr3.posa(u); if (u < 1) return true; fet = true; c.dataset.traces = 'fet'; return false; }; ritme.current?.desperta();
    return () => { traces.current = null; mida.current = null; tr3.llenca(); ritme.current?.desperta(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estat, sCops, x2, torna, pals.length]);
  /** De la vista d'ara a una altra sense salts: la càmera hi va volant. Tocar la pantalla a mig camí la deixa on és */
  const vesA = (que: Pla) => {
    const e = esc.current, k = ctl.current; if (!e || !k) return; setVolant(false); setPla(que); const f = e.vista(que); if (quiet()) { k.agafa(e.posaCam(f)); ritme.current?.desperta(); return; }
    const a = e.cam.position.clone(), b = e.cam.getWorldDirection(a.clone()).multiplyScalar(a.distanceTo(f.mira) * 0.6).add(a) as Vector3, m = b.clone(), puja = Math.min(60, a.distanceTo(f.ull) * 0.12); let t0 = 0; const D = Math.min(1700, 850 + a.distanceTo(f.ull) * 2.2);
    animant.current = (t) => { t0 ||= t; const u = Math.min(1, (t - t0) / D), s = u * u * u * (u * (6 * u - 15) + 10); e.cam.position.lerpVectors(a, f.ull, s); e.cam.position.y = Math.max(e.cam.position.y + Math.sin(s * Math.PI) * puja, e.altCam(e.cam.position) + 1.6); e.cam.lookAt(m.lerpVectors(b, f.mira, s)); if (u < 1) return true; k.agafa(f.mira.clone()); caixa.current?.setAttribute('data-vista', que); return false; }; k.agafa(); ritme.current?.desperta();
  };
  useEffect(() => {
    const e = esc.current, k = ctl.current; if (!volant || !e || !k) return; setPla(null); k.activa(false); caixa.current?.scrollIntoView({ block: 'center', behavior: quiet() ? 'auto' : 'smooth' }); let t0 = 0; const D = SEGONS(e.llarg) * 1000;
    animant.current = (t) => { t0 ||= t; const u = Math.min(1, (t - t0) / D); setOn(Math.round(e.vola(u) / 5) * 5); if (u < 1) return true; setVolant(false); caixa.current?.setAttribute('data-vol', 'fet'); return false; }; ritme.current?.desperta();
    return () => { animant.current = null; k.activa(true); k.agafa(); ritme.current?.desperta(); };
  }, [volant]);
  const d = pos.tee && pos.centre ? distancia(pos.tee, pos.centre) : 0;
  const prop = volant ? pos.obstacles.map((o) => ({ o, m: distancia(pos.tee!, o) })).filter((x) => x.m > on && x.m < on + 60).sort((a, b) => a.m - b.m)[0] : undefined;
  if (estat === 'error') return <Estat icona="cub" titol={tr`Vista 3D no disponible`} text={tr`Aquest telèfon no la pot dibuixar ara mateix. El perfil i les distàncies continuen funcionant.`} />;
  const VISTES: [Pla, string][] = [['zenital', tr`Zenital`], ['aeria', tr`Aèria`], ['tee', tr`Tee`], ['green', tr`Green`]];
  return (
    <>
      <div className={`tres-d ${estat === 'llest' ? 'llest' : ''}`} style={{ height: alt }} ref={caixa}>
        <canvas aria-label={tr`Vista 3D del forat. Mou-la amb un dit, amplia i gira amb dos`} role="img" />
        <div className="retol">{titol}<small>{volant ? <>{tr`Al green en queden ${dist(Math.max(0, d - on), perfil.unitat)}`}{prop && ` · ${prop.o.tipus === 'aigua' ? tr`Aigua a ${dist(prop.m, perfil.unitat)} del tee` : tr`Búnquer a ${dist(prop.m, perfil.unitat)} del tee`}`}</> : dist(d, perfil.unitat)}</small></div>
        <button className="rodo ample vola" disabled={estat !== 'llest'} onClick={() => setVolant(!volant)}><Icona nom={volant ? 'x' : 'reprodueix'} mida={18} />{volant ? tr`Atura` : tr`Sobrevola'l`}</button>
        <div className="peu3d"><div className="vistes3d" role="group" aria-label={tr`Punt de vista`}>{VISTES.map(([v, t]) => <button key={v} disabled={estat !== 'llest'} aria-pressed={pla === v} onClick={() => vesA(v)}>{t}</button>)}</div><span className="credit"><a href="https://www.icgc.cat" target="_blank" rel="noreferrer">ICGC</a>, CC BY 4.0 · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></span></div>
      </div>
      <div className="botons" style={{ margin: '10px 0' }}>
        <button className="boto petit suau" aria-pressed={x2} onClick={() => setX2(!x2)}>{x2 ? tr`Relleu real` : tr`Exagera el relleu`}</button>
        <button className="boto petit suau" aria-pressed={pend} onClick={() => setPend(!pend)}>{pend ? tr`Amaga els pendents` : tr`Pendents en color`}</button>
      </div>
      {pend && <Llegenda />}
      {cops.length > 0 && <Grup peu={tr`Dels cops marcats se'n sap l'inici i el final. L'alçada del vol és estimada.`}><Fila icona="torna" titol={tr`Torna a veure els cops`} onClick={() => setTorna(torna + 1)} /></Grup>}
      <p className="nota" style={{ margin: '4px 4px 16px' }}>{tr`Terreny i arbres mesurats des de l'avió entre 2021 i 2023. L'espècie dels arbres i la textura de la gespa són una recreació.`}</p>
    </>
  );
}
