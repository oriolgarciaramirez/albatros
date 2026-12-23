import * as T from 'three';
import { creaFigura, type FiguraViva, type Opcions } from '../avatar/figura';
import { RUTINA } from '../avatar/swing';
import type { Pal, Punt, Ronda, Unitat } from '../tipus';
import { data, dist, nombre, plural, respectePar } from '../lib/format';
import { pla } from '../lib/geo';
import type { Acte } from '../lib/gravaVideo';
import { td, tr } from '../lib/i18n';
import { nomRecord, type RecordPersonal } from '../lib/records';
import { carregaArbres, carregaRelleu, liniaJoc, type Contorn } from '../lib/relleu';
import { gir, totals } from '../lib/ronda';
import { dadesFilm, VH, VW, type Moment } from '../lib/videoRonda';
import { urlTessela } from '../ui/mapes-url';
import type { Llum } from './cel';
import { creaForat, type EscenaForat } from './forat';

type X = CanvasRenderingContext2D;
type Extres = { metres: number | null; minuts: number | null };
const F = "ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, 'Segoe UI', Roboto, sans-serif", LLIMA = '#d7f56c', CREDIT = 'ICGC, CC BY 4.0 · © OpenStreetMap';
const lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), suau = (u: number) => { const v = lim(u); return v * v * (3 - 2 * v); }, surt = (u: number) => 1 - (1 - lim(u)) ** 4, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Text i capes: el mateix llenguatge a totes les escenes
function txt(x: X, s: string, px: number, py: number, mida: number, pes: number, color: string, al: CanvasTextAlign = 'left', max = VW - 96): number { let m = mida; x.font = `${pes} ${m}px ${F}`; while (x.measureText(s).width > max && m > 18) { m -= 2; x.font = `${pes} ${m}px ${F}`; } x.fillStyle = color; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillText(s, px, py); return x.measureText(s).width; }
/** El text puja des de darrere d'una línia invisible */
function revela(x: X, s: string, px: number, py: number, mida: number, pes: number, color: string, u: number, al: CanvasTextAlign = 'left', max = VW - 96) { const k = surt(u); if (k <= 0) return; x.save(); x.beginPath(); x.rect(0, py - mida * 1.05, VW, mida * 1.35); x.clip(); txt(x, s, px, py + (1 - k) * mida * 1.2, mida, pes, color, al, max); x.restore(); }
function ombres(x: X, dalt = 0.55, baix = 0.75) { let g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, `rgba(3,14,9,${dalt})`); g.addColorStop(1, 'rgba(3,14,9,0)'); x.fillStyle = g; x.fillRect(0, 0, VW, 420); g = x.createLinearGradient(0, VH - 620, 0, VH); g.addColorStop(0, 'rgba(3,14,9,0)'); g.addColorStop(1, `rgba(3,14,9,${baix})`); x.fillStyle = g; x.fillRect(0, VH - 620, VW, 620); }
const barres = (x: X, u: number) => { const h = 62 * surt(u); x.fillStyle = '#000'; x.fillRect(0, 0, VW, h); x.fillRect(0, VH - h, VW, h); };
const llampec = (x: X, a: number) => { if (a <= 0) return; x.fillStyle = `rgba(255,255,255,${Math.min(1, a)})`; x.fillRect(0, 0, VW, VH); };
/** Entrada i sortida de cada escena */
const fosa = (x: X, t: number, dura: number) => { llampec(x, 0.85 * (1 - t / 0.14)); const f = (t - (dura - 0.12)) / 0.12; if (f > 0) { x.fillStyle = `rgba(2,10,6,${lim(f) * 0.9})`; x.fillRect(0, 0, VW, VH); } };
const credit = (x: X) => txt(x, CREDIT, VW - 22, VH - 76, 17, 500, '#ffffff8c', 'right');
/** Turons de fons per als camps que encara no tenen cap forat situat */
function turons(x: X, t: number) { let g = x.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#f3b46a'); g.addColorStop(0.32, '#f0d6a4'); g.addColorStop(0.5, '#9cc0a0'); g.addColorStop(1, '#0a3b24'); x.fillStyle = g; x.fillRect(0, 0, VW, VH); g = x.createRadialGradient(500, 430, 10, 500, 430, 420); g.addColorStop(0, '#fff6dcf0'); g.addColorStop(0.12, '#ffefc6b0'); g.addColorStop(1, '#ffefc600'); x.fillStyle = g; x.fillRect(0, 0, VW, VH); for (const [k, y, a, c] of [[0, 610, 46, '#6f9f86'], [1, 690, 38, '#3f7f5c'], [2, 800, 54, '#1f6a41'], [3, 960, 40, '#0f4f2e']] as const) { x.fillStyle = c; x.beginPath(); x.moveTo(0, VH); for (let i = 0; i <= VW; i += 16) x.lineTo(i, y + a * Math.sin(i / (150 - k * 14) + k * 1.9 + t * 0.05 * (k + 1)) + a * 0.4 * Math.sin(i / 61 + k)); x.lineTo(VW, VH); x.fill(); } }

/** El golfista, sobre fons transparent. Es crea un sol cop i surt a dues escenes. */
function actor(op: Opcions) {
  let cv!: HTMLCanvasElement, f: FiguraViva | null = null, gestAra = '';
  return {
    async prepara() { if (f) return; cv = document.createElement('canvas'); cv.width = VW; cv.height = VH; f = await creaFigura(cv, { ...op, ambBossa: false }).catch(() => null); f?.mida(VW, VH, 1); },
    /** `gira`: angle de la càmera al voltant; `zoom`: més a prop; `dx`, `dy`: on queda dins de la pantalla */
    pinta(x: X, gest: 'swing' | 'celebra', t: number, gira: number, zoom: number, dx = 0, dy = 0) {
      if (!f) return; if (gestAra !== gest) { f.gest(gest); f.pinta(0.6); gestAra = gest; }
      f.enquadra('sol', VW / VH); const c = f.camera, d = c.position.clone().sub(f.centre).multiplyScalar(1 / zoom); d.applyAxisAngle(V(0, 1, 0), gira); c.position.copy(f.centre).add(d); c.lookAt(f.centre); f.pinta(gest === 'swing' ? t + RUTINA - 0.7 : t); x.drawImage(cv, dx, dy);
    },
    llenca() { f?.llenca(); f = null; },
  };
}

/** Un forat de debò en 3D, amb la traça dels cops marcats */
type Plato = { e: EscenaForat; cv: HTMLCanvasElement; foto: (que: 'portada' | 'green' | 'aeria') => HTMLCanvasElement; mou: (x: X) => void; llenca: () => void };
async function plato(campId: string, f: { pos: NonNullable<ReturnType<typeof dadesFilm>['forats'][number]['pos']>; par: number }, contorns: Contorn[], llum: Llum, lleuger: boolean, W = VW, H = VH, dens = lleuger ? 0.75 : 1, ambLinia = false): Promise<Plato | null> {
  const [relleu, arbres] = await Promise.all([carregaRelleu(campId), carregaArbres(campId)]); if (!relleu) return null;
  const cv = document.createElement('canvas'), e = creaForat(cv, { relleu, contorns, arbres, pos: f.pos, linia: liniaJoc(f.pos, contorns, f.par) }, () => {}, { llum, lleuger, ambLinia, ambHerba: true, verd: true });
  e.mida(W, H, dens); e.r.toneMappingExposure *= 1.35; if (!(await Promise.race([e.llest, new Promise<number>((ok) => setTimeout(() => ok(-1), 15000))]))) { e.llenca(); return null; }
  const mou = (x: X) => { e.dibuixa(); x.drawImage(cv, 0, 0, W, H); };
  return { e, cv, mou, llenca: () => e.llenca(), foto: (que) => { e.posaCam(e.vista(que)); e.dibuixa(); const o = document.createElement('canvas'); o.width = W; o.height = H; o.getContext('2d')!.drawImage(cv, 0, 0, W, H); return o; } };
}
const desenfoca = (c: HTMLCanvasElement, k = 5) => { const p = document.createElement('canvas'); p.width = VW / k; p.height = VH / k; const x = p.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, p.width, p.height); return p; };
const alaVista = (x: X, c: HTMLCanvasElement, z: number, dy = 0) => { x.imageSmoothingQuality = 'high'; x.drawImage(c, (VW * (1 - z)) / 2, (VH * (1 - z)) / 2 + dy, VW * z, VH * z); };

/** Les traces dels cops, com cintes de llum que creixen. L'alçada del vol és dibuixada: del cop només se sap d'on surt i on arriba. */
function traces(e: EscenaForat, m: Pick<Moment, 'linies'>) {
  const o = e.linia[0]!, loc = (p: Punt) => { const q = pla(o, p); return V(q.e, 0, -q.n); }, l = m.linies.map(([a, b]) => { const A = loc(a!), B = loc(b!), D = A.distanceTo(B); return { A, B, D, h: D < 25 ? D * 0.05 : lim(D * 0.17, 5, 32) }; }).filter((q) => q.D > 2), tot = l.reduce((s, q) => s + q.D, 0) || 1;
  const mat = new T.MeshBasicMaterial({ color: LLIMA, fog: false, transparent: true, opacity: 0.95, toneMapped: false });
  // Gruix constant a la pantalla: ni una canonada a prop ni un fil a lluny
  mat.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat lluny = -(modelViewMatrix * vec4(position, 1.)).z; transformed += normal * (clamp(lluny * .0036, .02, 1.4) - .42);'); };
  const bola = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshBasicMaterial({ color: '#ffffff', fog: false, toneMapped: false })), g = new T.Group(); g.add(bola);
  const cossos = l.map((q) => { const c = new T.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => { const u = i / 32, p = q.A.clone().lerp(q.B, u); p.y = Math.max(e.altCam(p), e.altCam(q.A) * (1 - u) + e.altCam(q.B) * u) + 0.6 + 4 * q.h * u * (1 - u); return p; })), G = new T.TubeGeometry(c, 90, 0.42, 6), x = new T.Mesh(G, mat); x.frustumCulled = false; g.add(x); return { c, G, x, n: G.index!.count, D: q.D }; });
  e.s.add(g);
  return {
    posa(u: number) { let r = u * tot; bola.visible = cossos.length > 0; for (const c of cossos) { const v = lim(r / c.D); c.x.visible = v > 0; c.G.setDrawRange(0, Math.floor((c.n * v) / 36) * 36); if (r > 0) bola.position.copy(c.c.getPointAt(v)); r -= c.D; } bola.scale.setScalar(lim(e.cam.position.distanceTo(bola.position) / 150, 0.12, 1.5)); },
    llenca() { e.s.remove(g); cossos.forEach((c) => c.G.dispose()); bola.geometry.dispose(); (bola.material as T.Material).dispose(); mat.dispose(); },
  };
}

/** De tot Catalunya fins al camp, com una càmera que cau del cel */
function caiguda(centre: Punt): Acte['pinta'] & { prepara: () => Promise<void> } {
  const NIV = [{ z: 7, meu: true }, { z: 8, meu: true }, { z: 10, meu: true }, { z: 12, meu: false }, { z: 14, meu: false }, { z: 16, meu: false }], caps: { z: number; im: HTMLImageElement; x: number; y: number }[] = [], RAD = Math.PI / 180;
  const pos = (z: number) => ({ x: ((centre.lng + 180) / 360) * 2 ** z, y: ((1 - Math.asinh(Math.tan(centre.lat * RAD)) / Math.PI) / 2) * 2 ** z }), entra = (z: number) => (z === 7 ? -9 : z === 8 ? 7.6 : z + 0.25);
  const pinta = (x: X, t: number) => { const Z = 8.4 + 8.3 * suau(t / 3.3) ** 1.15; x.fillStyle = '#9fd3ee'; x.fillRect(0, 0, VW, VH); for (const { z } of NIV) { const a = lim((Z - entra(z)) / 0.6); if (a <= 0 || Z > z + 3.2) continue; const c = pos(z), m = 256 * 2 ** (Z - z); x.globalAlpha = a; for (const k of caps) if (k.z === z) x.drawImage(k.im, VW / 2 + (k.x - c.x) * m, VH / 2 + (k.y - c.y) * m, m + 1, m + 1); } x.globalAlpha = 1; };
  return Object.assign(pinta, { prepara: async () => {
    await Promise.race([new Promise((ok) => setTimeout(ok, 9000)), Promise.all(NIV.flatMap(({ z, meu }) => { const c = pos(z), m = 256 * 2 ** (Math.max(8.4, entra(z)) - z), w = VW / 2 / m, h = VH / 2 / m, l: Promise<void>[] = []; for (let i = Math.floor(c.x - w); i <= c.x + w; i++) for (let j = Math.floor(c.y - h); j <= c.y + h; j++) l.push(new Promise((ok) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { caps.push({ z, im, x: i, y: j }); ok(); }; im.onerror = () => ok(); im.src = meu ? `${import.meta.env.BASE_URL}mapa/${z}/${i}/${j}.webp` : urlTessela('orto', z, i, j); })); return l; }))]);
  } });
}

export type Pelicula3D = { actes: Acte[]; amb3D: boolean };
/** La pel·lícula de la ronda, de quinze segons com a màxim: arribada al camp, swing, els millors moments sobre el forat real i les xifres. */
export function cinema(r: Ronda, pals: Pal[], contorns: Contorn[], nous: RecordPersonal[], unitat: Unitat, op: Opcions, extres: Extres, o: { llum: Llum; lleuger: boolean }): Pelicula3D {
  const jo = r.jugadors.find((j) => j.jo)!, tot = totals(r, jo), D = dadesFilm(r, pals, contorns, unitat), R = r.copia.recorregut, valen = D.moments.filter((m) => D.forats.some((f) => f.n === m.numero && f.tee && f.green));
  const moments = valen.slice(0, 2), forat = (n: number) => D.forats.find((f) => f.n === n && f.pos?.tee && f.pos.centre), primer = (moments[0] && forat(moments[0].numero)) ?? D.situats[0], segon = moments[1] && forat(moments[1].numero), amb3D = !!primer;
  const gol = actor(op), scene: { p: Plato | null; n: number } = { p: null, n: 0 };
  const munta = async (f: NonNullable<typeof primer>) => { if (scene.n === f.n && scene.p) return; scene.p?.llenca(); scene.p = null; scene.n = f.n; scene.p = await plato(r.campId, { pos: f.pos!, par: f.par }, contorns, o.llum, o.lleuger); if (!scene.p) throw new Error('sense 3D'); };
  const actes: Acte[] = [], sub = [td(R.nom), td(r.copia.tee.nom)].filter(Boolean).join(' · ');
  const titol = (x: X, t: number) => { revela(x, "Riu's Golf", 48, 930, 30, 700, LLIMA, (t - 0.45) / 0.6); const l = parteix(x, r.copia.campNom, 78); l.forEach((s, i) => revela(x, s, 48, 1016 + i * 84, 78, 800, '#fff', (t - 0.55 - i * 0.12) / 0.7)); revela(x, `${data(r.data)}${sub ? ` · ${sub}` : ''}`, 48, 1016 + l.length * 84 - 24, 27, 550, '#e6f2ea', (t - 0.85) / 0.7); };

  // 1. Arribada
  if (primer) {
    let a: ReturnType<EscenaForat['vista']>, b: typeof a;
    actes.push({ dura: 3.3, prepara: async () => { await Promise.all([munta(primer), gol.prepara()]); const e = scene.p!.e; a = e.vista('aeria'); b = e.vista('portada'); a.ull.y += e.llarg * 0.28; }, pinta(x, t) {
      const e = scene.p!.e, u = suau(t / 3.25) ** 1.1, g = (1 - u) * 0.55, d = a.ull.clone().sub(a.mira).applyAxisAngle(V(0, 1, 0), g).add(a.mira); e.temps.value = t; e.posaCam({ ull: d.lerp(b.ull, u), mira: a.mira.clone().lerp(b.mira, u) }); scene.p!.mou(x);
      ombres(x, 0.35, 0.85); titol(x, t); barres(x, t / 0.6); credit(x); fosa(x, t, 3.3);
    } });
  } else { const c = caiguda({ lat: r.copia.lat, lng: r.copia.lng }); actes.push({ dura: 3.5, prepara: async () => { await Promise.all([c.prepara(), gol.prepara()]); }, pinta(x, t) { c(x, t); ombres(x, 0.3, 0.85); titol(x, t); barres(x, t / 0.6); credit(x); fosa(x, t, 3.5); } }); }

  // 2. Swing: a velocitat real, càmera lenta a l'impacte i la bola que surt
  let fons: HTMLCanvasElement | null = null; const IMP = 1.75, rellotge = (t: number) => (t < 1.05 ? 0.62 + t * 0.98 : t < 1.85 ? 1.65 + (t - 1.05) * 0.24 : 1.842 + (t - 1.85) * 1.0);
  actes.push({ dura: 2.9, prepara: async () => { fons = scene.p ? desenfoca(scene.p.foto('portada'), 3) : null; }, pinta(x, t) {
    const z = 1.06 + 0.05 * t; if (fons) alaVista(x, fons, z, 10); else turons(x, t); ombres(x, 0.25, 0.8); gol.pinta(x, 'swing', rellotge(t), -0.32 + 0.2 * t, 0.84 + 0.07 * suau(t / 2.9), 0, -70);
    const q = (t - IMP) / 0.3; if (q > 0) { x.save(); x.lineCap = 'round'; for (let k = 0; k < 14; k++) { const v = lim(q * 1.5 - k * 0.04); x.strokeStyle = `rgba(215,245,108,${0.5 * (1 - k / 14) * lim(2.4 - q)})`; x.lineWidth = 9 - k * 0.5; const a = { x: 372 + 420 * v ** 1.1, y: 1000 - 860 * v }, b = { x: 372 + 420 * Math.max(0, v - 0.09) ** 1.1, y: 1000 - 860 * Math.max(0, v - 0.09) }; x.beginPath(); x.moveTo(b.x, b.y); x.lineTo(a.x, a.y); x.stroke(); } x.restore(); llampec(x, 0.42 * (1 - (t - IMP) / 0.12)); }
    revela(x, jo.nom, 48, 1128, 62, 800, '#fff', (t - 0.3) / 0.6, 'left', 460); revela(x, plural(tot.jugats, tr`forat jugat`, tr`forats jugats`), 48, 1172, 27, 600, LLIMA, (t - 0.45) / 0.6); barres(x, 1); if (fons) credit(x); fosa(x, t, 2.9);
  } });

  // 3. Millors moments, volant sobre el forat de debò
  const dm = moments.length > 1 ? 2.35 : 3.1;
  moments.forEach((m, i) => { const f = i ? segon! : primer!; let tra: ReturnType<typeof traces> | null = null; actes.push({ dura: dm, prepara: async () => { await munta(f); tra = m.traços ? null : traces(scene.p!.e, m); }, pinta(x, t) {
    const e = scene.p!.e, u = t / dm; e.temps.value = 4 + t; e.vola(0.1 + 0.86 * suau(u * 0.94 + 0.03)); tra?.posa(suau(lim(u * 1.28))); scene.p!.mou(x); ombres(x, 0.6, 0.35);
    revela(x, m.detall, 48, 158, 30, 650, LLIMA, (t - 0.1) / 0.5); revela(x, m.titol, 48, 262, 104, 850, '#fff', (t - 0.18) / 0.5); barres(x, 1); credit(x); fosa(x, t, dm);
  }, llenca: () => { tra?.llenca(); tra = null; } }); });

  // 3b. Sense cap moment situat, la targeta forat a forat
  if (!moments.length && D.forats.length) { const TT = 3.1; actes.push({ dura: TT, pinta(x, t) {
    if (fons) alaVista(x, fons, 1.14 + 0.02 * t); else turons(x, 3 + t); x.fillStyle = 'rgba(3,18,11,.66)'; x.fillRect(0, 0, VW, VH); const n = D.forats.length, u = lim((t - 0.15) / (TT - 1)), fets = Math.min(n, Math.ceil(u * n)), col = 3, w = 200, h = n > 9 ? 122 : 214, files = Math.ceil(n / col), y0 = 640 - (files * h) / 2 + 40;
    D.forats.forEach((f, k) => { const z = surt((u * n - k) / 1.2); if (z <= 0) return; const cx = VW / 2 + ((k % col) - 1) * w, cy = y0 + (Math.floor(k / col) + 0.5) * h; x.save(); x.globalAlpha = z; x.translate(cx, cy + (1 - z) * 30); x.fillStyle = f.d !== null && f.d < 0 ? 'rgba(215,245,108,.2)' : 'rgba(255,255,255,.11)'; x.beginPath(); x.roundRect(-w / 2 + 8, -h / 2 + 7, w - 16, h - 14, 24); x.fill(); txt(x, String(f.n), -w / 2 + 28, -h / 2 + 42, 24, 650, '#cfe6d6'); txt(x, f.q.aixecada ? '–' : String(f.q.cops), 8, 24, 66, 800, f.d !== null && f.d < 0 ? LLIMA : '#fff', 'center'); x.restore(); });
    const l = D.forats.slice(0, fets), c = l.reduce((s, f) => s + (f.q.cops ?? 0), 0); txt(x, String(c), VW / 2, 196, 110, 850, '#fff', 'center'); barres(x, 1); fosa(x, t, TT);
  } }); }

  // 4. Les xifres
  const TF = Math.min(4.2, 15 - actes.reduce((s, a) => s + a.dura, 0)), xifres = dadesFinals(r, D, extres, unitat), hi = tot.jugats > tot.aixecades; let final: HTMLCanvasElement | null = null;
  actes.push({ dura: TF, prepara: async () => { final = scene.p ? desenfoca(scene.p.foto('green'), 2) : null; scene.p?.llenca(); scene.p = null; }, pinta(x, t) {
    if (final) alaVista(x, final, 1.14 - 0.02 * t, 0); else turons(x, 6 + t); x.fillStyle = 'rgba(3,20,12,.4)'; x.fillRect(0, 0, VW, VH); ombres(x, 0.45, 0.6);
    gol.pinta(x, 'celebra', 0.12 + t * 0.8, 0.12 - 0.05 * t, 0.86, 178, 190); const g = x.createLinearGradient(0, VH - 330, 0, VH); g.addColorStop(0, 'rgba(3,20,12,0)'); g.addColorStop(0.6, 'rgba(3,20,12,.92)'); x.fillStyle = g; x.fillRect(0, VH - 330, VW, 330);
    const v = surt(t / 1.1), amp = hi ? (txt(x, String(Math.round(tot.cops * v)), 44, 330, 250, 850, '#fff', 'left', 420), x.measureText(String(tot.cops)).width) : 0; if (hi) revela(x, respectePar(tot.respecte), 60 + amp, 326, 76, 850, LLIMA, (t - 0.35) / 0.5); revela(x, tr`Cops`, 52, 116, 30, 700, LLIMA, t / 0.5); revela(x, r.copia.campNom, 52, 378, 30, 650, '#e6f2ea', (t - 0.2) / 0.5);
    xifres.slice(0, 6).forEach(([b, c], i) => { const z = surt((t - 0.5 - i * 0.11) / 0.55); if (z <= 0) return; const y = 440 + i * 92; x.save(); x.globalAlpha = z; x.translate((z - 1) * 60, 0); x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.roundRect(48, y, 340, 80, 22); x.fill(); txt(x, c, 370, y + 50, 21, 600, '#dcebe1', 'right', 300 - txt(x, b, 70, y + 52, 40, 800, '#fff', 'left', 140)); x.restore(); });
    // Tira de forats, i els rècords a sobre
    const n = D.forats.length, w = Math.min(64, (VW - 96) / n); D.forats.forEach((f, i) => { const z = surt((t - 0.9 - i * 0.035) / 0.4); if (z <= 0) return; const cx = 48 + w * (i + 0.5); x.fillStyle = f.d === null ? '#6f8f7d' : f.d < 0 ? LLIMA : f.d === 0 ? '#ffffff' : f.d === 1 ? '#ffb99c' : '#ff8d6b'; const H = 12 + 13 * Math.min(4, Math.max(0, (f.d ?? 0) + 2)); x.beginPath(); x.roundRect(cx - w * 0.32, 1150 - H * z, w * 0.64, H * z, 5); x.fill(); if (w > 26) txt(x, String(f.n), cx, 1176, 15, 600, '#cfe6d6', 'center'); });
    const q = nous[0]; if (q) { const z = surt((t - 1.3) / 0.5); if (z > 0) { x.save(); x.globalAlpha = z; x.fillStyle = LLIMA; x.beginPath(); x.roundRect(48, 1016, 400, 56, 28); x.fill(); txt(x, tr`Rècord: ${nomRecord(q.id).toLowerCase()}`, 248, 1053, 25, 750, '#0b3d25', 'center', 360); x.restore(); } }
    barres(x, 1); txt(x, "Riu's Golf", 48, VH - 76, 21, 700, LLIMA); if (final) credit(x); llampec(x, 0.85 * (1 - t / 0.14));
  }, llenca: () => { gol.llenca(); } });
  return { actes, amb3D };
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
export async function fotoForat(campId: string, f: { pos: NonNullable<ReturnType<typeof dadesFilm>['forats'][number]['pos']>; par: number }, cops: Punt[][], contorns: Contorn[], W: number, H: number, vista: 'aeria' | 'portada', o: { llum: Llum; lleuger: boolean }): Promise<HTMLCanvasElement | null> {
  const p = await plato(campId, f, contorns, o.llum, o.lleuger, W, H, 1, !cops.length).catch(() => null); if (!p) return null;
  const t = cops.length ? traces(p.e, { linies: cops }) : null; try { p.e.posaCam(p.e.vista(vista)); t?.posa(1); return p.foto(vista); } finally { t?.llenca(); p.llenca(); }
}
