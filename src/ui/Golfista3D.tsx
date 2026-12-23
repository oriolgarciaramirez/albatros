import { useEffect, useRef } from 'react';
import { creaFigura, type FiguraViva, type Gest, type Opcions, type Pla } from '../avatar/figura';
import { creaOrbita, type Orbita } from '../lib/camera3d';
import { signatura } from '../lib/retrats';
import { creaBucle } from '../lib/ritme';
import { tr } from '../lib/i18n';

/**
 * El golfista en viu. L'escena es crea un sol cop: en canviar-li una peça es vesteix la mateixa figura, sense repetir res.
 * L'únic moviment és el swing, i només quan es demana; en repòs respira a trenta imatges per segon.
 */
export default function Golfista3D({ opcions, pla, swing, llest, error }: { opcions: Opcions; pla: Pla; swing: number; llest: () => void; error: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), viva = useRef<{ f: FiguraViva; va: (g: Gest) => void; desperta: () => void; enquadra: (salta: boolean) => void } | null>(null), fn = useRef({ llest, error, pla, opcions }); fn.current = { llest, error, pla, opcions };
  const aspecte = signatura(opcions), fix = JSON.stringify([opcions.bossa, opcions.pals.map((p) => [p.id, p.tipus, p.loft, p.colors, p.actiu]), opcions.ambBossa ?? true]), vestit = useRef('');
  useEffect(() => {
    const c = cv.current!, caixa = c.parentElement!; let mort = false, neteja = () => {}; vestit.current = signatura(fn.current.opcions);
    void creaFigura(c, fn.current.opcions).then((f) => {
      if (mort) { f.llenca(); return; }
      let gestAra: Gest = 'repos', t0 = 0, salta = false, ulls = true; const maxim = Math.min(2, devicePixelRatio); let orb: Orbita | null = null;
      const b = creaBucle({
        maxim, mida: (d) => { const w = caixa.clientWidth, h = caixa.clientHeight; if (w && h) f.mida(w, h, d); }, dibuixa: () => { if (!salta) f.pinta(t0); },
        pas: (dt) => { t0 += dt; if (gestAra === 'swing' && t0 >= f.dura()) { gestAra = 'repos'; caixa.dataset.gest = 'repos'; f.gest('repos'); t0 = 0; } const mou = orb!.pas(dt); salta = gestAra === 'repos' && !mou && !salta; return ulls || mou || gestAra !== 'repos'; },
      });
      orb = creaOrbita(f.camera, c, { elMin: -0.12, elMax: 0.85, min: 10, max: 90, desperta: () => b.desperta() });
      const enquadra = (primer: boolean) => { const w = caixa.clientWidth, h = caixa.clientHeight; if (!w || !h) return; b.refes(); const v = f.vista(fn.current.pla, w / h), l = { min: v.dist * 0.42, max: v.dist * 1.2 }; if (primer) orb!.posa(v, l); else orb!.vesA(v, 0.17, l); b.desperta(); };
      viva.current = { f, enquadra, desperta: () => b.desperta(), va: (g) => { gestAra = g; caixa.dataset.gest = g; f.gest(g); t0 = 0; b.desperta(); } };
      const ob = new ResizeObserver(() => enquadra(false)); ob.observe(caixa); const io = new IntersectionObserver(([x]) => b.veu(!!x?.isIntersecting)); io.observe(c);
      const calma = () => { ulls = !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches; b.desperta(); }; document.addEventListener('visibilitychange', calma); calma();
      const perd = (ev: Event) => { ev.preventDefault(); fn.current.error(); }; c.addEventListener('webglcontextlost', perd);
      enquadra(true); f.pinta(0); neteja = () => { b.atura(); orb!.atura(); ob.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', calma); c.removeEventListener('webglcontextlost', perd); f.llenca(); viva.current = null; };
      caixa.dataset.llest = 'golfista'; caixa.dataset.gest = 'repos'; caixa.dataset.escenes = String(Number(caixa.dataset.escenes ?? 0) + 1); fn.current.llest(); b.desperta();
    }).catch(() => { if (!mort) fn.current.error(); });
    return () => { mort = true; neteja(); };
  }, [fix]);
  useEffect(() => {
    const v = viva.current; if (!v || vestit.current === aspecte) return;
    const id = setTimeout(() => { vestit.current = aspecte; const w = viva.current; if (w) void w.f.vesteix(fn.current.opcions).then(() => { const b = cv.current?.parentElement; if (b) b.dataset.vestits = String(Number(b.dataset.vestits ?? 0) + 1); w.desperta(); }, () => fn.current.error()); }, 16); return () => clearTimeout(id);
  }, [aspecte]);
  useEffect(() => { if (swing) viva.current?.va('swing'); }, [swing]);
  useEffect(() => { viva.current?.enquadra(false); }, [pla]);
  return <canvas ref={cv} role="img" aria-label={tr`El teu golfista en 3D. Gira amb un dit i amplia amb dos`} />;
}
