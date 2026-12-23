import type { Pal, Punt, Ronda, Unitat } from '../tipus';
import { activitat, horesMinuts, type Rastre } from './activitat';
import { data, nombre, plural, respectePar } from './format';
import { pla } from './geo';
import { tr } from './i18n';
import type { Contorn } from './relleu';
import { totals } from './ronda';
import { dadesFilm } from './videoRonda';

/** Imatges per compartir una ronda. Tot el que hi surt ve de la targeta, del camí fet i dels cops marcats: el que no hi és, no es pinta. */
export type Plantilla = 'minimalista' | 'estadistiques' | 'recorregut' | 'aeria' | 'forat3d';
export type Format = '9:16' | '4:5' | '1:1' | '16:9';
export const MIDES: Record<Format, [number, number]> = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };
export const CLAUS = ['camp', 'data', 'resultat', 'cops', 'forats', 'detall', 'distancia', 'durada'] as const;
export type Clau = (typeof CLAUS)[number];
export type Mostra = Record<Clau, boolean>;
export const NOM_CLAU = (k: Clau) => ({ camp: tr`Nom del camp`, data: tr`Data`, resultat: tr`Respecte al par`, cops: tr`Cops`, forats: tr`Forats jugats`, detall: tr`Birdies, pars i bogeys`, distancia: tr`Distància`, durada: tr`Durada` })[k];
const tot = (l: Clau[]): Mostra => Object.fromEntries(CLAUS.map((k) => [k, l.includes(k)])) as Mostra;
export const MOSTRA: Record<Plantilla, Mostra> = {
  minimalista: tot(['camp', 'resultat', 'forats']), estadistiques: tot(['camp', 'data', 'resultat', 'cops', 'detall', 'distancia', 'durada']),
  recorregut: tot(['camp', 'resultat', 'cops', 'forats', 'distancia', 'durada']), aeria: tot(['camp', 'data', 'resultat', 'cops', 'forats']), forat3d: tot(['camp', 'data', 'resultat', 'cops', 'forats']),
};

export type Traçat = { /** De tee a green, seguint el dibuix del forat */ forats: { n: number; linia: Punt[]; d: number | null }[]; /** Camí fet a peu, a trossos: un salt sense GPS no s'uneix */ cami: Punt[][]; cops: [Punt, Punt][] };
export type DadesCompartir = { camp: string; data: string; /** null si no hi ha cap forat amb resultat */ respecte: number | null; cops: number | null; forats: number; aixecades: number; eagles: number; birdies: number; pars: number; bogeys: number; dobles: number; metres: number | null; durada: number | null; traçat: Traçat | null };

export function dadesCompartir(r: Ronda, rastre: Rastre | null | undefined, contorns: Contorn[], pals: Pal[] = [], unitat: Unitat = 'm'): DadesCompartir {
  const jo = r.jugadors.find((j) => j.jo)!, t = totals(r, jo), D = dadesFilm(r, pals, contorns, unitat), a = activitat(r, rastre, Date.now()), hi = t.jugats > t.aixecades, n = (f: (d: number) => boolean) => D.forats.filter((k) => k.q.cops !== null && f(k.d!)).length;
  const cami: Punt[][] = [], P = rastre?.punts ?? []; let abans = 0;
  for (let i = 0; i + 2 < P.length; i += 3) { const p = { lat: P[i]!, lng: P[i + 1]! }, q = cami.at(-1)?.at(-1), s = (P[i + 2]! - abans) / 1000, m = q ? Math.hypot(pla(q, p).e, pla(q, p).n) : 0; if (!q || s > 600 || m / Math.max(s, 0.1) > 9) cami.push([p]); else cami.at(-1)!.push(p); abans = P[i + 2]!; }
  const trams = cami.filter((c) => c.length > 1), forats = D.situats.length >= Math.max(1, D.forats.length * 0.5) ? D.situats.map((f) => ({ n: f.n, linia: f.linia, d: f.d })) : [], cops = r.cops.filter((c) => c.inici && c.final).map((c) => [c.inici, c.final] as [Punt, Punt]);
  return {
    camp: r.copia.campNom, data: data(r.data), respecte: hi ? t.respecte : null, cops: hi ? t.cops : null, forats: t.jugats, aixecades: t.aixecades, eagles: n((d) => d <= -2), birdies: n((d) => d === -1), pars: n((d) => d === 0), bogeys: n((d) => d === 1), dobles: n((d) => d >= 2),
    metres: a.metres !== null && a.metres >= 100 ? a.metres : null, durada: a.rellotge && r.acabada && a.durada > 6e4 ? a.durada : null, traçat: forats.length || trams.length || cops.length ? { forats, cami: trams, cops } : null,
  };
}
/** Què es pot ensenyar de debò d'aquesta ronda */
export const disponibles = (d: DadesCompartir): Mostra => ({ camp: true, data: true, resultat: d.respecte !== null, cops: d.cops !== null, forats: d.forats > 0, detall: d.respecte !== null, distancia: d.metres !== null, durada: d.durada !== null });

export type Xifra = { v: string; l: string; /** Desglossament de forats: va en una fila més petita */ petita?: true };
/** Les xifres petites, per ordre. El resultat va a part perquè és el protagonista. */
export function xifres(d: DadesCompartir, m: Mostra): Xifra[] {
  const l: Xifra[] = [], hi = disponibles(d), si = (k: Clau) => m[k] && hi[k];
  if (si('cops')) l.push({ v: String(d.cops), l: tr`Cops` });
  if (si('forats')) l.push({ v: String(d.forats), l: d.aixecades ? tr`Forats, ${d.aixecades} sense acabar` : tr`Forats` });
  if (si('distancia')) l.push({ v: `${nombre(d.metres! / 1000, 1)} km`, l: tr`Distància` });
  if (si('durada')) l.push({ v: horesMinuts(d.durada!).replace(' h ', 'h ').replace(' min', 'm'), l: tr`Durada` });
  if (si('detall')) { const p = (v: number, l_: string) => l.push({ v: String(v), l: l_, petita: true }); if (d.eagles) p(d.eagles, tr`Eagle o millor`); p(d.birdies, tr`Birdies`); p(d.pars, tr`Pars`); p(d.bogeys, tr`Bogeys`); if (d.dobles) p(d.dobles, tr`Doble o més`); }
  return l;
}

type P2 = { x: number; y: number };
type X = CanvasRenderingContext2D;
export type Encaix = { k: number; f: (p: Punt) => P2; /** Angle, en radians, que s'ha girat el nord */ gir: number };
/** Encaixa uns punts dins d'una caixa. `gir` és l'angle des del nord que queda cap a dalt. */
export function encaixa(l: Punt[], marge: number, c: { x: number; y: number; w: number; h: number }, gir = 0): Encaix {
  const o = l[0]!, ux = Math.sin(gir), uy = Math.cos(gir), loc = (p: Punt): P2 => { const q = pla(o, p); return { x: q.e * uy - q.n * ux, y: -(q.e * ux + q.n * uy) }; };
  const q = l.map(loc), x0 = Math.min(...q.map((p) => p.x)) - marge, x1 = Math.max(...q.map((p) => p.x)) + marge, y0 = Math.min(...q.map((p) => p.y)) - marge, y1 = Math.max(...q.map((p) => p.y)) + marge, k = Math.min(c.w / Math.max(1, x1 - x0), c.h / Math.max(1, y1 - y0));
  return { k, gir, f: (p) => { const v = loc(p); return { x: c.x + c.w / 2 + (v.x - (x0 + x1) / 2) * k, y: c.y + c.h / 2 + (v.y - (y0 + y1) / 2) * k }; } };
}
/** El gir que omple més la caixa. Davant d'un empat, el nord a dalt. */
export const encaixaGran = (l: Punt[], marge: number, c: { x: number; y: number; w: number; h: number }) => Array.from({ length: 24 }, (_, i) => encaixa(l, marge, c, ((i * 15) * Math.PI) / 180)).reduce((a, b) => (b.k > a.k * 1.03 ? b : a));

const F = "ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, 'Segoe UI', Roboto, sans-serif";
export type Tinta = 'clar' | 'fosc';
const TINTES = { clar: { text: '#ffffff', accent: '#d7f56c', ombra: 'rgba(0,0,0,.5)' }, fosc: { text: '#101613', accent: '#08713a', ombra: 'rgba(255,255,255,.55)' } };
function txt(x: X, s: string, px: number, py: number, mida: number, pes: number, color: string, al: CanvasTextAlign = 'center', max = 940) { let m = mida; x.font = `${pes} ${m}px ${F}`; const w = x.measureText(s).width; if (w > max) { m = Math.floor((m * max) / w); x.font = `${pes} ${m}px ${F}`; } x.fillStyle = color; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillText(s, px, py); }
/** En una línia si hi cap; si no, en dues tan iguals com es pugui */
function linies(x: X, s: string, mida: number, max: number): string[] { x.font = `700 ${mida}px ${F}`; const p = s.split(' '); if (x.measureText(s).width <= max || p.length < 2) return [s]; const talls = p.slice(1).map((_, i) => [p.slice(0, i + 1).join(' '), p.slice(i + 1).join(' ')]), ample = (l: string[]) => Math.max(...l.map((q) => x.measureText(q).width)); return talls.reduce((a, b) => (ample(b) < ample(a) ? b : a)); }
const ruta = (x: X, l: P2[]) => { x.beginPath(); l.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); };

/** Dibuixa els forats, el camí i els cops. És el mateix a la plantilla transparent i sobre la foto aèria. */
export function pintaTraçat(x: X, t: Traçat, f: (p: Punt) => P2, c: { text: string; accent: string }, k = 1, numeros = false) {
  x.save(); x.lineCap = x.lineJoin = 'round'; const fluix = t.cami.length > 0; // Amb el camí fet de debò, el dibuix dels forats queda de fons
  for (const h of t.forats) { x.globalAlpha = fluix ? 0.42 : 0.9; x.strokeStyle = c.text; x.lineWidth = (fluix ? 3.5 : 5) * k; ruta(x, h.linia.map(f)); x.stroke(); }
  x.globalAlpha = 1; x.strokeStyle = c.accent; x.lineWidth = 7 * k; for (const l of t.cami) { ruta(x, l.map(f)); x.stroke(); }
  x.lineWidth = 5 * k; for (const [a, b] of t.cops) { const A = f(a), B = f(b); ruta(x, [A, B]); x.stroke(); x.fillStyle = c.accent; x.beginPath(); x.arc(B.x, B.y, 6 * k, 0, 7); x.fill(); }
  for (const h of t.forats) { const p = f(h.linia.at(-1)!), R = (numeros ? 21 : 10) * k; x.fillStyle = c.text; x.beginPath(); x.arc(p.x, p.y, R, 0, 7); x.fill(); if (numeros) { x.save(); x.shadowColor = 'transparent'; txt(x, String(h.n), p.x, p.y + 9 * k, 25 * k, 800, '#0b3d25'); x.restore(); } }
  x.restore();
}
export const puntsTraçat = (t: Traçat): Punt[] => [...t.forats.flatMap((h) => h.linia), ...t.cami.flat(), ...t.cops.flat()];

type Bloc = { h: number; pinta: (y: number) => void };
/** Pinta una plantilla de fons transparent. Els blocs s'apilen i queden centrats; si no hi caben, tot s'encongeix alhora. */
export function pintaPlantilla(x: X, d: DadesCompartir, o: { plantilla: 'minimalista' | 'estadistiques' | 'recorregut'; format: Format; tinta: Tinta; mostra: Mostra }) {
  const [W, H] = MIDES[o.format], c = TINTES[o.tinta], hi = disponibles(d), si = (k: Clau) => o.mostra[k] && hi[k], m = W / 2, B: Bloc[] = [], buit = (h: number) => B.push({ h, pinta: () => {} });
  x.clearRect(0, 0, W, H); x.save(); x.shadowColor = c.ombra; x.shadowBlur = 16; x.shadowOffsetY = 2;
  const camp = (mida: number) => { if (!si('camp')) return; for (const s of linies(x, d.camp, mida, 900)) B.push({ h: mida * 1.14, pinta: (y) => txt(x, s, m, y + mida * 0.86, mida, 700, c.text) }); };
  const quan = () => { if (si('data')) B.push({ h: 50, pinta: (y) => txt(x, d.data, m, y + 38, 34, 550, c.text) }); };
  const resultat = (mida: number) => { if (!si('resultat')) return; buit(26); B.push({ h: mida * 0.74, pinta: (y) => txt(x, respectePar(d.respecte!), m, y + mida * 0.73, mida, 800, c.accent) }); B.push({ h: 58, pinta: (y) => txt(x, tr`Respecte al par`, m, y + 48, 34, 600, c.text) }); };
  const files = (l: Xifra[], col: number, mida: number, h: number) => { const w = Math.min(320, 980 / col); for (let i = 0; i < l.length; i += col) { const fila = l.slice(i, i + col); B.push({ h, pinta: (y) => fila.forEach((q, j) => { const cx = m + (j - (fila.length - 1) / 2) * w; txt(x, q.v, cx, y + mida * 0.87, mida, 750, c.text, 'center', w - 24); txt(x, q.l, cx, y + mida * 0.87 + 42, 30, 550, c.text, 'center', w - 14); }) }); } };
  const graella = (l: Xifra[]) => { const g = l.filter((q) => !q.petita), p = l.filter((q) => q.petita); if (!l.length) return; buit(34); files(g, g.length === 4 ? 2 : 3, 76, 146); files(p, Math.max(1, p.length), 62, 128); };
  if (o.plantilla === 'minimalista') { camp(66); quan(); if (si('resultat')) { buit(34); B.push({ h: 420 * 0.74, pinta: (y) => txt(x, respectePar(d.respecte!), m, y + 420 * 0.73, 420, 800, c.accent) }); } const l = xifres(d, { ...o.mostra, forats: false }); if (si('forats')) { buit(26); B.push({ h: 62, pinta: (y) => txt(x, d.aixecades ? tr`${plural(d.forats, tr`forat`, tr`forats`)}, ${d.aixecades} sense acabar` : plural(d.forats, tr`forat`, tr`forats`), m, y + 46, 48, 600, c.text) }); } graella(l); }
  else if (o.plantilla === 'estadistiques') { camp(60); quan(); resultat(300); graella(xifres(d, o.mostra)); }
  else {
    if (d.traçat) { const h = o.format === '9:16' ? 760 : o.format === '4:5' ? 560 : 420, t = d.traçat; B.push({ h: h + 30, pinta: (y) => pintaTraçat(x, t, encaixaGran(puntsTraçat(t), 6, { x: 90, y, w: W - 180, h }).f, c, o.format === '1:1' ? 0.85 : 1) }); }
    camp(54); quan(); resultat(o.format === '1:1' ? 170 : 220); graella(xifres(d, o.mostra));
  }
  // Els contorns surten d'OpenStreetMap: qui en faci servir el dibuix n'ha de portar el crèdit
  const credit = o.plantilla === 'recorregut' && !!d.traçat?.forats.length; buit(20); B.push({ h: 34, pinta: (y) => txt(x, credit ? "Riu's Golf · © OpenStreetMap" : "Riu's Golf", m, y + 26, 25, 650, c.text) });
  const alt = B.reduce((s, b) => s + b.h, 0), k = Math.min(1, (H - 110) / alt); x.translate(m * (1 - k), (H - alt * k) / 2); x.scale(k, k); let y = 0; for (const b of B) { b.pinta(y); y += b.h; } x.restore();
}

/** Peu amb les xifres, per a les imatges amb fons (foto aèria i 3D) */
export function pintaPeu(x: X, W: number, H: number, d: DadesCompartir, mostra: Mostra, credit: string, detall: string | null = null) {
  const hi = disponibles(d), si = (k: Clau) => mostra[k] && hi[k], M = 64, l = xifres(d, mostra).slice(0, W > H ? 8 : 4), G = Math.min(H * 0.5, 620); x.save();
  let g = x.createLinearGradient(0, H - G, 0, H); g.addColorStop(0, 'rgba(3,18,11,0)'); g.addColorStop(0.55, 'rgba(3,18,11,.72)'); g.addColorStop(1, 'rgba(3,18,11,.92)'); x.fillStyle = g; x.fillRect(0, H - G, W, G);
  g = x.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, 'rgba(3,18,11,.6)'); g.addColorStop(1, 'rgba(3,18,11,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 260);
  let y = 104; if (si('camp')) { txt(x, d.camp, M, y, 56, 750, '#fff', 'left', W - 2 * M); y += 48; } const s = [si('data') && d.data, detall].filter(Boolean).join(' · '); if (s) txt(x, s, M, y, 32, 550, '#e6f2ea', 'left', W - 2 * M);
  const base = H - 84; let px = M; if (si('resultat')) { txt(x, respectePar(d.respecte!), M, base, 190, 800, '#d7f56c', 'left', 380); px += x.measureText(respectePar(d.respecte!)).width + 54; }
  const w = Math.min(230, (W - M - px) / Math.max(1, l.length)); l.forEach((q, i) => { txt(x, q.v, px + i * w, base - 46, 66, 750, '#fff', 'left', w - 20); txt(x, q.l, px + i * w, base - 2, 29, 550, '#e6f2ea', 'left', w - 16); });
  txt(x, "Riu's Golf", M, H - 32, 24, 700, '#d7f56c', 'left'); txt(x, credit, W - M, H - 32, 20, 500, 'rgba(255,255,255,.78)', 'right', W - 2 * M - 160); x.restore();
}

const RAD = Math.PI / 180, merc = (p: Punt) => ({ x: (p.lng + 180) / 360, y: (1 - Math.asinh(Math.tan(p.lat * RAD)) / Math.PI) / 2 });
/** Foto aèria del que s'ha jugat, enquadrada sola, amb els forats, el camí i els cops a sobre. Falla si no hi ha connexió. */
export async function pintaAeria(x: X, t: Traçat, format: Format, urlDe: (z: number, x: number, y: number) => string) {
  const [W, H] = MIDES[format];
  const l = puntsTraçat(t), e = encaixaGran(l, 28, { x: 70, y: 210, w: W - 140, h: H - 210 - 330 }), o = l[0]!, M0 = merc(o), S0 = e.f(o), mpu = 40075016.7 * Math.cos(o.lat * RAD), esc = e.k * mpu;
  // De llenç a Mercator i a l'inrevés, amb el mateix gir i escala que els traços
  const z = Math.max(12, Math.min(18, Math.round(Math.log2(esc / 256) + 0.2))), n = 2 ** z, c = Math.cos(e.gir), s = Math.sin(e.gir), inv = (px: number, py: number) => { const dx = (px - S0.x) / esc, dy = (py - S0.y) / esc; return { x: (M0.x + dx * c - dy * s) * n, y: (M0.y + dx * s + dy * c) * n }; };
  const q = [inv(0, 0), inv(W, 0), inv(0, H), inv(W, H)], T: Promise<boolean>[] = [], mida = esc / n; x.fillStyle = '#2f5a3a'; x.fillRect(0, 0, W, H);
  const caps: { im: HTMLImageElement; i: number; j: number }[] = [];
  for (let i = Math.floor(Math.min(...q.map((p) => p.x))); i <= Math.max(...q.map((p) => p.x)); i++) for (let j = Math.floor(Math.min(...q.map((p) => p.y))); j <= Math.max(...q.map((p) => p.y)); j++) T.push(new Promise((ok) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { caps.push({ im, i, j }); ok(true); }; im.onerror = () => ok(false); im.src = urlDe(z, i, j); setTimeout(() => ok(false), 12000); }));
  const be = (await Promise.all(T)).filter(Boolean).length; if (be < T.length * 0.8) throw new Error('sense foto');
  x.save(); x.translate(S0.x, S0.y); x.rotate(-e.gir); x.imageSmoothingQuality = 'high'; for (const k of caps) x.drawImage(k.im, (k.i - M0.x * n) * mida, (k.j - M0.y * n) * mida, mida + 0.7, mida + 0.7); x.restore();
  x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 8; pintaTraçat(x, t, e.f, { text: '#ffffff', accent: '#d7f56c' }, 1, true); x.restore();
}
export const aBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('imatge'))), 'image/png'));
