import type { Pal, Punt, Ronda, Unitat } from '../tipus';
import { metresCop, triaCops } from './cops';
import { data, dist, respectePar } from './format';
import { distancia, pla } from './geo';
import { td, tr } from './i18n';
import { nomPalDe } from './pals';
import { nomRecord, type RecordPersonal } from './records';
import { liniaJoc, type Contorn } from './relleu';
import { foratsDeRonda, jugat, NOM_RESULTAT, totals, troba } from './ronda';

export const VW = 720, VH = 1280;
type P2 = { x: number; y: number };
type Moment = { numero: number; titol: string; detall: string; linies: Punt[][]; /** Cap cop marcat: es pinta la línia del forat, a traços */ traços: boolean; tee: Punt; green: Punt; noms: string[] };
export type Pellicula = { durada: number; dibuixa: (x: CanvasRenderingContext2D, t: number) => void; ambMapa: boolean; moments: number };

const F = "ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, 'Segoe UI', Roboto, sans-serif";
const lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), suau = (u: number) => { const v = lim(u); return v * v * (3 - 2 * v); }, surt = (u: number) => 1 - (1 - lim(u)) ** 3, salt = (u: number) => { const v = lim(u); return 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2; };
const COLOR: Record<Contorn['t'], string> = { c: '#2f8f4e', g: '#7ed28a', b: '#ecd9a6', a: '#4a9fd8', t: '#3fa45f' };

/**
 * Resum de la ronda com una pel·lícula: una funció que pinta l'instant t. Així la vista prèvia, la gravació i les proves
 * dibuixen exactament el mateix. El recorregut surt de les posicions dels forats i dels cops marcats: si no n'hi ha, es pinta la targeta.
 */
export function pellicula(r: Ronda, pals: Pal[], contorns: Contorn[], nous: RecordPersonal[], unitat: Unitat, golfista: { width: number; height: number } & CanvasImageSource | null = null): Pellicula {
  const jo = r.jugadors.find((j) => j.jo)!, fs = foratsDeRonda(r), tot = totals(r, jo), R = r.copia.recorregut;
  const pos = (n: number) => R.forats.find((f) => f.numero === n)?.posicions ?? (R.dobleVolta ? R.forats.find((f) => f.numero === n - 9)?.posicions : null) ?? null;
  const forats = fs.map((f) => { const q = troba(r, jo.id, f.numero), p = pos(f.numero); return { n: f.numero, par: f.par, q, d: q?.cops != null ? q.cops - f.par : q?.aixecada ? 2 : null, tee: p?.tee ?? null, green: p?.centre ?? null, linia: p ? liniaJoc(p, contorns, f.par) : [] }; }).filter((f) => jugat(f.q));
  const situats = forats.filter((f) => f.tee && f.green), ambMapa = forats.length > 0 && situats.length >= forats.length * 0.7;

  // Millors moments: el cop més llarg i els millors forats, sense repetir
  const moments: Moment[] = [];
  const copsDe = (n: number) => { const c = r.cops.filter((k) => k.numeroForat === n); return { linies: c.map((k) => [k.inici, k.final]), noms: c.map((k) => (k.palId ? nomPalDe(pals, k.palId) : '')) }; };
  const llarg = triaCops(r.cops).filter((c) => !c.descart).sort((a, b) => b.metres - a.metres)[0];
  const nomCamp = (n: number) => tr`Forat ${n}`;
  for (const f of [...forats].filter((k) => k.d !== null && k.d <= 0 && k.q!.cops !== null).sort((a, b) => a.d! - b.d! || a.q!.cops! - b.q!.cops! || b.par - a.par).slice(0, 2)) {
    if (!f.tee || !f.green) continue; const c = copsDe(f.n);
    moments.push({ numero: f.n, titol: NOM_RESULTAT(f.d!, f.q!.cops!), detall: `${nomCamp(f.n)} · ${tr`par ${f.par}`}`, tee: f.tee, green: f.green, linies: c.linies.length ? c.linies : [f.linia], traços: !c.linies.length, noms: c.noms });
  }
  if (llarg && llarg.metres > 60) {
    const p = pos(llarg.cop.numeroForat), k = llarg.cop;
    moments.push({ numero: k.numeroForat, titol: dist(metresCop(k), unitat), detall: `${k.palId ? nomPalDe(pals, k.palId) : tr`Cop més llarg`} · ${nomCamp(k.numeroForat)}`, tee: p?.tee ?? k.inici, green: p?.centre ?? k.final, linies: [[k.inici, k.final]], traços: false, noms: [] });
  }

  const T0 = 2.4, Tm = lim(forats.length * 0.42, 3, 7.6), Tk = 2.7, T3 = 3.6, durada = T0 + Tm + 0.5 + moments.length * Tk + T3;
  const txt = (x: CanvasRenderingContext2D, s: string, px: number, py: number, mida: number, pes: number, color: string, al: CanvasTextAlign = 'center', max = VW - 96) => { x.font = `${pes} ${mida}px ${F}`; let m = mida; while (x.measureText(s).width > max && m > 18) { m -= 2; x.font = `${pes} ${m}px ${F}`; } x.fillStyle = color; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(s, px, py); };
  const fons = (x: CanvasRenderingContext2D, t: number) => { const g = x.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#0f5a35'); g.addColorStop(0.55, '#0b3d25'); g.addColorStop(1, '#072a1a'); x.fillStyle = g; x.fillRect(0, 0, VW, VH); const y = 1090; for (const [k, a, c] of [[0.6, 34, '#0e4d2e'], [1, 26, '#0a3b24']] as const) { x.fillStyle = c; x.beginPath(); x.moveTo(0, VH); for (let i = 0; i <= VW; i += 24) x.lineTo(i, y + k * 70 + a * Math.sin(i / 130 + k * 5 + t * 0.25 * k)); x.lineTo(VW, VH); x.fill(); } };
  const ruta = (x: CanvasRenderingContext2D, p: P2[]) => { x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y))); };
  const bola = (x: CanvasRenderingContext2D, p: P2, m = 11) => { x.save(); x.shadowColor = '#0008'; x.shadowBlur = 12; x.shadowOffsetY = 4; x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x, p.y, m, 0, 7); x.fill(); x.restore(); };
  /** La part d'un camí fins a la fracció v de la seva llargada */
  const tros = (p: P2[], v: number): P2[] => { const s = p.slice(1).map((q, i) => Math.hypot(q.x - p[i]!.x, q.y - p[i]!.y)); let m = s.reduce((a, b) => a + b, 0) * v; const o = [p[0]!]; for (let i = 0; i < s.length; i++) { const a = p[i]!, b = p[i + 1]!, k = s[i]! ? Math.min(1, m / s[i]!) : 1; o.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }); m -= s[i]!; if (m <= 0) break; } return o; };
  const colorD = (d: number | null) => (d === null ? '#8fb8a0' : d < 0 ? '#d7f56c' : d === 0 ? '#ffffff' : '#ffab8f');
  /** Projecció: `amunt` és la direcció (est, nord) que ha de quedar cap a dalt */
  const encaixa = (l: Punt[], marge: number, caixa: { x: number; y: number; w: number; h: number }, amunt: P2 = { x: 0, y: 1 }) => {
    const o = l[0]!, u = Math.hypot(amunt.x, amunt.y) || 1, ux = amunt.x / u, uy = amunt.y / u;
    const loc = (p: Punt): P2 => { const q = pla(o, p); return { x: q.e * uy - q.n * ux, y: -(q.e * ux + q.n * uy) }; };
    const q = l.map(loc), x0 = Math.min(...q.map((p) => p.x)) - marge, x1 = Math.max(...q.map((p) => p.x)) + marge, y0 = Math.min(...q.map((p) => p.y)) - marge, y1 = Math.max(...q.map((p) => p.y)) + marge, k = Math.min(caixa.w / (x1 - x0), caixa.h / (y1 - y0));
    return { k, f: (p: Punt): P2 => { const v = loc(p); return { x: caixa.x + caixa.w / 2 + (v.x - (x0 + x1) / 2) * k, y: caixa.y + caixa.h / 2 + (v.y - (y0 + y1) / 2) * k }; } };
  };
  const terreny = (x: CanvasRenderingContext2D, cs: { t: Contorn['t']; q: P2[] }[]) => { for (const t of ['a', 'c', 't', 'b', 'g'] as const) { x.fillStyle = COLOR[t]; for (const c of cs) if (c.t === t && c.q.length > 2) { ruta(x, c.q); x.fill(); } } };
  const caixaMapa = { x: 50, y: 250, w: VW - 100, h: 780 };
  // Es gira el mapa perquè ompli la pantalla dreta tant com pugui
  const gran = ambMapa ? Array.from({ length: 24 }, (_, i) => { const a = (i * 15 * Math.PI) / 180; return encaixa(situats.flatMap((f) => f.linia), 40, caixaMapa, { x: Math.sin(a), y: Math.cos(a) }); }).reduce((a, b) => (b.k > a.k * 1.02 ? b : a)) : null;
  // Només el que queda a prop del que s'ha jugat: els camps grans tenen més d'un recorregut
  const aprop = (c: Contorn, l: Punt[], m: number) => l.some((p) => distancia(p, c.p[0]!) < m);
  const cGran = gran ? contorns.filter((c) => aprop(c, situats.flatMap((f) => [f.tee!, f.green!]), 330)).map((c) => ({ t: c.t, q: c.p.map(gran.f) })) : [];
  const vistes = moments.map((m) => { const d = pla(m.tee, m.green), e = encaixa([m.tee, m.green, ...m.linies.flat()], 34, { x: 70, y: 395, w: VW - 140, h: 625 }, { x: d.e, y: d.n }); return { e, c: contorns.filter((c) => c.p.length > 2 && aprop(c, [m.tee, m.green, { lat: (m.tee.lat + m.green.lat) / 2, lng: (m.tee.lng + m.green.lng) / 2 }], 260)).map((c) => ({ t: c.t, q: c.p.map(e.f) })) }; });
  const credit = (x: CanvasRenderingContext2D) => { if (contorns.length) txt(x, '© OpenStreetMap', VW - 24, VH - 22, 18, 500, '#ffffff99', 'right'); };

  const escena1 = (x: CanvasRenderingContext2D, t: number) => {
    const a = surt(t / 0.7), b = surt((t - 0.35) / 0.7); x.globalAlpha = a; txt(x, "Riu's Golf", VW / 2, 330 - 30 * (1 - a), 34, 700, '#d7f56c'); txt(x, r.copia.campNom, VW / 2, 540 + 40 * (1 - a), 84, 800, '#fff'); x.globalAlpha = b;
    txt(x, data(r.data), VW / 2, 640, 38, 500, '#cfe6d6'); txt(x, [td(R.nom), td(r.copia.tee.nom)].filter(Boolean).join(' · '), VW / 2, 694, 30, 500, '#a9cdb8');
    if (golfista) { const z = salt((t - 0.35) / 0.8), h = 500, w = h * (golfista.width / golfista.height); x.save(); x.globalAlpha = lim((t - 0.3) / 0.3); x.translate(VW / 2, 1262); x.scale(0.9 + 0.1 * z, 0.9 + 0.1 * z); x.drawImage(golfista, -w / 2, -h, w, h); x.restore(); x.globalAlpha = 1; return; }
    const u = suau((t - 0.5) / 1.5), A = { x: 120, y: 900 }, B = { x: 600, y: 900 }, q = (v: number): P2 => ({ x: A.x + (B.x - A.x) * v, y: A.y - 300 * 4 * v * (1 - v) * 0.55 }); x.strokeStyle = '#d7f56c'; x.lineWidth = 5; x.lineCap = 'round'; x.setLineDash([2, 14]); ruta(x, Array.from({ length: 41 }, (_, i) => q((i / 40) * u))); x.stroke(); x.setLineDash([]);
    x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.moveTo(B.x, B.y); x.lineTo(B.x, B.y - 130); x.stroke(); x.fillStyle = '#ff6a4d'; x.beginPath(); x.moveTo(B.x, B.y - 130); x.lineTo(B.x + 62, B.y - 108); x.lineTo(B.x, B.y - 86); x.fill(); bola(x, q(u), 13); x.globalAlpha = 1;
  };
  const marcador = (x: CanvasRenderingContext2D, n: number) => { const l = forats.slice(0, n), c = l.reduce((s, f) => s + (f.q!.cops ?? 0), 0), d = l.reduce((s, f) => s + (f.q!.cops !== null ? f.q!.cops - f.par : 0), 0), alguna = l.some((f) => f.q!.cops !== null); txt(x, alguna ? String(c) : '–', 60, 130, 96, 800, '#fff', 'left'); const w = x.measureText(alguna ? String(c) : '–').width; txt(x, alguna ? respectePar(d) : '', 60 + w + 26, 140, 46, 700, '#d7f56c', 'left'); txt(x, n ? tr`Forat ${forats[n - 1]!.n}` : '', VW - 60, 130, 40, 700, '#cfe6d6', 'right'); };
  const escena2 = (x: CanvasRenderingContext2D, t: number) => {
    if (!forats.length) return;
    const pas = Tm / forats.length, i = Math.min(forats.length - 1, Math.floor(t / pas)), u = lim((t - i * pas) / pas), fets = t >= Tm ? forats.length : i + (u > 0.82 ? 1 : 0);
    if (gran) {
      terreny(x, cGran); x.lineCap = 'round'; x.lineJoin = 'round';
      forats.forEach((f, k) => { if (!f.tee || !f.green || k > i) return; const v = k < i || t >= Tm ? 1 : suau(u / 0.82), l = tros(f.linia.map(gran.f), v), C = l.at(-1)!; x.strokeStyle = k === i && t < Tm ? '#d7f56c' : '#ffffffb0'; x.lineWidth = k === i && t < Tm ? 6 : 3; ruta(x, l); x.stroke(); if (k === i && t < Tm) bola(x, C, 12); });
      forats.forEach((f, k) => { if (k >= fets || !f.green) return; const p = gran.f(f.green), z = salt((t - (k + 0.82) * pas) / 0.28); x.fillStyle = colorD(f.d); x.beginPath(); x.arc(p.x, p.y, 19 * Math.max(0, z), 0, 7); x.fill(); if (z > 0.5) txt(x, f.q!.aixecada ? '–' : String(f.q!.cops), p.x, p.y + 1, 23, 800, '#0b3d25'); });
      credit(x);
    } else {
      const col = 3, w = 190, h = forats.length > 9 ? 124 : 200, files = Math.ceil(forats.length / col), y0 = 250 + Math.max(0, (800 - files * h) / 2);
      forats.forEach((f, k) => { if (k > i || (k === i && t < Tm && u < 0.15)) return; const z = k < i || t >= Tm ? 1 : salt((u - 0.15) / 0.6), cx = VW / 2 + ((k % col) - 1) * w, cy = y0 + (Math.floor(k / col) + 0.5) * h; x.save(); x.translate(cx, cy); x.scale(z, z); x.fillStyle = '#ffffff14'; x.beginPath(); x.roundRect(-w / 2 + 8, -h / 2 + 7, w - 16, h - 14, 24); x.fill(); txt(x, String(f.n), -w / 2 + 34, -h / 2 + 32, 22, 600, '#a9cdb8'); txt(x, f.q!.aixecada ? '–' : String(f.q!.cops), 8, 6, 60, 800, colorD(f.d)); x.restore(); });
    }
    marcador(x, fets);
  };
  const escena3 = (x: CanvasRenderingContext2D, t: number, k: number) => {
    const m = moments[k]!, v = vistes[k]!, z = 1.08 - 0.08 * surt(t / Tk); x.save(); x.beginPath(); x.roundRect(36, 300, VW - 72, 760, 44); x.fillStyle = '#17663c'; x.fill(); x.clip(); x.translate(VW / 2, 680); x.scale(z, z); x.translate(-VW / 2, -680); terreny(x, v.c);
    const n = m.linies.length, G = v.e.f(m.green); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(G.x, G.y); x.lineTo(G.x, G.y - 62); x.stroke(); x.fillStyle = '#ff6a4d'; x.beginPath(); x.moveTo(G.x, G.y - 62); x.lineTo(G.x + 34, G.y - 50); x.lineTo(G.x, G.y - 38); x.fill();
    const D = 1.7 / n; if (m.traços) { const l = tros(m.linies[0]!.map(v.e.f), suau((t - 0.35) / 1.6)); x.strokeStyle = '#d7f56c'; x.lineWidth = 6; x.lineCap = 'round'; x.lineJoin = 'round'; x.setLineDash([2, 15]); ruta(x, l); x.stroke(); x.setLineDash([]); bola(x, l.at(-1)!, 11); } else m.linies.forEach((l, i) => { const u = suau((t - 0.35 - i * D) / (D * 0.9)); if (u <= 0) return; const A = v.e.f(l[0]!), B = v.e.f(l[1]!), alt = Math.min(90, Math.hypot(B.x - A.x, B.y - A.y) * 0.16), q = (s: number): P2 => ({ x: A.x + (B.x - A.x) * s + alt * 4 * s * (1 - s) * 0.6, y: A.y + (B.y - A.y) * s }); x.strokeStyle = '#d7f56c'; x.lineWidth = 6; x.lineCap = 'round'; ruta(x, Array.from({ length: 31 }, (_, j) => q((j / 30) * u))); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(A.x, A.y, 7, 0, 7); x.fill(); if (u >= 1 && m.noms[i] && n <= 5) { const c = q(0.5); x.strokeStyle = '#0b3d25'; x.lineWidth = 6; x.lineJoin = 'round'; x.font = `700 24px ${F}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.strokeText(m.noms[i]!, c.x + 16, c.y); x.fillStyle = '#fff'; x.fillText(m.noms[i]!, c.x + 16, c.y); } if (u < 1 || i === n - 1) bola(x, q(u), 11); });
    x.restore(); const a = surt(t / 0.5); x.globalAlpha = a; txt(x, m.titol, VW / 2, 150 + 24 * (1 - a), 92, 800, '#d7f56c'); txt(x, m.detall, VW / 2, 236, 36, 600, '#fff'); x.globalAlpha = 1; credit(x);
  };
  const escena4 = (x: CanvasRenderingContext2D, t: number) => {
    const a = surt(t / 0.6), v = surt(t / 1.1), hi = tot.jugats > tot.aixecades; x.globalAlpha = a; txt(x, r.copia.campNom, VW / 2, 230, 48, 700, '#fff'); txt(x, data(r.data), VW / 2, 290, 30, 500, '#a9cdb8');
    txt(x, hi ? String(Math.round(tot.cops * v)) : '–', VW / 2, 480, 250, 800, '#fff'); txt(x, hi ? respectePar(tot.respecte) : '', VW / 2, 640, 70, 800, '#d7f56c');
    const n = (f: (d: number) => boolean) => forats.filter((k) => k.d !== null && k.q!.cops !== null && f(k.d)).length, dades: [string, string][] = [[String(tot.punts), tr`Punts`], [String(n((d) => d < 0)), tr`Birdies o millor`], [String(n((d) => d === 0)), tr`Pars`]];
    dades.forEach(([b, c], i) => { const z = salt((t - 0.5 - i * 0.12) / 0.5); if (z <= 0) return; const cx = VW / 2 + (i - 1) * 212; x.save(); x.translate(cx, 800); x.scale(z, z); x.fillStyle = '#ffffff16'; x.beginPath(); x.roundRect(-98, -78, 196, 156, 30); x.fill(); txt(x, b, 0, -16, 66, 800, '#fff'); txt(x, c, 0, 42, 24, 600, '#cfe6d6', 'center', 176); x.restore(); });
    nous.slice(0, 2).forEach((q, i) => { const z = salt((t - 1.1 - i * 0.2) / 0.5); if (z <= 0) return; x.save(); x.translate(VW / 2, 950 + i * 74); x.scale(z, z); x.fillStyle = '#d7f56c'; x.beginPath(); x.roundRect(-270, -30, 540, 60, 30); x.fill(); txt(x, tr`Rècord: ${nomRecord(q.id).toLowerCase()}`, 0, 1, 28, 750, '#0b3d25', 'center', 500); x.restore(); });
    txt(x, "Riu's Golf", VW / 2, 1200, 34, 700, '#d7f56c'); x.globalAlpha = 1;
  };
  const talls = [T0, T0 + Tm + 0.5, ...moments.map((_, k) => T0 + Tm + 0.5 + (k + 1) * Tk)];
  return {
    durada, ambMapa, moments: moments.length,
    dibuixa(x, t0) {
      const t = lim(t0, 0, durada); x.save(); x.globalAlpha = 1; fons(x, t);
      if (t < talls[0]!) escena1(x, t); else if (t < talls[1]!) escena2(x, t - talls[0]!); else { const k = talls.slice(1).findIndex((s, i) => t >= s && t < (talls[i + 2] ?? -1)); if (k >= 0) escena3(x, t - talls[k + 1]!, k); else escena4(x, t - talls.at(-1)!); }
      // Fosa curta entre escenes
      const prop = Math.min(...talls.map((s) => Math.abs(t - s))); if (prop < 0.16) { x.globalAlpha = 1 - prop / 0.16; x.fillStyle = '#0b3d25'; x.fillRect(0, 0, VW, VH); }
      x.restore();
    },
  };
}

const TIPUS = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
export const potGravar = () => typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype && TIPUS.some((t) => MediaRecorder.isTypeSupported(t));
/** Grava la pel·lícula en temps real des del llenç. Si l'app passa a segon pla el telèfon atura el dibuix i es cancel·la. */
export function gravaPellicula(c: HTMLCanvasElement, p: Pellicula, avanc: (u: number) => void, aturat: () => boolean): Promise<File> {
  return new Promise((ok, no) => {
    const x = c.getContext('2d')!, mimeType = TIPUS.find((t) => MediaRecorder.isTypeSupported(t))!; p.dibuixa(x, 0);
    const flux = (c as HTMLCanvasElement & { captureStream(f: number): MediaStream }).captureStream(30), rec = new MediaRecorder(flux, { mimeType, videoBitsPerSecond: 5_000_000 }), tros: Blob[] = []; let motiu = '', t0 = 0, id = 0;
    const fi = (m = '') => { motiu = m; cancelAnimationFrame(id); document.removeEventListener('visibilitychange', amagat); if (rec.state !== 'inactive') rec.stop(); }, amagat = () => { if (document.hidden) fi('amagat'); };
    rec.ondataavailable = (e) => { if (e.data.size) tros.push(e.data); }; rec.onerror = () => fi('error');
    rec.onstop = () => { flux.getTracks().forEach((t) => t.stop()); const tipus = (rec.mimeType || mimeType).split(';')[0]!; if (motiu || !tros.length) no(new Error(motiu || 'buit')); else ok(new File(tros, `ronda.${tipus.includes('mp4') ? 'mp4' : 'webm'}`, { type: tipus })); };
    document.addEventListener('visibilitychange', amagat); rec.start(1000);
    const pas = (t: number) => { t0 ||= t; const s = (t - t0) / 1000; if (aturat()) { fi('aturat'); return; } p.dibuixa(x, Math.min(s, p.durada - 0.01)); avanc(lim(s / p.durada)); if (s < p.durada + 0.1) id = requestAnimationFrame(pas); else fi(); };
    id = requestAnimationFrame(pas);
  });
}
