import { useEffect, useRef } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Pal } from '../tipus';
import { creaBossa } from '../avatar/bossa3d';
import { creaEscena } from '../avatar/escena';
import { creaPal } from '../avatar/pals3d';
import { tr } from '../lib/i18n';
import { ordenaBossa } from './BossaPlana';

/**
 * La bossa amb els pals de l'usuari. Es gira i s'amplia amb el dit; en tocar un pal, surt.
 * Només dibuixa quan alguna cosa canvia: quieta no gasta bateria. Si el mòbil va just, avisa amb `lent`.
 */
export default function Bossa3D({ pals, triat, tria, colors, llest, error, lent }: { pals: Pal[]; triat: string | null; tria: (id: string | null) => void; colors: { c1: string; c2: string }; llest: () => void; error: () => void; lent: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), sel = useRef(triat), demana = useRef<() => void>(() => {}), fn = useRef({ tria, llest, error, lent }); fn.current = { tria, llest, error, lent };
  sel.current = triat;
  useEffect(() => demana.current(), [triat]);
  const clau = JSON.stringify([ordenaBossa(pals).map((p) => [p.id, p.tipus, p.loft, p.colors]), colors]);
  useEffect(() => {
    const canvas = cv.current!, caixa = canvas.parentElement!; let e: ReturnType<typeof creaEscena>;
    try { e = creaEscena(canvas, false); } catch { fn.current.error(); return; }
    const { r, s, c } = e, bossa = creaBossa(colors.c1, colors.c2), l = ordenaBossa(pals);
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); s.add(bossa.grup); bossa.grup.rotation.x = -0.1;
    // Els pals surten en ventall: el grip creua cap al costat contrari i el cap queda obert, perquè es vegin i es puguin tocar tots
    const files = [Math.min(4, l.length), Math.min(4, Math.max(0, l.length - 4)), Math.min(3, Math.max(0, l.length - 8)), Math.max(0, l.length - 11)];
    const lloc = (i: number) => { let f = 0, k = i; while (f < 3 && k >= files[f]!) k -= files[f++]!; const n = files[f]!, sx = n > 1 ? (k / (n - 1)) * 2 - 1 : 0, sz = f / 1.5 - 1, a = new T.Vector3(-0.55 * sx, 1.35, -0.3 * sz), b = new T.Vector3((f === 1 ? 0.86 : 1) * 1.0 * sx + (f === 1 ? 0.1 : 0), 8.4, 0.8 * sz), y = a.clone().sub(b).normalize(), x = new T.Vector3(1, 0, 0).addScaledVector(y, -y.x).normalize(); return { p: a, q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))) }; };
    const cs = l.map((p, i) => { const x = creaPal(p.tipus, p.loft, p.colors ?? {}), q = lloc(i); x.grup.position.copy(q.p); x.grup.quaternion.copy(q.q); bossa.grup.add(x.grup); return { id: p.id, x, p0: q.p.clone(), q0: q.q.clone(), u: 0 }; });
    const k = new OrbitControls(c, canvas); k.enablePan = false; k.minDistance = 14; k.maxDistance = 48; k.minPolarAngle = 0.5; k.maxPolarAngle = 1.62; k.enableDamping = true; k.dampingFactor = 0.12; k.target.set(0, 7.6, 0); c.position.set(9, 14, 27);
    const amunt = new T.Vector3(), gir = new T.Quaternion(), obj = new T.Vector3();
    let id = 0, viu = 0, t0 = 0, mort = false, lents = 0, mesurats = 0, avisat = false;
    const pas = (t: number) => {
      id = 0; if (mort) return; const dt = Math.min(0.05, t0 ? (t - t0) / 1000 : 0.016); if (t0 && viu > 1) { mesurats++; if (t - t0 > 55) lents++; if (!avisat && mesurats === 40 && lents > 28) { avisat = true; fn.current.lent(); } } t0 = t; let mou = false;
      for (const q of cs) {
        const vol = q.id === sel.current ? 1 : 0; if (Math.abs(q.u - vol) > 0.001) { q.u += (vol - q.u) * Math.min(1, dt * 7); mou = true; } else q.u = vol;
        // Surt pel seu eix i després gira perquè es vegi la cara del pal
        amunt.set(0, -1, 0).applyQuaternion(q.q0); q.x.grup.position.copy(q.p0).addScaledVector(amunt, 4.6 * q.u); q.x.grup.quaternion.copy(q.q0).multiply(gir.setFromAxisAngle(obj.set(0, 1, 0), q.u * q.u * 1.1));
      }
      const alt = 7.6 + 4 * Math.max(0, ...cs.map((q) => q.u)); if (Math.abs(k.target.y - alt) > 0.01) { const d = (alt - k.target.y) * Math.min(1, dt * 6); k.target.y += d; c.position.y += d * 0.6; mou = true; }
      if (k.update()) mou = true; r.render(s, c); viu = mou ? viu + 1 : 0; if (mou) id = requestAnimationFrame(pas); else t0 = 0;
    };
    const go = () => { if (!id && !mort) id = requestAnimationFrame(pas); }; demana.current = go; k.addEventListener('change', go); k.addEventListener('start', go);
    const mida = () => { const w = caixa.clientWidth, h = caixa.clientHeight; if (!w || !h) return; r.setSize(w, h, false); c.aspect = w / h; c.updateProjectionMatrix(); go(); }; const ob = new ResizeObserver(mida); ob.observe(caixa); mida();
    // Un toc curt tria; un arrossegament gira
    let a: { x: number; y: number; t: number } | null = null;
    // Amb el dit no s'encerta una vara: es tria el pal que passa més a prop del toc, mirant només el tros que surt de la bossa
    const prop = (x: number, y: number): string | null => { let m = 30, quin: string | null = null; const A = new T.Vector3(), B = new T.Vector3(), px = (v: T.Vector3) => { v.project(c); v.set(((v.x + 1) / 2) * caixa.clientWidth, ((1 - v.y) / 2) * caixa.clientHeight, v.z); }; for (const q of cs) { A.set(0.1, -q.x.llarg, 0.45); B.set(0, -q.x.llarg + 2.2, 0); q.x.grup.localToWorld(A); q.x.grup.localToWorld(B); px(A); px(B); const dx = B.x - A.x, dy = B.y - A.y, u = Math.max(0, Math.min(1, ((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - A.x - dx * u, y - A.y - dy * u) + A.z; if (d < m) { m = d; quin = q.id; } } return quin; };
    const baixa = (ev: PointerEvent) => { a = ev.isPrimary ? { x: ev.clientX, y: ev.clientY, t: ev.timeStamp } : null; }, puja = (ev: PointerEvent) => { const q = a; a = null; if (!q || Math.hypot(ev.clientX - q.x, ev.clientY - q.y) > 9 || ev.timeStamp - q.t > 500) return; const b = canvas.getBoundingClientRect(), quin = prop(ev.clientX - b.left, ev.clientY - b.top); fn.current.tria(quin === sel.current ? null : quin); };
    canvas.addEventListener('pointerdown', baixa); canvas.addEventListener('pointerup', puja);
    const perd = (ev: Event) => { ev.preventDefault(); fn.current.error(); }; canvas.addEventListener('webglcontextlost', perd);
    k.update(); r.render(s, c); go(); fn.current.llest(); caixa.dataset.llest = '3d';
    return () => { mort = true; cancelAnimationFrame(id); demana.current = () => {}; ob.disconnect(); k.dispose(); canvas.removeEventListener('pointerdown', baixa); canvas.removeEventListener('pointerup', puja); canvas.removeEventListener('webglcontextlost', perd); cs.forEach((q) => { q.x.llenca(); }); bossa.llenca(); e.llenca(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clau]);
  return <canvas ref={cv} role="img" aria-label={tr`La meva bossa en 3D. Gira amb un dit i toca un pal`} />;
}
