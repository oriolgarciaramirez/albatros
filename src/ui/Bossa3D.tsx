import { useEffect, useRef } from 'react';
import * as T from 'three';
import type { Pal } from '../tipus';
import { creaBossa, llocVentall } from '../avatar/bossa3d';
import { creaEscena } from '../avatar/escena';
import { fusiona } from '../avatar/fusiona';
import { creaPal } from '../avatar/pals3d';
import { creaOrbita } from '../lib/camera3d';
import { tr } from '../lib/i18n';
import { ordenaBossa } from '../lib/ordreBossa';
import { creaBucle } from '../lib/ritme';

/**
 * La bossa amb els pals de l'usuari. Es gira i s'amplia amb el dit; en tocar un pal, surt.
 * Només dibuixa quan alguna cosa canvia: quieta no gasta bateria. Si el mòbil va just, baixa la resolució.
 */
export default function Bossa3D({ pals, triat, tria, colors, llest, error }: { pals: Pal[]; triat: string | null; tria: (id: string | null) => void; colors: { c1: string; c2: string }; llest: (foto: string | null) => void; error: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), sel = useRef(triat), demana = useRef<() => void>(() => {}), fn = useRef({ tria, llest, error }); fn.current = { tria, llest, error };
  sel.current = triat;
  useEffect(() => demana.current(), [triat]);
  const clau = JSON.stringify([ordenaBossa(pals).map((p) => [p.id, p.tipus, p.loft, p.colors]), colors]);
  useEffect(() => {
    const canvas = cv.current!, caixa = canvas.parentElement!; let e: ReturnType<typeof creaEscena>;
    try { e = creaEscena(canvas, false); } catch { fn.current.error(); return; }
    const { r, s, c } = e, sencera = creaBossa(colors.c1, colors.c2), bossa = fusiona(sencera.grup), l = ordenaBossa(pals); sencera.llenca();
    s.add(bossa.grup); bossa.grup.rotation.x = -0.1;
    const cs = l.map((p, i) => { const y = creaPal(p.tipus, p.loft, p.colors ?? {}), x = { ...fusiona(y.grup), llarg: y.llarg }, q = llocVentall(i, l.length); y.llenca(); x.grup.position.copy(q.p); x.grup.quaternion.copy(q.q); bossa.grup.add(x.grup); return { id: p.id, x, p0: q.p.clone(), q0: q.q.clone(), u: 0, v: 0 }; });
    const amunt = new T.Vector3(), gir = new T.Quaternion(), eixY = new T.Vector3(0, 1, 0), CENTRE = new T.Vector3(0, 6.9, 0), VISTA = { centre: CENTRE, az: 0.32, el: 0.22, dist: 31 }; let mort = false, triatAbans: string | null = null;
    const b = creaBucle({
      maxim: Math.min(devicePixelRatio, 2), dibuixa: () => r.render(s, c), mida: (d) => { const w = caixa.clientWidth, h = caixa.clientHeight; if (!w || !h) return; r.setPixelRatio(d); r.setSize(w, h, false); c.aspect = w / h; c.updateProjectionMatrix(); },
      pas: (dt) => {
        let mou = false;
        for (const q of cs) {
          // Molla amb la frenada justa: el pal surt i s'atura sense rebotar ni fer cap salt, encara que se'n triï un altre a mig camí
          const vol = q.id === sel.current ? 1 : 0, w = 9.5, passos = Math.ceil(dt * 90); for (let k = 0; k < passos; k++) { const h = dt / passos; q.v += ((vol - q.u) * w * w - q.v * 2 * w) * h; q.u += q.v * h; } if (Math.abs(q.u - vol) < 0.0008 && Math.abs(q.v) < 0.006) { q.u = vol; q.v = 0; } else mou = true;
          // Surt pel seu eix i després gira perquè es vegi la cara del pal
          const g = Math.max(0, q.u); amunt.set(0, -1, 0).applyQuaternion(q.q0); q.x.grup.position.copy(q.p0).addScaledVector(amunt, 4.6 * q.u); q.x.grup.quaternion.copy(q.q0).multiply(gir.setFromAxisAngle(eixY, g * g * 1.1));
        }
        if (triatAbans !== sel.current) { orb.vesA({ centre: new T.Vector3(0, sel.current ? 9.9 : 6.9, 0), dist: sel.current ? 35 : VISTA.dist }, 0.2); triatAbans = sel.current; }
        return orb.pas(dt) || mou;
      },
    });
    const orb = creaOrbita(c, canvas, { elMin: -0.02, elMax: 1.05, min: 14, max: 46, desperta: () => b.desperta(), toc: (x, y) => { const quin = prop(x, y); fn.current.tria(quin === sel.current ? null : quin); } }), go = () => b.desperta(); demana.current = go; orb.posa(VISTA);
    const ob = new ResizeObserver(() => { b.refes(); go(); }); ob.observe(caixa); b.refes(); const io = new IntersectionObserver(([x]) => b.veu(!!x?.isIntersecting)); io.observe(canvas);
    // Amb el dit no s'encerta una vara: es tria el pal que passa més a prop del toc, mirant només el tros que surt de la bossa
    const prop = (x: number, y: number): string | null => { let m = 30, quin: string | null = null; const A = new T.Vector3(), B = new T.Vector3(), px = (v: T.Vector3) => { v.project(c); v.set(((v.x + 1) / 2) * caixa.clientWidth, ((1 - v.y) / 2) * caixa.clientHeight, v.z); }; for (const q of cs) { A.set(0.1, -q.x.llarg, 0.45); B.set(0, -q.x.llarg + 2.2, 0); q.x.grup.localToWorld(A); q.x.grup.localToWorld(B); px(A); px(B); const dx = B.x - A.x, dy = B.y - A.y, u = Math.max(0, Math.min(1, ((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - A.x - dx * u, y - A.y - dy * u) + A.z; if (d < m) { m = d; quin = q.id; } } return quin; };
    const perd = (ev: Event) => { ev.preventDefault(); fn.current.error(); }; canvas.addEventListener('webglcontextlost', perd);
    orb.pas(0.001); r.render(s, c); let foto: string | null = null; try { foto = canvas.toDataURL('image/webp', 0.85); } catch { /* sense foto */ } go(); fn.current.llest(foto); caixa.dataset.llest = '3d'; if (!mort) orb.empeny(-0.9);
    return () => { mort = true; b.atura(); demana.current = () => {}; ob.disconnect(); io.disconnect(); orb.atura(); canvas.removeEventListener('webglcontextlost', perd); cs.forEach((q) => { q.x.llenca(); }); bossa.llenca(); e.llenca(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clau]);
  return <canvas ref={cv} role="img" aria-label={tr`La meva bossa en 3D. Gira amb un dit i toca un pal`} />;
}
