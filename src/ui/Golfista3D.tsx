import { useEffect, useRef } from 'react';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { creaFigura, type FiguraViva, type Gest, type Opcions, type Pla } from '../avatar/figura';
import { signatura } from '../lib/retrats';
import { tr } from '../lib/i18n';

/** El golfista en viu. Es gira i s'amplia amb el dit. Quan acaba un gest i ningú no el toca, deixa de dibuixar i no gasta bateria. */
export default function Golfista3D({ opcions, pla, gest, llest, error }: { opcions: Opcions; pla: Pla; gest: { g: Gest; n: number }; llest: () => void; error: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), fig = useRef<FiguraViva | null>(null), va = useRef<(g: Gest) => void>(() => {}), reenquadra = useRef(() => {}), fn = useRef({ llest, error, gest, pla }); fn.current = { llest, error, gest, pla };
  const s = signatura(opcions) + String(opcions.ambBossa ?? true), vista = useRef<{ p: [number, number, number]; pla: Pla } | null>(null);
  useEffect(() => {
    const c = cv.current!, caixa = c.parentElement!; let mort = false, neteja = () => {};
    // Un petit retard: en triar colors amb pressa no es refà la figura a cada toc
    const espera = setTimeout(() => void creaFigura(c, opcions).then((f) => {
      if (mort) { f.llenca(); return; } fig.current = f;
      const k = new OrbitControls(f.camera, c); k.enablePan = false; k.enableDamping = true; k.dampingFactor = 0.12; k.minPolarAngle = 0.7; k.maxPolarAngle = 1.62;
      let id = 0, t0 = 0, viu = false, gestAra: Gest = 'repos', toca = false, visible = true;
      const enquadra = () => { const w = caixa.clientWidth, h = caixa.clientHeight; if (!w || !h) return; f.mida(w, h, Math.min(2, devicePixelRatio)); f.enquadra(fn.current.pla, w / h); const d = f.camera.position.distanceTo(f.centre); k.minDistance = d * 0.35; k.maxDistance = d * 1.15; k.target.copy(f.centre); if (vista.current?.pla === fn.current.pla) f.camera.position.set(...vista.current.p); k.update(); };
      const pas = (t: number) => { id = 0; if (mort || !visible) return; t0 ||= t; const s = (t - t0) / 1000, gira = k.update(); viu = f.pinta(s); if (!viu && gestAra !== 'repos') { gestAra = 'repos'; f.gest('repos'); t0 = 0; viu = true; } if (viu || gira || toca) id = requestAnimationFrame(pas); };
      const go = () => { if (!id && !mort) id = requestAnimationFrame(pas); };
      reenquadra.current = () => { vista.current = null; enquadra(); };
      va.current = (g) => { gestAra = g; f.gest(g); t0 = 0; go(); };
      k.addEventListener('start', () => { toca = true; go(); }); k.addEventListener('end', () => { toca = false; vista.current = { p: f.camera.position.toArray(), pla: fn.current.pla }; }); k.addEventListener('change', go);
      const ob = new ResizeObserver(() => { enquadra(); go(); }); ob.observe(caixa); const io = new IntersectionObserver(([x]) => { visible = !!x?.isIntersecting; if (visible) go(); }); io.observe(c);
      const perd = (ev: Event) => { ev.preventDefault(); fn.current.error(); }; c.addEventListener('webglcontextlost', perd);
      enquadra(); f.pinta(1); neteja = () => { cancelAnimationFrame(id); ob.disconnect(); io.disconnect(); c.removeEventListener('webglcontextlost', perd); k.dispose(); f.llenca(); fig.current = null; va.current = () => {}; reenquadra.current = () => {}; };
      caixa.dataset.llest = 'golfista'; fn.current.llest(); va.current(fn.current.gest.n ? fn.current.gest.g : 'repos');
    }, () => { if (!mort) fn.current.error(); }), fig.current ? 180 : 0);
    return () => { mort = true; clearTimeout(espera); neteja(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);
  useEffect(() => { if (gest.n) va.current(gest.g); }, [gest.n, gest.g]);
  useEffect(() => { reenquadra.current(); va.current('repos'); }, [pla]);
  return <canvas ref={cv} role="img" aria-label={tr`El teu golfista en 3D. Gira amb un dit i amplia amb dos`} />;
}
