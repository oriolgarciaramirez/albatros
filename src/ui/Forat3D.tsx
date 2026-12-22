import { useEffect, useRef, useState } from 'react';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Perfil, Posicions } from '../tipus';
import { dist } from '../lib/format';
import { distancia } from '../lib/geo';
import { carregaArbres, type Contorn, type Relleu } from '../lib/relleu';
import { tr } from '../lib/i18n';
import { creaForat, type EscenaForat } from './escenaForat';
import { liniaJoc, Llegenda } from './Relleu';
import { Icona } from './Icona';
import { Estat } from './components';

const SEGONS = (m: number) => Math.min(16, 7 + m / 55);
/** Forat en 3D: es gira i s'amplia amb el dit, i es pot sobrevolar. */
export default function Forat3D({ campId, relleu, contorns, pos, par, perfil, titol, alt = 'min(56dvh, 460px)', vola = false }: { campId: string; relleu: Relleu; contorns: Contorn[]; pos: Posicions; par: number; perfil: Perfil; titol: string; alt?: string; vola?: boolean }) {
  const caixa = useRef<HTMLDivElement>(null), esc = useRef<EscenaForat | null>(null), ctl = useRef<OrbitControls | null>(null);
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant');
  const [volant, setVolant] = useState(false), [x2, setX2] = useState(false), [pend, setPend] = useState(false), [on, setOn] = useState(0);
  const linia = liniaJoc(pos, contorns, par);
  useEffect(() => {
    let mort = false; const c = caixa.current, cv = c?.querySelector('canvas');
    if (!c || !cv || linia.length < 2) { setEstat('error'); return; }
    let obs: ResizeObserver | undefined;
    void carregaArbres(campId).then((arbres) => {
      if (mort) return;
      try {
        const e = creaForat(cv, { relleu, contorns, arbres, pos, linia }, () => esc.current && !mort && esc.current.dibuixa());
        esc.current = e; const k = new OrbitControls(e.cam, cv); ctl.current = k; k.maxPolarAngle = 1.48; k.minDistance = 25; k.maxDistance = 900; k.enablePan = true; k.target.copy(e.vista());
        obs = new ResizeObserver(() => { e.mida(c.clientWidth, c.clientHeight); e.dibuixa(); }); obs.observe(c);
        e.mida(c.clientWidth, c.clientHeight); k.update(); k.addEventListener('change', () => e.dibuixa()); e.dibuixa(); setEstat('llest'); if (vola) setVolant(true);
      } catch { setEstat('error'); }
    });
    return () => { mort = true; obs?.disconnect(); ctl.current?.dispose(); esc.current?.llenca(); esc.current = null; };
    // L'escena es crea un cop per forat
    // eslint-disable-next-line
  }, []);
  useEffect(() => { const e = esc.current; if (e && estat === 'llest') { e.exagera(x2 ? 2.5 : 1); e.ambPendents(pend); e.dibuixa(); } }, [x2, pend, estat]);
  useEffect(() => {
    const e = esc.current, k = ctl.current; if (!volant || !e || !k) return;
    k.enabled = false; caixa.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); let id = 0; const t0 = performance.now(), D = SEGONS(e.llarg) * 1000;
    const pas = (t: number) => { const u = Math.min(1, (t - t0) / D); setOn(Math.round(e.vola(u) / 5) * 5); e.dibuixa(); if (u < 1) id = requestAnimationFrame(pas); else { setVolant(false); caixa.current?.setAttribute('data-vol', 'fet'); } };
    id = requestAnimationFrame(pas);
    return () => { cancelAnimationFrame(id); k.enabled = true; const f = pos.centre!; k.target.copy(e.cam.position).add(e.cam.getWorldDirection(k.target.clone()).multiplyScalar(40)); void f; k.update(); };
  }, [volant]);
  const d = pos.tee && pos.centre ? distancia(pos.tee, pos.centre) : 0;
  const prop = volant ? pos.obstacles.map((o) => ({ o, m: distancia(pos.tee!, o) })).filter((x) => x.m > on && x.m < on + 60).sort((a, b) => a.m - b.m)[0] : undefined;
  if (estat === 'error') return <Estat icona="cub" titol={tr`Vista 3D no disponible`} text={tr`Aquest telèfon no la pot dibuixar ara mateix. El perfil i les distàncies continuen funcionant.`} />;
  return (
    <>
      <div className="tres-d" style={{ height: alt }} ref={caixa}>
        <canvas aria-label={tr`Vista 3D del forat. Gira amb un dit i amplia amb dos`} role="img" />
        {volant && <div className="retol">{titol}<small>{tr`Al green en queden ${dist(Math.max(0, d - on), perfil.unitat)}`}{prop && ` · ${prop.o.tipus === 'aigua' ? tr`Aigua a ${dist(prop.m, perfil.unitat)} del tee` : tr`Búnquer a ${dist(prop.m, perfil.unitat)} del tee`}`}</small></div>}
        <div className="peu3d"><button className="rodo ample" disabled={estat !== 'llest'} onClick={() => setVolant(!volant)}><Icona nom={volant ? 'x' : 'reprodueix'} mida={18} />{volant ? tr`Atura` : tr`Sobrevola'l`}</button><span className="credit"><a href="https://www.icgc.cat" target="_blank" rel="noreferrer">ICGC</a>, CC BY 4.0 · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></span></div>
      </div>
      <div className="botons" style={{ margin: '10px 0' }}>
        <button className="boto petit suau" aria-pressed={x2} onClick={() => setX2(!x2)}>{x2 ? tr`Relleu real` : tr`Exagera el relleu`}</button>
        <button className="boto petit suau" aria-pressed={pend} onClick={() => setPend(!pend)}>{pend ? tr`Amaga els pendents` : tr`Pendents en color`}</button>
      </div>
      {pend && <Llegenda />}
      <p className="nota" style={{ margin: '4px 4px 16px' }}>{tr`Terreny i arbres mesurats des de l'avió entre 2021 i 2023. Els arbres són una aproximació.`}</p>
    </>
  );
}
