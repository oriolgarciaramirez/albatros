import { useEffect, useRef } from 'react';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { creaFigura, type FiguraViva, type Gest, type Opcions, type Pla } from '../avatar/figura';
import type { TipusCop } from '../avatar/swing';
import { signatura } from '../lib/retrats';
import { tr } from '../lib/i18n';

/**
 * El golfista en viu. L'escena es crea un sol cop: en canviar-li l'aspecte es vesteix la mateixa figura, sense tornar a començar cap gest.
 * En repòs va a 30 imatges per segon i s'atura al cap de poc. Si el telèfon no arriba, baixa la resolució i, si encara va just, en repòs es queda quiet.
 */
export default function Golfista3D({ opcions, pla, gest, llest, error }: { opcions: Opcions; pla: Pla; gest: { g: Gest; n: number; cop?: TipusCop }; llest: () => void; error: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), viva = useRef<{ f: FiguraViva; va: (g: Gest, cop?: TipusCop) => void; pinta: () => void; enquadra: () => void } | null>(null), fn = useRef({ llest, error, pla, opcions }); fn.current = { llest, error, pla, opcions };
  const aspecte = signatura(opcions), fix = JSON.stringify([opcions.bossa, opcions.pals.map((p) => [p.id, p.tipus, p.loft, p.colors, p.actiu]), opcions.ambBossa ?? true]), vista = useRef<{ p: [number, number, number]; pla: Pla } | null>(null), vestit = useRef('');
  useEffect(() => {
    const c = cv.current!, caixa = c.parentElement!; let mort = false, neteja = () => {}; vestit.current = signatura(fn.current.opcions);
    void creaFigura(c, fn.current.opcions).then((f) => {
      if (mort) { f.llenca(); return; }
      const k = new OrbitControls(f.camera, c); k.enablePan = false; k.enableDamping = true; k.dampingFactor = 0.12; k.minPolarAngle = 0.7; k.maxPolarAngle = 1.62;
      let id = 0, t0 = 0, gestAra: Gest = 'repos', toca = false, visible = true, dpr = Math.min(2, devicePixelRatio), abans = 0, lents = 0, saltat = false, quiet = false;
      const mides = () => { const w = caixa.clientWidth, h = caixa.clientHeight; if (w && h) f.mida(w, h, dpr); return [w, h] as const; };
      const enquadra = () => { const [w, h] = mides(); if (!w || !h) return; f.enquadra(fn.current.pla, w / h); const d = f.camera.position.distanceTo(f.centre); k.minDistance = d * 0.35; k.maxDistance = d * 1.15; k.target.copy(f.centre); if (vista.current?.pla === fn.current.pla) f.camera.position.set(...vista.current.p); k.update(); };
      const pas = (t: number) => {
        id = 0; if (mort || !visible) return; t0 ||= t;
        if (gestAra === 'repos' && !toca && (saltat = !saltat)) { id = requestAnimationFrame(pas); return; }
        const dt = abans ? t - abans : 0; abans = t; if (dt > 45) lents += dt > 200 ? 3 : 1; else if (lents) lents -= 0.5;
        if (lents > 8) { lents = 0; if (dpr > 1) { dpr = Math.max(1, dpr - 0.5); mides(); } else quiet = true; }
        const gira = k.update(); let viu = f.pinta((t - t0) / 1000); if (!viu && gestAra !== 'repos') { gestAra = 'repos'; caixa.dataset.gest = 'repos'; f.gest('repos'); t0 = 0; viu = true; }
        if ((viu && !(quiet && gestAra === 'repos')) || gira || toca) id = requestAnimationFrame(pas);
      };
      const go = () => { if (!id && !mort) { abans = 0; id = requestAnimationFrame(pas); } };
      viva.current = { f, enquadra: () => { vista.current = null; enquadra(); go(); }, va: (g, cop) => { if (cop) { f.cop(cop); caixa.dataset.cop = cop; } gestAra = g; caixa.dataset.gest = g; f.gest(g); t0 = 0; go(); }, pinta: () => { if (!id) go(); } };
      k.addEventListener('start', () => { toca = true; go(); }); k.addEventListener('end', () => { toca = false; vista.current = { p: f.camera.position.toArray(), pla: fn.current.pla }; }); k.addEventListener('change', go);
      const ob = new ResizeObserver(() => { enquadra(); go(); }); ob.observe(caixa); const io = new IntersectionObserver(([x]) => { visible = !!x?.isIntersecting; if (visible) go(); }); io.observe(c);
      const perd = (ev: Event) => { ev.preventDefault(); fn.current.error(); }; c.addEventListener('webglcontextlost', perd);
      enquadra(); f.pinta(0); neteja = () => { cancelAnimationFrame(id); ob.disconnect(); io.disconnect(); c.removeEventListener('webglcontextlost', perd); k.dispose(); f.llenca(); viva.current = null; };
      caixa.dataset.llest = 'golfista'; caixa.dataset.gest = 'repos'; caixa.dataset.escenes = String(Number(caixa.dataset.escenes ?? 0) + 1); fn.current.llest(); go();
    }).catch(() => { if (!mort) fn.current.error(); });
    return () => { mort = true; neteja(); };
  }, [fix]);
  useEffect(() => {
    const v = viva.current; if (!v || vestit.current === aspecte) return;
    // Un respir curt: arrossegant la complexió no es refà la figura a cada mil·límetre
    const id = setTimeout(() => { vestit.current = aspecte; const w = viva.current; if (w) void w.f.vesteix(fn.current.opcions).then(() => { const b = cv.current?.parentElement; if (b) b.dataset.vestits = String(Number(b.dataset.vestits ?? 0) + 1); w.pinta(); }, () => fn.current.error()); }, 30); return () => clearTimeout(id);
  }, [aspecte]);
  useEffect(() => { if (gest.n) viva.current?.va(gest.g, gest.cop); }, [gest.n, gest.g, gest.cop]);
  useEffect(() => { viva.current?.enquadra(); }, [pla]);
  return <canvas ref={cv} role="img" aria-label={tr`El teu golfista en 3D. Gira amb un dit i amplia amb dos`} />;
}
