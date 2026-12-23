import { Vector3, type PerspectiveCamera } from 'three';
import { escoltaGestos } from './gestos';

/**
 * Les dues càmeres de l'app, amb el mateix tacte: segueixen el dit, frenen soles en deixar-lo anar i als límits cedeixen i tornen.
 * Tot va amb el temps real i no amb les imatges: es mou igual a 60 que a 120 per segon.
 */
const INERCIA = 0.33, lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), cap = (dt: number, tau: number) => 1 - Math.exp(-dt / tau), goma = (v: number, a: number, b: number, g: number) => (v < a ? a - g * (1 - 1 / ((a - v) / g + 1)) : v > b ? b + g * (1 - 1 / ((v - b) / g + 1)) : v);
export const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export type VistaOrbita = { centre: Vector3; az: number; el: number; dist: number };
export type Orbita = { /** Avança `dt` segons. Retorna si encara es mou */ pas: (dt: number) => boolean; vesA: (v: Partial<VistaOrbita>, tau?: number, limits?: { min: number; max: number }) => void; posa: (v: VistaOrbita, limits?: { min: number; max: number }) => void; vista: () => VistaOrbita; tocant: () => boolean; /** Impuls de gir, en radians per segon */ empeny: (v: number) => void; atura: () => void };
/** Voltar un objecte: un dit el fa girar, dos l'amplien, i dos tocs l'acosten o l'allunyen */
export function creaOrbita(c: PerspectiveCamera, el: HTMLElement, o: { elMin: number; elMax: number; min: number; max: number; desperta: () => void; toc?: (x: number, y: number) => void; mogut?: () => void }): Orbita {
  const V: VistaOrbita = { centre: new Vector3(), az: 0, el: 0.2, dist: 30 }, M: VistaOrbita = { centre: new Vector3(), az: 0, el: 0.2, dist: 30 }; let min = o.min, max = o.max, va = 0, ve = 0, vk = 0, dit = false, tau = 0.04, normal = 30;
  const aplica = () => { const r = V.dist * Math.cos(V.el); c.position.set(V.centre.x + Math.sin(V.az) * r, V.centre.y + V.dist * Math.sin(V.el), V.centre.z + Math.cos(V.az) * r); c.lookAt(V.centre); }, S = () => Math.PI / Math.max(220, Math.min(el.clientWidth, 460)) * 1.15;
  const lliga = escoltaGestos(el, {
    inici: () => { dit = true; va = ve = vk = 0; tau = 0.035; M.az = V.az; M.el = V.el; M.dist = V.dist; o.desperta(); },
    un: (dx, dy) => { M.az -= dx * S(); M.el = M.el + dy * S() * 0.75; o.mogut?.(); o.desperta(); },
    dos: (g) => { M.dist = M.dist / g.k; M.az -= g.gir + (g.dx * S()) * 0.6; o.mogut?.(); o.desperta(); },
    fi: (v) => { dit = false; va = -lim(v.x, -2600, 2600) * S(); ve = lim(v.y, -1600, 1600) * S() * 0.6; vk = -lim(v.k, -4, 4); M.el = goma(M.el, o.elMin, o.elMax, 0.22); M.dist = goma(M.dist, min, max, min * 0.22); o.desperta(); },
    toc: o.toc, dobleToc: () => { dit = false; tau = 0.13; M.dist = M.dist < normal * 0.75 ? normal : Math.max(min, normal * 0.58); o.mogut?.(); o.desperta(); }, roda: (k) => { tau = 0.08; M.dist = lim(M.dist / k, min, max); o.mogut?.(); o.desperta(); },
  });
  return {
    pas(dt) {
      if (!dit) { const f = Math.exp(-dt / INERCIA); if (va || ve || vk) { M.az += va * dt; M.el += ve * dt; M.dist *= Math.exp(vk * dt); va *= f; ve *= f; vk *= f; if (Math.abs(va) < 0.012) va = 0; if (Math.abs(ve) < 0.012) ve = 0; if (Math.abs(vk) < 0.01) vk = 0; } if (M.el < o.elMin || M.el > o.elMax) { M.el += (lim(M.el, o.elMin, o.elMax) - M.el) * cap(dt, 0.09); ve *= 0.7; } if (M.dist < min || M.dist > max) { M.dist += (lim(M.dist, min, max) - M.dist) * cap(dt, 0.09); vk *= 0.7; } }
      const k = cap(dt, tau), el2 = goma(M.el, o.elMin, o.elMax, 0.22), d2 = goma(M.dist, min, max, min * 0.22); V.az += (M.az - V.az) * k; V.el += (el2 - V.el) * k; V.dist += (d2 - V.dist) * k; V.centre.lerp(M.centre, k); aplica();
      const viu = dit || !!va || !!ve || !!vk || Math.abs(M.az - V.az) > 2e-4 || Math.abs(el2 - V.el) > 2e-4 || Math.abs(d2 - V.dist) > V.dist * 2e-4 || V.centre.distanceTo(M.centre) > V.dist * 2e-4; return viu;
    },
    vesA(v, t = 0.16, l) { va = ve = vk = 0; if (l) { min = l.min; max = l.max; } tau = quiet() ? 1e-4 : t; if (v.centre) M.centre.copy(v.centre); if (v.az !== undefined) { const g = v.az - V.az; M.az = V.az + Math.atan2(Math.sin(g), Math.cos(g)); } if (v.el !== undefined) M.el = v.el; if (v.dist !== undefined) { M.dist = v.dist; normal = v.dist; } o.desperta(); },
    posa(v, l) { va = ve = vk = 0; if (l) { min = l.min; max = l.max; } normal = v.dist; for (const x of [V, M]) { x.centre.copy(v.centre); x.az = v.az; x.el = v.el; x.dist = v.dist; } aplica(); },
    vista: () => ({ ...V, centre: V.centre.clone() }), tocant: () => dit, empeny: (v) => { if (!quiet()) { va = v; tau = 0.05; o.desperta(); } }, atura: lliga,
  };
}

export type Navega = { pas: (dt: number) => boolean; /** Agafa la càmera tal com és i continua des d'allà */ agafa: (mira?: Vector3) => void; tocant: () => boolean; activa: (si: boolean) => void; /** Punt del terreny al centre, distància, rumb i inclinació */ estat: () => { x: number; z: number; dist: number; az: number; incl: number }; atura: () => void };
/** Un mapa en 3D: un dit el desplaça, dos l'amplien i el giren al voltant dels dits, i dos en paral·lel l'inclinen */
export function creaNavega(c: PerspectiveCamera, el: HTMLElement, o: { alt: (p: { x: number; z: number }) => number; min: number; max: number; /** Fins on es pot allunyar el centre */ dins: (p: { x: number; z: number }) => { x: number; z: number }; desperta: () => void; inici?: () => void }): Navega {
  type E = { x: number; y: number; z: number; d: number; az: number; inc: number }; const M: E = { x: 0, y: 0, z: 0, d: 100, az: 0, inc: 0.8 }, V: E = { ...M }, INC: [number, number] = [0.02, 1.45], a = new Vector3(), dir = new Vector3(), pf = new Vector3(); let dit = false, on = true, tau = 0.035, vx = 0, vz = 0, vk = 0, vg = 0, ancora: { x: number; y: number } | null = null, terra = 0;
  const posa = (e: E, k: PerspectiveCamera | { position: Vector3 }) => { const h = Math.sin(e.inc) * e.d; k.position.set(e.x + Math.sin(e.az) * h, e.y + Math.cos(e.inc) * e.d, e.z + Math.cos(e.az) * h); };
  /** Punt del pla y = `pla` que es veu en un píxel, amb la càmera a l'estat `e` */
  const punt = (e: E, x: number, y: number, pla: number, q: Vector3): Vector3 | null => { const w = el.clientWidth || 1, h = el.clientHeight || 1, t = Math.tan((c.fov * Math.PI) / 360), nx = ((x / w) * 2 - 1) * t * (w / h), ny = (1 - (y / h) * 2) * t, ci = Math.cos(e.inc), si = Math.sin(e.inc), ca = Math.cos(e.az), sa = Math.sin(e.az); posa(e, { position: pf }); // Base de la càmera: endavant, dreta i amunt
    dir.set(-sa * si + nx * ca - ny * sa * ci, -ci + ny * si, -ca * si - nx * sa - ny * ca * ci); if (dir.y > -0.045 * dir.length()) return null; const k = (pla - pf.y) / dir.y; if (k < 0 || k > 6000) return null; return q.copy(pf).addScaledVector(dir, k); };
  /** Alçada del terreny sota un píxel: uns quants passos n'hi ha prou */
  const altura = (e: E, x: number, y: number) => { let h = e.y; const q = new Vector3(); for (let i = 0; i < 4; i++) { const p = punt(e, x, y, h, q); if (!p) return e.y; h = o.alt(p); } return h; };
  const A = new Vector3(), B = new Vector3(), dins = () => { const q = o.dins(M); M.x = q.x; M.z = q.z; };
  /** Fa el canvi `f` i recol·loca el mapa perquè el punt que hi havia sota (x0, y0) quedi sota (x1, y1) */
  const fixa = (x0: number, y0: number, x1: number, y1: number, f?: () => void) => { const p = punt(M, x0, y0, terra, A); f?.(); if (!p) return; const q = punt(M, x1, y1, terra, B); if (!q) return; let dx = A.x - B.x, dz = A.z - B.z; const l = Math.hypot(dx, dz), mx = M.d * 0.6; if (l > mx) { dx *= mx / l; dz *= mx / l; } M.x += dx; M.z += dz; dins(); M.y = o.alt(M); };
  const lliga = escoltaGestos(el, {
    inici: () => { if (!on) return; o.inici?.(); dit = true; vx = vz = vk = vg = 0; tau = 0.03; Object.assign(M, V); terra = M.y; ancora = null; o.desperta(); },
    un: (dx, dy, x, y) => { if (!on) return; if (!ancora) { terra = altura(M, x - dx, y - dy); ancora = { x, y }; } fixa(x - dx, y - dy, x, y); o.desperta(); },
    dos: (g) => { if (!on) return; if (!ancora) { terra = altura(M, g.x, g.y); ancora = { x: g.x, y: g.y }; } if (g.incl) { M.inc = lim(M.inc - g.incl * 0.0062, INC[0], INC[1]); o.desperta(); return; } fixa(g.x - g.dx, g.y - g.dy, g.x, g.y, () => { M.d = lim(M.d / g.k, o.min, o.max); M.az += g.gir; }); o.desperta(); },
    fi: (v) => { if (!on) return; dit = false; ancora = null; if (v.x || v.y) { const w = el.clientWidth / 2, h = el.clientHeight * 0.55, p = punt(M, w, h, M.y, A), q = p && punt(M, w + v.x * 0.02, h + v.y * 0.02, M.y, B); if (p && q) { vx = (A.x - B.x) / 0.02; vz = (A.z - B.z) / 0.02; const l = Math.hypot(vx, vz), mx = M.d * 3.2; if (l > mx) { vx *= mx / l; vz *= mx / l; } } } vk = lim(v.k, -3, 3); vg = lim(v.gir, -4, 4); o.desperta(); },
    dobleToc: (x, y) => { if (!on) return; dit = false; tau = 0.11; Object.assign(M, V); terra = altura(M, x, y); fixa(x, y, x, y, () => { M.d = Math.max(o.min, M.d * 0.5); }); o.desperta(); },
    roda: (k, x, y) => { if (!on) return; o.inici?.(); tau = 0.07; terra = altura(M, x, y); fixa(x, y, x, y, () => { M.d = lim(M.d / k, o.min, o.max); }); o.desperta(); },
  }, { inclina: true });
  return {
    pas(dt) {
      if (!on) return false; if (!dit && (vx || vz || vk || vg)) { const f = Math.exp(-dt / INERCIA); M.x += vx * dt; M.z += vz * dt; M.d = lim(M.d * Math.exp(-vk * dt), o.min, o.max); M.az += vg * dt; dins(); M.y = o.alt(M); vx *= f; vz *= f; vk *= f; vg *= f; if (Math.hypot(vx, vz) < M.d * 0.012) vx = vz = 0; if (Math.abs(vk) < 0.02) vk = 0; if (Math.abs(vg) < 0.02) vg = 0; }
      const k = cap(dt, tau); V.x += (M.x - V.x) * k; V.z += (M.z - V.z) * k; V.d += (M.d - V.d) * k; V.az += (M.az - V.az) * k; V.inc += (M.inc - V.inc) * k; V.y += (M.y - V.y) * cap(dt, Math.max(tau, 0.12)); posa(V, c); c.position.y = Math.max(c.position.y, o.alt(c.position) + 1.8); c.lookAt(a.set(V.x, V.y, V.z));
      return dit || !!vx || !!vz || !!vk || !!vg || Math.hypot(M.x - V.x, M.y - V.y, M.z - V.z) > V.d * 3e-4 || Math.abs(M.d - V.d) > V.d * 3e-4 || Math.abs(M.az - V.az) > 3e-4 || Math.abs(M.inc - V.inc) > 3e-4;
    },
    agafa(mira) { vx = vz = vk = vg = 0; const p = c.position; if (!mira) { c.getWorldDirection(dir); let t = 40; for (let i = 0; i < 60; i++) { const h = p.y + dir.y * t - o.alt({ x: p.x + dir.x * t, z: p.z + dir.z * t }); if (h < 0.5) break; t += Math.max(2, h * 0.8); if (t > o.max) break; } mira = p.clone().addScaledVector(dir, lim(t, o.min, o.max)); } const dx = p.x - mira.x, dy = p.y - mira.y, dz = p.z - mira.z, d = Math.hypot(dx, dy, dz) || 1; Object.assign(M, { x: mira.x, y: mira.y, z: mira.z, d: lim(d, o.min, o.max), az: Math.hypot(dx, dz) < d * 0.02 ? Math.atan2(-c.matrixWorld.elements[4]!, -c.matrixWorld.elements[6]!) : Math.atan2(dx, dz), inc: lim(Math.acos(lim(dy / d, -1, 1)), INC[0], INC[1]) }); Object.assign(V, M); },
    tocant: () => dit, activa: (s) => { on = s; dit = false; vx = vz = vk = vg = 0; }, estat: () => ({ x: V.x, z: V.z, dist: V.d, az: V.az, incl: V.inc }), atura: lliga,
  };
}
