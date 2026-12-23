/**
 * Reconeix els gestos dels dits sobre un element i els passa ja nets: sense salts en posar o treure un dit, amb la velocitat real en
 * deixar anar i sense confondre un toc amb un arrossegament. Un sol reconeixedor per a tots els visors 3D.
 */
export type Dos = { /** Moviment del centre dels dos dits, en píxels */ dx: number; dy: number; /** Escala respecte a l'última crida */ k: number; /** Gir en radians, positiu en sentit horari a la pantalla */ gir: number; /** Inclinació en píxels: tots dos dits amunt (negatiu) o avall */ incl: number; x: number; y: number };
export type Escolta = { inici?: () => void; un?: (dx: number, dy: number, x: number, y: number) => void; dos?: (g: Dos) => void; /** Velocitats en píxels per segon, escala per segon (log) i radians per segon */ fi?: (v: { x: number; y: number; k: number; gir: number }) => void; toc?: (x: number, y: number) => void; dobleToc?: (x: number, y: number) => void; roda?: (k: number, x: number, y: number) => void };
const MARGE = 7, DOBLE = 300, LLINDAR_GIR = 0.16;
type P = { x: number; y: number; x0: number; y0: number; /** Últim avís d'aquest dit */ t: number };

/** `inclina`: dos dits en paral·lel inclinen la càmera. Sense, només mouen. */
export function escoltaGestos(el: HTMLElement, f: Escolta, o: { inclina?: boolean } = {}): () => void {
  const D = new Map<number, P>(), hist: { t: number; x: number; y: number; k: number; g: number }[] = []; let mode: 'res' | 'espera' | 'un' | 'dos' | 'zoom' = 'res', ini = 0, multi = false, ultimToc = { t: -1e4, x: 0, y: 0 }, base: { cx: number; cy: number; d: number; a: number } | null = null, tipus: 'cap' | 'pinça' | 'incl' = 'cap', girat = 0, girant = false, sumK = 0, sumG = 0, pausa = 0, dret = false;
  const loc = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, mig = () => { const [a, b] = [...D.values()] as [P, P]; return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  const nota = (t: number, x: number, y: number) => { hist.push({ t, x, y, k: sumK, g: sumG }); while (hist.length > 2 && t - hist[0]!.t > 110) hist.shift(); }, vel = (t: number) => { const a = hist[0], b = hist.at(-1); if (!a || !b || b.t - a.t < 12 || t - b.t > 70) return { x: 0, y: 0, k: 0, gir: 0 }; const s = (b.t - a.t) / 1000; return { x: (b.x - a.x) / s, y: (b.y - a.y) / s, k: (b.k - a.k) / s, gir: (b.g - a.g) / s }; };
  const comenca = (t: number) => { hist.length = 0; sumK = sumG = 0; if (D.size >= 2) { mode = 'dos'; multi = true; base = mig(); tipus = 'cap'; girat = 0; girant = false; for (const p of D.values()) { p.x0 = p.x; p.y0 = p.y; } } else if (D.size === 1) { const p = [...D.values()][0]!; p.x0 = p.x; p.y0 = p.y; mode = 'espera'; pausa = multi ? t + 90 : 0; } };
  const baixa = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button > 2) return; const q = loc(e); try { el.setPointerCapture(e.pointerId); } catch { /* el dit ja no hi és */ } if (!D.size) { ini = e.timeStamp; multi = false; dret = e.pointerType === 'mouse' && (e.button === 2 || e.ctrlKey || e.shiftKey); f.inici?.(); }
    if (D.size >= 2) return; D.set(e.pointerId, { ...q, x0: q.x, y0: q.y, t: e.timeStamp }); comenca(e.timeStamp); if (D.size === 1 && e.timeStamp - ultimToc.t < DOBLE && Math.hypot(q.x - ultimToc.x, q.y - ultimToc.y) < 40) mode = 'zoom';
  };
  const mou = (e: PointerEvent) => {
    const p = D.get(e.pointerId); if (!p) return; const q = loc(e), dx = q.x - p.x, dy = q.y - p.y, t = e.timeStamp; if (!dx && !dy) return; p.x = q.x; p.y = q.y; p.t = t;
    if (mode === 'espera') { const l = Math.hypot(p.x - p.x0, p.y - p.y0); if (l < MARGE || t < pausa) return; mode = 'un'; hist.length = 0; nota(t, p.x, p.y); return; }
    if (mode === 'un') { if (dret) { f.dos?.({ dx: 0, dy: 0, k: 1, gir: dx * 0.006, incl: dy, x: el.clientWidth / 2, y: el.clientHeight / 2 }); return; } f.un?.(dx, dy, p.x, p.y); nota(t, p.x, p.y); return; }
    // Doble toc sense aixecar el segon: amunt i avall amplia, amb un sol dit
    if (mode === 'zoom') { if (Math.abs(p.y - p.y0) < MARGE && !sumK) return; const k = Math.exp(dy * 0.0075); sumK += dy * 0.0075; f.dos?.({ dx: 0, dy: 0, k, gir: 0, incl: 0, x: p.x0, y: p.y0 }); return; }
    if (mode !== 'dos' || !base) return; const m = mig(); let g = m.a - base.a; if (g > Math.PI) g -= 2 * Math.PI; else if (g < -Math.PI) g += 2 * Math.PI;
    if (tipus === 'cap') {
      const [a, b] = [...D.values()] as [P, P], da = a.y - a.y0, db = b.y - b.y0, dd = Math.abs(m.d - Math.max(24, Math.hypot(a.x0 - b.x0, a.y0 - b.y0))), mx = Math.max(Math.hypot(a.x - a.x0, da), Math.hypot(b.x - b.x0, db)); girat += g; if (mx < MARGE) { base = m; return; }
      // Els avisos arriben dit per dit: abans de decidir cal saber què ha fet l'altre en aquesta mateixa imatge, o que està quiet
      const dif = Math.abs(a.t - b.t); if (dif > 3 && dif < 45) return;
      // Tots dos dits en paral·lel i en vertical: inclinar. Si no, moure, ampliar i girar alhora
      if (o.inclina && Math.sign(da) === Math.sign(db) && Math.min(Math.abs(da), Math.abs(db)) > mx * 0.45 && dd < mx * 0.5 && Math.abs(a.x - a.x0) < mx * 0.75 && Math.abs(b.x - b.x0) < mx * 0.75) tipus = 'incl'; else tipus = 'pinça'; base = m; return;
    }
    if (tipus === 'incl') f.dos?.({ dx: 0, dy: 0, k: 1, gir: 0, incl: m.cy - base.cy, x: m.cx, y: m.cy });
    else { girat += g; let gi = 0; if (girant) gi = g; else if (Math.abs(girat) > LLINDAR_GIR) girant = true; const k = m.d / base.d; sumK += Math.log(k); sumG += gi; f.dos?.({ dx: m.cx - base.cx, dy: m.cy - base.cy, k, gir: gi, incl: 0, x: m.cx, y: m.cy }); }
    nota(t, m.cx, m.cy); base = m;
  };
  const puja = (e: PointerEvent) => {
    const p = D.get(e.pointerId); if (!p) return; D.delete(e.pointerId); const t = e.timeStamp, cancel = e.type === 'pointercancel';
    if (D.size) { const v = vel(t); comenca(t); if (tipus === 'pinça' && (Math.abs(v.k) > 0.5 || Math.abs(v.gir) > 0.5)) f.fi?.({ x: 0, y: 0, k: v.k, gir: v.gir }); return; }
    const m = mode; mode = 'res'; if (cancel) { f.fi?.({ x: 0, y: 0, k: 0, gir: 0 }); return; }
    if (m === 'zoom' && !sumK) { ultimToc.t = -1e4; f.dobleToc?.(p.x, p.y); return; }
    if (m === 'espera' && !multi && t - ini < 450) { ultimToc = { t, x: p.x, y: p.y }; f.toc?.(p.x, p.y); f.fi?.({ x: 0, y: 0, k: 0, gir: 0 }); return; }
    f.fi?.(m === 'un' && !dret ? vel(t) : { x: 0, y: 0, k: 0, gir: 0 });
  };
  const roda = (e: WheelEvent) => { if (!f.roda) return; e.preventDefault(); const q = loc(e); f.roda(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 16 : 1))) * (e.ctrlKey ? 0.011 : 0.0024)), q.x, q.y); }, no = (e: Event) => e.preventDefault();
  el.addEventListener('pointerdown', baixa); el.addEventListener('pointermove', mou); el.addEventListener('pointerup', puja); el.addEventListener('pointercancel', puja); el.addEventListener('wheel', roda, { passive: false }); el.addEventListener('contextmenu', no); el.addEventListener('gesturestart', no);
  return () => { el.removeEventListener('pointerdown', baixa); el.removeEventListener('pointermove', mou); el.removeEventListener('pointerup', puja); el.removeEventListener('pointercancel', puja); el.removeEventListener('wheel', roda); el.removeEventListener('contextmenu', no); el.removeEventListener('gesturestart', no); };
}
