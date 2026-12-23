import * as T from 'three';
import { creaActor, type Actor, type Gest, type Opcions } from '../avatar/figura';
import { RUTINA } from '../avatar/swing';
import type { Pal, Punt, Ronda, TipusPal, Unitat } from '../tipus';
import { data, dist, nombre, plural, respectePar } from '../lib/format';
import { pla as enPla } from '../lib/geo';
import type { Acte } from '../lib/gravaVideo';
import { td, tr } from '../lib/i18n';
import { nomRecord, type RecordPersonal } from '../lib/records';
import { carregaArbres, carregaRelleu, liniaJoc, type Contorn } from '../lib/relleu';
import { gir, totals } from '../lib/ronda';
import { dadesFilm } from '../lib/videoRonda';
import { urlTessela } from '../ui/mapes-url';
import { creaAcabat, type Objectiu } from './acabat';
import type { Llum } from './cel';
import { creaForat, type EscenaForat } from './forat';
import { creaPrat, type EscenaPrat } from './prat';
import { creaTraces, tramsMarcats } from './traces';

type X = CanvasRenderingContext2D;
/** Mida de treball de la pel·lícula: 720 × 1280 dreta o 1280 × 720 apaïsada. `B` és quant puja el que va enganxat a baix. */
let VW = 720, VH = 1280, B = 0, DENS = 1;
type Extres = { metres: number | null; minuts: number | null };
const F = "ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, 'Segoe UI', Roboto, sans-serif", LLIMA = '#d7f56c', CREDIT = 'ICGC, CC BY 4.0 · © OpenStreetMap';
const lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), suau = (u: number) => { const v = lim(u); return v * v * (3 - 2 * v); }, surt = (u: number) => 1 - (1 - lim(u)) ** 4, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Text i capes: el mateix llenguatge a totes les escenes
function txt(x: X, s: string, px: number, py: number, mida: number, pes: number, color: string, al: CanvasTextAlign = 'left', max = VW - 96): number { let m = mida; x.font = `${pes} ${m}px ${F}`; while (x.measureText(s).width > max && m > 18) { m -= 2; x.font = `${pes} ${m}px ${F}`; } x.fillStyle = color; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillText(s, px, py); return x.measureText(s).width; }
/** El text puja des de darrere d'una línia invisible */
function revela(x: X, s: string, px: number, py: number, mida: number, pes: number, color: string, u: number, al: CanvasTextAlign = 'left', max = VW - 96) { const k = surt(u); if (k <= 0) return; x.save(); x.beginPath(); x.rect(0, py - mida * 1.05, VW, mida * 1.35); x.clip(); txt(x, s, px, py + (1 - k) * mida * 1.2, mida, pes, color, al, max); x.restore(); }
function ombres(x: X, dalt = 0.55, baix = 0.75) { let g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, `rgba(3,14,9,${dalt})`); g.addColorStop(1, 'rgba(3,14,9,0)'); x.fillStyle = g; x.fillRect(0, 0, VW, 420); g = x.createLinearGradient(0, VH - 620, 0, VH); g.addColorStop(0, 'rgba(3,14,9,0)'); g.addColorStop(1, `rgba(3,14,9,${baix})`); x.fillStyle = g; x.fillRect(0, VH - 620, VW, 620); }
const credit = (x: X) => txt(x, CREDIT, VW - 22, VH - 26, 17, 500, '#ffffff8c', 'right');

/** Metres de debò per a cada unitat del golfista: una mica més gran que una persona, perquè llueixi al paisatge */
const ESC = 0.082, EXPO: Record<Llum, number> = { mati: 2.2, dia: 1.4, tarda: 1.95, vespre: 1.6 };
/** L'escena on es roda: un forat de debò, o un prat si el camp encara no en té cap de situat. Porta la càmera, l'acabat i el golfista. */
type Plato = { e: EscenaForat | EscenaPrat; forat: EscenaForat | null; cv: HTMLCanvasElement; /** Direcció del cop, i punt de la bola */ dir: T.Vector3; bola: T.Vector3; mou: (x: X, o?: Partial<Objectiu>) => void; /** Mitjana de diversos instants: l'estela de les coses que van de pressa */ estela: (x: X, n: number, posa: (i: number) => void, o?: Partial<Objectiu>) => void; foto: (que: 'portada' | 'green' | 'aeria') => HTMLCanvasElement; /** Posa el golfista: a la bola a punt de picar, o dret on se li diu, mirant cap a un punt */ colloca: (a: Actor, on?: { p: T.Vector3; mira: T.Vector3 }) => void; llenca: () => void };
function munta(e: EscenaForat | EscenaPrat, forat: EscenaForat | null, cv: HTMLCanvasElement, W: number, H: number, lleuger: boolean): Plato {
  const ac = lleuger ? null : creaAcabat(e.r), OB: Objectiu = { focus: 200, obertura: 0 }, pinta = (o?: Partial<Objectiu>) => { if (omple.intensity) { const a = omple.target.position, c = e.cam.position, f = V(c.x - a.x, 0, c.z - a.z).normalize(); omple.position.copy(a).addScaledVector(f, 5).add(V(f.z * 2.4, 3, -f.x * 2.4)); } e.dibuixa(ac ? () => ac.dibuixa(e.s, e.cam, { ...OB, ...o }) : undefined); }, d = forat ? forat.dir * (Math.PI / 180) : Math.PI / 2, dir = V(Math.sin(d), 0, -Math.cos(d)), bola = V(0, e.altCam({ x: 0, z: 0 }), 0); let treu: (() => void) | null = null, sembrat = V(1e9);
  // Un reflector suau a prop de la càmera: omple l'ombra del golfista sense tocar el paisatge
  const omple = new T.SpotLight('#fff1dc', 0, 14, 0.5, 1, 1.2); e.s.add(omple, omple.target);
  return {
    e, forat, cv, dir, bola, mou: (x, o) => { pinta(o); x.drawImage(cv, 0, 0, W, H); },
    estela: (x, n, posa, o) => { x.save(); for (let i = 0; i < n; i++) { posa(i); pinta(o); x.globalAlpha = 1 / (i + 1); x.drawImage(cv, 0, 0, W, H); } x.restore(); },
    foto: (que) => { if (forat) forat.posaCam(forat.vista(que)); pinta(); const o = document.createElement('canvas'); o.width = W; o.height = H; o.getContext('2d')!.drawImage(cv, 0, 0, W, H); return o; },
    colloca(a, on) {
      const g = a.grup, s = g.scale.x < 0 ? -1 : 1; if (g.parent !== e.s) e.s.add(g); g.scale.set(s * ESC, ESC, ESC);
      if (on) { g.rotation.y = Math.atan2(on.mira.x - on.p.x, on.mira.z - on.p.z); g.position.set(on.p.x, e.altCam(on.p), on.p.z); if (a.bossa) { a.bossa.visible = true; a.bossa.position.set(8.4, 0, -2.2); } }
      else { g.rotation.y = Math.atan2(-dir.z, dir.x) + (s < 0 ? Math.PI : 0); const b = a.bola().multiplyScalar(ESC); b.x *= 1; b.y = 0; b.applyAxisAngle(V(0, 1, 0), g.rotation.y); g.position.copy(bola).sub(b); g.position.y = bola.y; if (a.bossa) a.bossa.visible = false; }
      g.updateMatrixWorld(true); omple.target.position.copy(g.position).y += 1.3; omple.intensity = 13; e.ombraA(g.position.clone().add(V(0, 0.8, 0)), 7); if (!lleuger && sembrat.distanceTo(g.position) > 2) { treu?.(); treu = e.gespa(g.position, 9, 60000); sembrat = g.position.clone(); }
    },
    llenca: () => { treu?.(); ac?.llenca(); e.llenca(); },
  };
}
async function plato(campId: string, f: { pos: NonNullable<ReturnType<typeof dadesFilm>['forats'][number]['pos']>; par: number }, contorns: Contorn[], llum: Llum, lleuger: boolean, W = VW, H = VH, dens = lleuger ? 0.75 : DENS, ambLinia = false): Promise<Plato | null> {
  const [relleu, arbres] = await Promise.all([carregaRelleu(campId), carregaArbres(campId)]); if (!relleu) return null;
  const cv = document.createElement('canvas'), e = creaForat(cv, { relleu, contorns, arbres, pos: f.pos, linia: liniaJoc(f.pos, contorns, f.par) }, () => {}, { llum, lleuger, ambLinia, ambHerba: false, verd: true });
  e.mida(W, H, dens); e.r.toneMappingExposure *= lleuger ? 1.35 : EXPO[llum]; if (!(await Promise.race([e.llest, new Promise<number>((ok) => setTimeout(() => ok(-1), 15000))]))) { e.llenca(); return null; }
  return munta(e, e, cv, W, H, lleuger);
}
function prat(llum: Llum, lleuger: boolean): Plato { const cv = document.createElement('canvas'), e = creaPrat(cv, { llum, lleuger }); e.mida(VW, VH, lleuger ? 0.75 : DENS); e.r.toneMappingExposure *= lleuger ? 1.3 : EXPO[llum] * 0.95; return munta(e, null, cv, VW, VH, lleuger); }

/** De tot Catalunya fins al camp, com una càmera que cau del cel */
function caiguda(centre: Punt): Acte['pinta'] & { prepara: () => Promise<void> } {
  const NIV = [{ z: 7, meu: true }, { z: 8, meu: true }, { z: 10, meu: true }, { z: 12, meu: false }, { z: 14, meu: false }, { z: 16, meu: false }], caps: { z: number; im: HTMLImageElement; x: number; y: number }[] = [], RAD = Math.PI / 180;
  const pos = (z: number) => ({ x: ((centre.lng + 180) / 360) * 2 ** z, y: ((1 - Math.asinh(Math.tan(centre.lat * RAD)) / Math.PI) / 2) * 2 ** z }), entra = (z: number) => (z === 7 ? -9 : z === 8 ? 7.6 : z + 0.25);
  const pinta = (x: X, t: number) => { const Z = 8.4 + 8.3 * suau(t / 3.3) ** 1.15; x.fillStyle = '#9fd3ee'; x.fillRect(0, 0, VW, VH); for (const { z } of NIV) { const a = lim((Z - entra(z)) / 0.6); if (a <= 0 || Z > z + 3.2) continue; const c = pos(z), m = 256 * 2 ** (Z - z); x.globalAlpha = a; for (const k of caps) if (k.z === z) x.drawImage(k.im, VW / 2 + (k.x - c.x) * m, VH / 2 + (k.y - c.y) * m, m + 1, m + 1); } x.globalAlpha = 1; };
  return Object.assign(pinta, { prepara: async () => {
    await Promise.race([new Promise((ok) => setTimeout(ok, 9000)), Promise.all(NIV.flatMap(({ z, meu }) => { const c = pos(z), m = 256 * 2 ** (Math.max(8.4, entra(z)) - z), w = VW / 2 / m, h = VH / 2 / m, l: Promise<void>[] = []; for (let i = Math.floor(c.x - w); i <= c.x + w; i++) for (let j = Math.floor(c.y - h); j <= c.y + h; j++) l.push(new Promise((ok) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { caps.push({ z, im, x: i, y: j }); ok(); }; im.onerror = () => ok(); im.src = meu ? `${import.meta.env.BASE_URL}mapa/${z}/${i}/${j}.webp` : urlTessela('orto', z, i, j); })); return l; }))]);
  } });
}

/** Punt del camp en metres de l'escena, des del tee */
const pla_ = (o: Punt, p: Punt) => { const q = enPla(o, p); return { x: q.e, z: -q.n }; };
export type Pelicula3D = { actes: Acte[]; amb3D: boolean };
/** Entrada i sortida toves: mai cap estrebada de càmera */
const llisca = (u: number) => { const v = lim(u); return v * v * v * (v * (6 * v - 15) + 10); };
/** Cada escena es fon amb l'última imatge de l'anterior, que encara és al llenç */
function encadena(actes: Acte[]): Acte[] {
  const T0 = 0.45; return actes.map((a, i) => { if (!i) return a; let abans: HTMLCanvasElement | null = null; return { ...a, pinta(x, t) {
    if (!abans) { const c = x.canvas; abans = document.createElement('canvas'); abans.width = c.width; abans.height = c.height; abans.getContext('2d')!.drawImage(c, 0, 0); }
    a.pinta(x, t); if (t < T0) { const u = suau(t / T0), z = 1 + 0.05 * u; x.save(); x.globalAlpha = 1 - u; x.drawImage(abans, (VW * (1 - z)) / 2, (VH * (1 - z)) / 2, VW * z, VH * z); x.restore(); }
  }, llenca: () => { abans = null; a.llenca?.(); } }; });
}
/** La pel·lícula de la ronda, de quinze segons com a màxim: arribada al camp, swing, els millors moments sobre el forat real i les xifres. */
export function cinema(r: Ronda, pals: Pal[], contorns: Contorn[], nous: RecordPersonal[], unitat: Unitat, op: Opcions, extres: Extres, o: { llum: Llum; lleuger: boolean; ample?: boolean; /** Píxels reals per cada un de treball */ dens?: number }): Pelicula3D {
  const ample = !!o.ample; [VW, VH] = ample ? [1280, 720] : [720, 1280]; B = VH - 1280; DENS = o.dens ?? 1;
  const jo = r.jugadors.find((j) => j.jo)!, tot = totals(r, jo), D = dadesFilm(r, pals, contorns, unitat), R = r.copia.recorregut, valen = D.moments.filter((m) => D.forats.some((f) => f.n === m.numero && f.tee && f.green));
  const moments = valen.slice(0, 2), forat = (n: number) => D.forats.find((f) => f.n === n && f.pos?.tee && f.pos.centre), primer = (moments[0] && forat(moments[0].numero)) ?? D.situats[0], segon = moments[1] && forat(moments[1].numero), amb3D = !!primer;
  let gol: Actor | null = null; const scene: { p: Plato | null; n: number } = { p: null, n: 0 }, actor = async () => { gol ??= await creaActor(op); }, gest = (g: Gest) => { gol!.gest(g); gol!.aplica(0.6); };
  const roda = async (f: NonNullable<typeof primer>) => { if (scene.n === f.n && scene.p) return; if (gol) gol.grup.removeFromParent(); scene.p?.llenca(); scene.p = null; scene.n = f.n; scene.p = await plato(r.campId, { pos: f.pos!, par: f.par }, contorns, o.llum, o.lleuger); if (!scene.p) throw new Error('sense 3D'); };
  const actes: Acte[] = [], sub = [td(R.nom), td(r.copia.tee.nom)].filter(Boolean).join(' · ');
  const titol = (x: X, t: number) => { const y0 = ample ? 1016 + B : 236; revela(x, "Riu's Golf", 48, y0 - 86, 30, 700, LLIMA, (t - 0.45) / 0.6); const l = parteix(x, r.copia.campNom, 78); l.forEach((s, i) => revela(x, s, 48, y0 + i * 84, 78, 800, '#fff', (t - 0.55 - i * 0.12) / 0.7)); revela(x, `${data(r.data)}${sub ? ` · ${sub}` : ''}`, 48, y0 + l.length * 84 - 24, 27, 550, '#e6f2ea', (t - 0.85) / 0.7); };
  /** Càmera al voltant del golfista: `gir` 0 és de cara i positiu cap al costat de la diana. `ample` són els metres d'alçada que es veuen */
  const pla = (p: Plato, gir: number, alçada: number, veu: number, mira = 1.05, cap = 0, fov = 30) => { const c = p.e.cam, g = gol!.grup.position, F = V(-p.dir.z, 0, p.dir.x), d = veu / 2 / Math.tan((fov * Math.PI) / 360), a = V().addScaledVector(F, Math.cos(gir)).addScaledVector(p.dir, Math.sin(gir)), obj = g.clone().addScaledVector(p.dir, cap).add(V(0, mira, 0)); c.fov = fov; c.updateProjectionMatrix(); c.position.copy(obj).addScaledVector(a, d); c.position.y = Math.max(g.y + alçada, p.e.altCam(c.position) + 0.35); c.lookAt(obj); return d; };

  // 1. Arribada: del cel fins darrere del golfista, que és al tee mirant el forat
  if (primer) {
    const TA = 3.6; let a: { ull: T.Vector3; mira: T.Vector3 }, b: typeof a, d1 = 6;
    actes.push({ dura: TA, prepara: async () => {
      await Promise.all([roda(primer), actor()]); const p = scene.p!, e = p.forat!, costat = V(-p.dir.z, 0, p.dir.x), on = p.bola.clone().addScaledVector(p.dir, -0.4); gest('repos'); p.colloca(gol!, { p: on, mira: on.clone().addScaledVector(p.dir, 10).addScaledVector(costat, 1.5) }); e.cam.fov = 40; e.cam.updateProjectionMatrix();
      a = e.vista('aeria'); a.ull.y += e.llarg * 0.24; const lluny = p.dir.clone().multiplyScalar(60); lluny.y = e.altCam(lluny) + 1; const ull = on.clone().addScaledVector(p.dir, -6.4).addScaledVector(costat, ample ? -0.4 : -0.9); ull.y = Math.max(on.y, e.altCam(ull)) + 2.35; b = { ull, mira: V(on.x, on.y + 1.35, on.z).lerp(lluny, 0.12) }; if (ample) b.mira.addScaledVector(costat, -5.2); d1 = ull.distanceTo(on);
    }, pinta(x, t) {
      const p = scene.p!, e = p.forat!, u = llisca(t / (TA + 0.25)), g = (1 - u) * 0.6, q = a.ull.clone().sub(a.mira).applyAxisAngle(V(0, 1, 0), g).add(a.mira), ull = q.lerp(b.ull, u), baix = Math.exp(Math.log(Math.max(1, a.ull.y - b.ull.y)) * (1 - u)) - 1; ull.y = Math.max(b.ull.y + baix * (1 - u * 0.4), e.altCam(ull) + 2.2); e.temps.value = t; gol!.aplica(1 + t); e.posaCam({ ull, mira: a.mira.clone().lerp(b.mira, llisca(t / (TA * 0.82))) }); const dg = ull.distanceTo(gol!.grup.position); p.mou(x, { focus: Math.max(d1, dg), obertura: 0.55 * suau((30 - dg) / 24) });
      ombres(x, ample ? 0.2 : 0.62, ample ? 0.8 : 0.35); titol(x, t); credit(x);
    } });
  } else { const TA = 3.4, c = caiguda({ lat: r.copia.lat, lng: r.copia.lng }); actes.push({ dura: TA, prepara: async () => { await Promise.all([c.prepara(), actor()]); }, pinta(x, t) { c(x, t); ombres(x, 0.3, 0.85); titol(x, t); credit(x); } }); }

  // 2. Swing: a velocitat real, càmera lenta a l'impacte i la bola que surt. L'estela només on el pal va de pressa
  const TS = 3.2, rellotge = (t: number) => (t < 1.05 ? 0.62 + t * 0.98 : t < 1.95 ? 1.65 + (t - 1.05) * 0.24 : 1.866 + (t - 1.95) * 0.9);
  actes.push({ dura: TS, prepara: async () => { if (!scene.p) scene.p = prat(o.llum, o.lleuger); gest('swing'); scene.p.colloca(gol!); }, pinta(x, t) {
    const p = scene.p!, u = suau(t / TS), g = -0.62 + 0.72 * u, d = pla(p, g, 0.75 + 0.35 * u, (ample ? 3.5 : 4.5) - 0.65 * u, ample ? 1.08 : 1.0, (ample ? -0.5 : 0) + 0.32 * suau((t - 1.6) / 1.2)); p.e.temps.value = 6 + t; const s = rellotge(t) + RUTINA - 0.7, v = rellotge(t + 0.5 / 30) - rellotge(t), n = o.lleuger ? 1 : s > gol!.impacte() - 0.32 && s < gol!.impacte() + 0.42 ? (v > 0.012 ? 14 : 6) : 1;
    p.estela(x, n, (i) => gol!.aplica(s + (v * i) / n), { focus: d, obertura: 0.8 });
    ombres(x, 0.2, 0.75); revela(x, jo.nom, 48, 1128 + B, 62, 800, '#fff', (t - 0.4) / 0.6, 'left', ample ? 700 : 560); revela(x, plural(tot.jugats, tr`forat jugat`, tr`forats jugats`), 48, 1172 + B, 27, 600, LLIMA, (t - 0.55) / 0.6); if (p.forat) credit(x);
  } });

  // 3. Millors moments, volant sobre el forat de debò
  const dm = moments.length > 1 ? 2.35 : 3.3;
  moments.forEach((m, i) => { const f = i ? segon! : primer!; let tra: ReturnType<typeof creaTraces> | null = null; actes.push({ dura: dm, prepara: async () => { if (gol) gol.grup.visible = false; await roda(f); const e = scene.p!.forat!; e.ombraA(null); e.cam.fov = 46; e.cam.updateProjectionMatrix(); tra = m.traços ? null : creaTraces(e, tramsMarcats(e, m.linies.map(([inici, final], k) => ({ inici: inici!, final: final!, pal: m.pals[k] ?? null })))); }, pinta(x, t) {
    const e = scene.p!.forat!, u = t / dm; e.temps.value = 4 + t; e.vola(0.08 + 0.88 * (0.35 * u + 0.65 * llisca(u))); tra?.posa(suau(lim(u * 1.22))); scene.p!.mou(x, { focus: 60, obertura: 0.12 }); ombres(x, 0.55, 0.3);
    revela(x, m.detall, 48, ample ? 92 : 158, 30, 650, LLIMA, (t - 0.25) / 0.5); revela(x, m.titol, 48, ample ? 190 : 262, 104, 850, '#fff', (t - 0.33) / 0.5); credit(x);
  }, llenca: () => { tra?.llenca(); tra = null; } }); });

  // 3b. Sense cap moment situat, la targeta forat a forat
  if (!moments.length && D.forats.length) { const TT = 3.1; actes.push({ dura: TT, pinta(x, t) {
    const p = scene.p!; gol!.aplica(gol!.dura() - 1.2 + t * 0.2); p.e.temps.value = 9 + t; pla(p, 0.1 + 0.12 * suau(t / TT), 1.1, ample ? 3 : 4, 1.1); p.mou(x, { focus: 1.6, obertura: 1 }); x.fillStyle = 'rgba(3,18,11,.6)'; x.fillRect(0, 0, VW, VH); const n = D.forats.length, u = lim((t - 0.15) / (TT - 1)), fets = Math.min(n, Math.ceil(u * n)), col = ample ? 9 : 3, w = ample ? 132 : 200, h = ample ? 170 : n > 9 ? 122 : 214, files = Math.ceil(n / col), y0 = VH / 2 - (files * h) / 2 + (ample ? 70 : 40);
    D.forats.forEach((f, k) => { const z = surt((u * n - k) / 1.2); if (z <= 0) return; const cx = VW / 2 + ((k % col) - (col - 1) / 2) * w, cy = y0 + (Math.floor(k / col) + 0.5) * h; x.save(); x.globalAlpha = z; x.translate(cx, cy + (1 - z) * 30); x.fillStyle = f.d !== null && f.d < 0 ? 'rgba(215,245,108,.2)' : 'rgba(255,255,255,.11)'; x.beginPath(); x.roundRect(-w / 2 + 8, -h / 2 + 7, w - 16, h - 14, 24); x.fill(); txt(x, String(f.n), -w / 2 + 28, -h / 2 + 42, 24, 650, '#cfe6d6'); txt(x, f.q.aixecada ? '–' : String(f.q.cops), 8, 24, 66, 800, f.d !== null && f.d < 0 ? LLIMA : '#fff', 'center'); x.restore(); });
    const l = D.forats.slice(0, fets), c = l.reduce((s, f) => s + (f.q.cops ?? 0), 0); txt(x, String(c), VW / 2, 196, 110, 850, '#fff', 'center'); if (p.forat) credit(x);
  } }); }

  // 4. Les xifres, amb el golfista dret al costat del green i el pal recolzat a terra
  const TF = Math.min(4.2, 15 - actes.reduce((s, a) => s + a.dura, 0)), xifres = dadesFinals(r, D, extres, unitat), hi = tot.jugats > tot.aixecades; let dF = 8, fons = V();
  actes.push({ dura: TF, prepara: async () => {
    const p = scene.p!, e = p.e; gol!.grup.visible = true; gest('repos'); let on = p.bola.clone(), cap = p.dir.clone();
    if (p.forat) { const l = p.forat.linia, q = pla_(l[0]!, l.at(-1)!), c = V(q.x, 0, q.z); cap = p.dir.clone(); on = c.clone().addScaledVector(cap, -4.6).add(V(-cap.z, 0, cap.x).multiplyScalar(-1.1)); }
    // La càmera mira cap al green: el golfista, de cara a la càmera, i la bandera al fons
    p.colloca(gol!, { p: on, mira: on.clone().addScaledVector(cap, -10).add(V(-cap.z, 0, cap.x).multiplyScalar(ample ? 1.5 : 2.6)) }); fons = cap; e.cam.fov = 30; e.cam.updateProjectionMatrix();
  }, pinta(x, t) {
    const p = scene.p!, e = p.e, c = e.cam, g = gol!.grup.position, costat = V(-fons.z, 0, fons.x), u = suau(t / TF), veu = (ample ? 3.0 : 5.0) - 0.22 * u; dF = veu / 2 / Math.tan((15 * Math.PI) / 180); gol!.aplica(2.6 + t); e.temps.value = 9 + t;
    // El golfista queda a la dreta i a baix; les xifres, a l'esquerra
    const dreta = ample ? -1.35 : -0.55, obj = g.clone().add(V(0, ample ? 1.12 : 1.75, 0)).addScaledVector(costat, dreta), a = fons.clone().multiplyScalar(-1).applyAxisAngle(V(0, 1, 0), 0.16 - 0.14 * u); c.position.copy(obj).addScaledVector(a, dF); c.position.y = Math.max(g.y + 1.25 + 0.15 * u, e.altCam(c.position) + 0.4); c.lookAt(obj); p.mou(x, { focus: dF, obertura: 0.85 });
    let k = x.createLinearGradient(0, 0, ample ? VW * 0.75 : VW * 0.95, 0); k.addColorStop(0, 'rgba(3,20,12,.78)'); k.addColorStop(0.6, 'rgba(3,20,12,.34)'); k.addColorStop(1, 'rgba(3,20,12,0)'); x.fillStyle = k; x.fillRect(0, 0, VW, VH); k = x.createLinearGradient(0, VH - 300, 0, VH); k.addColorStop(0, 'rgba(3,20,12,0)'); k.addColorStop(0.6, 'rgba(3,20,12,.82)'); x.fillStyle = k; x.fillRect(0, VH - 300, VW, 300);
    const v = surt(t / 1.1), amp = hi ? (txt(x, String(Math.round(tot.cops * v)), 44, ample ? 262 : 330, ample ? 200 : 250, 850, '#fff', 'left', 420), x.measureText(String(tot.cops)).width) : 0; if (hi) revela(x, respectePar(tot.respecte), 60 + amp, ample ? 258 : 326, 76, 850, LLIMA, (t - 0.35) / 0.5); revela(x, tr`Cops`, 52, ample ? 96 : 116, 30, 700, LLIMA, t / 0.5); revela(x, r.copia.campNom, 52, ample ? 308 : 378, 30, 650, '#e6f2ea', (t - 0.2) / 0.5);
    xifres.slice(0, ample ? 6 : 5).forEach(([b, q], i) => { const z = surt((t - 0.5 - i * 0.11) / 0.55); if (z <= 0) return; const y = ample ? 338 + Math.floor(i / 2) * 90 : 430 + i * 92; x.save(); x.globalAlpha = z; x.translate((z - 1) * 60 + (ample ? (i % 2) * 318 : 0), 0); x.fillStyle = 'rgba(255,255,255,.15)'; x.beginPath(); x.roundRect(48, y, 300, 80, 22); x.fill(); txt(x, q, 332, y + 50, 20, 600, '#e4f1e8', 'right', 262 - txt(x, b, 68, y + 52, 38, 800, '#fff', 'left', 130)); x.restore(); });
    // Tira de forats, i els rècords a sobre
    const n = D.forats.length, w = Math.min(ample ? 40 : 64, (VW - 96) / n), yt = ample ? VH - 82 : 1160; D.forats.forEach((f, i) => { const z = surt((t - 0.9 - i * 0.035) / 0.4); if (z <= 0) return; const cx = 48 + w * (i + 0.5); x.fillStyle = f.d === null ? '#6f8f7d' : f.d < 0 ? LLIMA : f.d === 0 ? '#ffffff' : f.d === 1 ? '#ffb99c' : '#ff8d6b'; const H = 12 + 13 * Math.min(4, Math.max(0, (f.d ?? 0) + 2)); x.beginPath(); x.roundRect(cx - w * 0.32, yt - H * z * (ample ? 0.55 : 1), w * 0.64, H * z * (ample ? 0.55 : 1), 5); x.fill(); if (w > 26) txt(x, String(f.n), cx, yt + 26 - (ample ? 8 : 0), 15, 600, '#cfe6d6', 'center'); });
    const q = nous[0]; if (q) { const z = surt((t - 1.3) / 0.5); if (z > 0) { x.save(); x.globalAlpha = z; x.fillStyle = LLIMA; x.beginPath(); x.roundRect(ample ? 480 : 48, ample ? 84 : 910, 400, 56, 28); x.fill(); txt(x, tr`Rècord: ${nomRecord(q.id).toLowerCase()}`, ample ? 680 : 248, ample ? 121 : 947, 25, 750, '#0b3d25', 'center', 360); x.restore(); } }
    if (!ample) txt(x, "Riu's Golf", 48, VH - 26, 21, 700, LLIMA); if (p.forat) credit(x);
  }, llenca: () => { gol?.grup.removeFromParent(); gol?.llenca(); gol = null; scene.p?.llenca(); scene.p = null; } });
  return { actes: encadena(actes), amb3D };
}
function parteix(x: X, s: string, mida: number): string[] { x.font = `800 ${mida}px ${F}`; const o: string[] = []; for (const p of s.split(' ')) { const a = o.at(-1); if (a !== undefined && x.measureText(`${a} ${p}`).width < VW - 96) o[o.length - 1] = `${a} ${p}`; else o.push(p); } return o.length > 3 ? [...o.slice(0, 2), o.slice(2).join(' ')] : o; }

/** Només les xifres que se saben de debò: el que no s'ha apuntat no surt */
export function dadesFinals(r: Ronda, D: ReturnType<typeof dadesFilm>, extres: Extres, unitat: Unitat): [string, string][] {
  const jo = r.jugadors.find((j) => j.jo)!, tot = totals(r, jo), l: [string, string][] = [], n = (f: (d: number) => boolean) => D.forats.filter((k) => k.d !== null && k.q.cops !== null && f(k.d)).length, birdies = n((d) => d < 0), pars = n((d) => d === 0);
  if (birdies) l.push([String(birdies), tr`Birdies o millor`]); if (pars) l.push([String(pars), tr`Pars`]); l.push([String(tot.punts), tr`Punts`]);
  if (D.llarg !== null) l.push([dist(D.llarg, unitat), tr`Cop més llarg`]);
  const g = D.forats.map((f) => gir(f.q, f.par)).filter((v): v is boolean => v !== null); if (g.length >= D.forats.length * 0.8 && g.length) l.push([`${g.filter(Boolean).length}/${g.length}`, tr`Greens en regulació`]);
  const p = D.forats.filter((f) => f.q.putts !== null); if (p.length === D.forats.length && p.length) l.push([String(p.reduce((s, f) => s + f.q.putts!, 0)), tr`Putts`]);
  if (extres.metres !== null && extres.metres > 300) l.push([`${nombre(extres.metres / 1000, 1)} km`, tr`A peu`]); return l;
}

/** Una foto fixa d'un forat jugat, amb els cops marcats, per posar-hi les xifres a sobre. Null si el camp no té relleu o el telèfon no pot. */
export async function fotoForat(campId: string, f: { pos: NonNullable<ReturnType<typeof dadesFilm>['forats'][number]['pos']>; par: number }, cops: { inici: Punt; final: Punt; pal: TipusPal | null }[], contorns: Contorn[], W: number, H: number, vista: 'aeria' | 'portada', o: { llum: Llum; lleuger: boolean }): Promise<HTMLCanvasElement | null> {
  const p = await plato(campId, f, contorns, o.llum, o.lleuger, W, H, 1, !cops.length).catch(() => null); if (!p) return null;
  const t = cops.length ? creaTraces(p.forat!, tramsMarcats(p.forat!, cops)) : null; try { p.forat!.posaCam(p.forat!.vista(vista)); t?.posa(1); return p.foto(vista); } finally { t?.llenca(); p.llenca(); }
}
