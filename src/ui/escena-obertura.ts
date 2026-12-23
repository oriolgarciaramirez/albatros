/** L'obertura: un forat a trenc d'alba, travessat pel riu, amb Montserrat al fons. Quatre plans d'una mateixa jugada:
 *  la bola al tee, la càmera que la segueix, el primer pla de la copa i el camp en repòs. La bola entra una sola vegada.
 *  Tot dibuixat amb una càmera en perspectiva feta a mà: sense 3D ni fitxers, perquè surti fluid a la primera obertura. */
type X = CanvasRenderingContext2D;
/** Segons des de l'impacte: fi del vol, tall al primer pla, la bola cau, tall al pla general i botó a punt */
export const VOL = 3.1, TALL = 3.35, DINS = 5.4, AMPLE = 5.85, FI = 6.25;
/** El color de la pantalla d'arrencada d'iOS: el primer fotograma hi enllaça */
export const FOSC = '#0b3d25';

const lim = (v: number) => Math.max(0, Math.min(1, v)), tram = (t: number, a: number, b: number) => lim((t - a) / (b - a)), suau = (u: number) => u * u * (3 - 2 * u), surt = (u: number) => 1 - (1 - u) ** 3, mix = (a: number, b: number, u: number) => a + (b - a) * u;
const atzar = (n: number) => { const s = Math.sin(n * 91.7 + 13.13) * 43758.5453; return s - Math.floor(s); };

const ZG = 150, RB = 0.42;
const riuX = (z: number) => 15 * Math.sin(z / 23 + 1.1) + 3 * Math.sin(z / 9);
const carrerX = (z: number) => 5 * Math.sin(z / 44);
/** Passat el green, el riu el volta per darrere: és el que es veu al final */
const MEANDRE: [number, number][] = (() => { const C: [number, number][] = [[riuX(130), 130], [riuX(136), 136], [22, 146], [23, 162], [8, 170], [-12, 169], [-30, 178], [-55, 196]], out: [number, number][] = []; for (let i = 0; i + 1 < C.length; i++) for (let k = 0; k < 8; k++) { const u = k / 8, a = C[Math.max(0, i - 1)]!, b = C[i]!, c = C[i + 1]!, d = C[Math.min(C.length - 1, i + 2)]!; out.push([0, 1].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * u + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * u * u + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * u * u * u)) as [number, number]); } out.push(C.at(-1)!); return out; })();

/** On és la bola, segons des de l'impacte */
export function bola(s: number): { x: number; y: number; z: number } {
  if (s <= 0) return { x: 0, y: RB, z: 4 };
  if (s < VOL) { const u = s / VOL, v = mix(u, surt(u), 0.35); return { x: 7 * Math.sin(Math.PI * v) - 3.5 * v, y: RB + 104 * v * (1 - v), z: mix(4, ZG - 11, v) }; }
  if (s < TALL) { const u = tram(s, VOL, TALL); return { x: -3.5, y: RB + 1.3 * Math.sin(Math.PI * u), z: mix(ZG - 11, ZG - 7, u) }; }
  // Al primer pla: roda, es queda penjada a la vora i cau
  const x = s < 4.75 ? mix(-4.8, -1.08, surt(tram(s, TALL, 4.75))) : s < 5.08 ? mix(-1.08, -0.9, suau(tram(s, 4.75, 5.08))) : mix(-0.9, -0.12, suau(tram(s, 5.08, 5.3)));
  return { x, y: RB - 1.5 * tram(s, 5.18, DINS) ** 2, z: ZG - 0.05 };
}
type Camera = { x: number; y: number; z: number; h: number };
export function camera(s: number | null, t: number): Camera {
  if (s === null || s < 0) return { x: 0.12 * Math.sin(t * 0.7), y: 4 + 0.08 * Math.sin(t * 1.1), z: -5 - 2.5 * (1 - surt(tram(t, 0, 2.2))), h: 0.385 };
  if (s < TALL) { const u = lim(s / VOL), b = bola(s), a = Math.sin(Math.PI * u); return { x: b.x * 0.6, y: mix(3.6, 8.9, u) + b.y + 2 * a, z: b.z - (mix(9, 14, u) + 7 * a), h: 0.385 - 0.11 * a }; }
  if (s < AMPLE) { const u = suau(tram(s, TALL, DINS)); return { x: -0.7, y: mix(2.35, 1.9, u), z: ZG - mix(9.2, 6.8, u), h: 0.37 }; }
  return { x: 0, y: 8.5, z: ZG - mix(27, 24, surt(tram(s, AMPLE, AMPLE + 5))), h: 0.385 };
}

/** t: rellotge de l'escena; s: segons des de l'impacte, o null mentre la bola espera al tee; festa: amb confeti */
export function pintaObertura(x: X, W: number, H: number, t: number, s: number | null, festa = true) {
  const K = camera(s, t), f = Math.min(W, H * 0.62) * 0.98, hz = H * K.h, c = s ?? -9;
  const primer = c >= TALL && c < AMPLE, PROP = primer ? 0.5 : 2.2;
  x.save();
  // L'impacte sacseja la càmera un instant
  if (c > 0 && c < 0.28) x.translate(Math.sin(c * 130) * 5 * (1 - c / 0.28), Math.cos(c * 110) * 4 * (1 - c / 0.28));
  const P = (px: number, py: number, pz: number) => { const d = pz - K.z; return { x: W / 2 + (f * (px - K.x)) / d, y: hz + (f * (K.y - py)) / d, e: f / d }; };
  const poli = (l: [number, number][], color: string) => { x.fillStyle = color; x.beginPath(); l.forEach(([px, pz], i) => { const p = P(px, 0, Math.max(pz, K.z + PROP)); if (i) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }); x.closePath(); x.fill(); };
  const oval = (cx: number, cz: number, rx: number, rz: number, color: string) => { if (cz + rz < K.z + PROP) return; poli(Array.from({ length: 36 }, (_, i) => [cx + Math.cos((i / 36) * 6.2832) * rx, cz + Math.sin((i / 36) * 6.2832) * rz] as [number, number]), color); };
  const cinta = (z0: number, z1: number, pas: number, mig: (z: number) => number, mitja: (z: number) => number, color: string) => {
    const a = Math.max(z0, K.z + PROP); if (a >= z1) return; const Z: number[] = []; for (let z = a; z < z1; z += z - K.z < 30 ? pas / 3 : pas) Z.push(z); Z.push(z1);
    poli([...Z.map((z) => [mig(z) - mitja(z), z] as [number, number]), ...Z.reverse().map((z) => [mig(z) + mitja(z), z] as [number, number])], color);
  };

  // Cel d'alba
  const alba = surt(tram(t, 0, 2.6));
  let g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#0d3742'); g.addColorStop(0.55, '#2f7276'); g.addColorStop(0.86, '#c99a7c'); g.addColorStop(1, '#ffd29a'); x.fillStyle = g; x.fillRect(0, 0, W, hz + 2);
  const sx = W * 0.7 - K.x * 0.6, sy = hz - mix(-10, H * 0.085, alba);
  g = x.createRadialGradient(sx, sy, 0, sx, sy, W * 0.62); g.addColorStop(0, 'rgba(255,238,196,.95)'); g.addColorStop(0.09, 'rgba(255,226,170,.85)'); g.addColorStop(0.3, 'rgba(255,190,130,.26)'); g.addColorStop(1, 'rgba(255,190,130,0)'); x.fillStyle = g; x.fillRect(0, 0, W, hz + 2);
  x.fillStyle = 'rgba(255,236,214,.2)'; for (let i = 0; i < 4; i++) { const cx = ((atzar(i) * W * 1.6 + t * (4 + i * 2)) % (W * 1.6)) - W * 0.3, cy = H * (0.07 + 0.052 * i); x.beginPath(); x.ellipse(cx, cy, W * (0.16 + 0.09 * atzar(i + 9)), H * 0.006, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(cx + W * 0.07, cy - H * 0.007, W * 0.09, H * 0.006, 0, 0, 7); x.fill(); }

  // Montserrat: agulles arrodonides, lluny i entre boira
  const av = c >= AMPLE ? 1 : suau(tram(c, 0, VOL)), ms = 1 + av * 0.14, base = hz + 2;
  const agulles: [number, number, number][] = [[0.02, 0.028, 0.05], [0.09, 0.055, 0.045], [0.15, 0.085, 0.036], [0.195, 0.07, 0.03], [0.24, 0.112, 0.038], [0.29, 0.092, 0.032], [0.335, 0.125, 0.034], [0.385, 0.082, 0.04], [0.45, 0.096, 0.03], [0.49, 0.062, 0.05], [0.57, 0.038, 0.08]];
  x.fillStyle = '#5d7f7c'; x.beginPath(); x.moveTo(-W * 0.1, base);
  for (const [px, alt, r] of agulles) { const cx = W / 2 + (px * W - W / 2) * ms - K.x * 0.4, h = alt * H * ms, rr = r * W * ms; x.lineTo(cx - rr * 1.25, base - h * 0.42); x.bezierCurveTo(cx - rr * 1.05, base - h * 1.05, cx - rr * 0.55, base - h * 1.12, cx, base - h * 1.12); x.bezierCurveTo(cx + rr * 0.55, base - h * 1.12, cx + rr * 1.05, base - h * 1.05, cx + rr * 1.25, base - h * 0.42); }
  x.lineTo(W * 0.74, base); x.closePath(); x.fill();
  // Les canals entre agulla i agulla
  x.strokeStyle = 'rgba(24,62,62,.34)'; x.lineWidth = 2; x.lineCap = 'round'; for (const [px, alt, r] of agulles) { const cx = W / 2 + (px * W - W / 2) * ms - K.x * 0.4, h = alt * H * ms, rr = r * W * ms; x.beginPath(); x.moveTo(cx + rr * 0.7, base - h * 0.82); x.quadraticCurveTo(cx + rr * 0.55, base - h * 0.5, cx + rr * 0.95, base - h * 0.2); x.moveTo(cx - rr * 0.15, base - h * 0.7); x.lineTo(cx - rr * 0.28, base - h * 0.38); x.stroke(); }
  const turo = (amp: number, fase: number, alt: number, color: string, k: number) => { x.fillStyle = color; x.beginPath(); x.moveTo(0, base); for (let i = 0; i <= 24; i++) { const u = i / 24; x.lineTo(u * W, base - H * (alt + amp * Math.sin(u * 7 * k + fase + K.x * 0.03) + amp * 0.5 * Math.sin(u * 17 + fase * 2))); } x.lineTo(W, base); x.fill(); };
  turo(0.008, 0.7, 0.028, '#3d6b5b', 1); turo(0.006, 3.4, 0.013, '#1f5b41', 1.4);
  g = x.createLinearGradient(0, hz - H * 0.05, 0, hz); g.addColorStop(0, 'rgba(255,220,180,0)'); g.addColorStop(1, 'rgba(255,220,180,.28)'); x.fillStyle = g; x.fillRect(0, hz - H * 0.05, W, H * 0.05);

  // Terra
  g = x.createLinearGradient(0, hz, 0, H); g.addColorStop(0, '#2d7a50'); g.addColorStop(0.14, '#176a3d'); g.addColorStop(1, '#0d4a2b'); x.fillStyle = g; x.fillRect(0, hz, W, H - hz);
  for (let i = 17; i >= -2; i--) cinta(i * 8, Math.min(i * 8 + 8, ZG - 10), 4, carrerX, (z) => 17 + 2.5 * Math.sin(z / 17), i % 2 ? '#238c50' : '#1e8049');
  oval(0, ZG, 16.5, 15, '#4faa52'); oval(0, ZG, 13, 11.5, '#a5dc5c'); oval(-2.5, ZG + 2, 9, 7.5, '#b3e56c');
  // De prop, la sega del green: franges que donen fondària
  if (primer) { for (let k = 0; k < 12; k++) cinta(ZG - 10 + k * 1.6, ZG - 9.2 + k * 1.6, 0.8, () => 0, (z) => 13 * Math.sqrt(Math.max(0, 1 - ((z - ZG) / 11.5) ** 2)), 'rgba(40,110,30,.13)'); }
  for (const [bx, bz, rx, rz] of [[-18, ZG - 9, 5.5, 4], [17, ZG + 7, 6, 4.5], [-15, 74, 5, 6]] as const) { oval(bx, bz, rx, rz, '#c9b579'); oval(bx + 0.4, bz + 0.5, rx * 0.86, rz * 0.82, '#eedfae'); }
  // El riu, amb la seva riba i els reflexos que corren
  cinta(-12, 137, 3, riuX, () => 5.4, '#3f9d55'); cinta(-12, 136, 3, riuX, () => 4.3, '#4fb3d1'); cinta(-12, 135, 3, riuX, (z) => 2.6 + 0.5 * Math.sin(z / 6), '#8ed6ea');
  const meandre = (mitja: number, color: string) => { const L = MEANDRE.map(([px, pz], i) => { const a = MEANDRE[Math.max(0, i - 1)]!, b = MEANDRE[Math.min(MEANDRE.length - 1, i + 1)]!, n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { px, pz, nx: (-(b[1] - a[1]) / n) * mitja, nz: ((b[0] - a[0]) / n) * mitja }; }); poli([...L.map((q) => [q.px - q.nx, q.pz - q.nz] as [number, number]), ...L.reverse().map((q) => [q.px + q.nx, q.pz + q.nz] as [number, number])], color); };
  meandre(5.4, '#3f9d55'); meandre(4.3, '#4fb3d1'); meandre(2.7, '#8ed6ea');
  x.lineCap = 'round'; for (let i = 0; i < 26; i++) { const k = Math.floor((i * 2.4 + t * 3) % (MEANDRE.length - 1)), a = MEANDRE[k]!, b = MEANDRE[k + 1]!; if (a[1] < K.z + PROP + 1) continue; const p = P(a[0], 0, a[1]), q = P(b[0], 0, b[1]); x.strokeStyle = `rgba(255,255,255,${0.2 + 0.55 * Math.abs(Math.sin(t * 2.4 + i))})`; x.lineWidth = Math.min(2.6, p.e * 0.16); x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); }
  x.lineCap = 'round'; for (let i = 0; i < 46; i++) { const z = -10 + ((i * 3.3 + t * 5) % 142), a = riuX(z) + (atzar(i) - 0.5) * 4.6; if (z < K.z + PROP + 1) continue; const p = P(a, 0, z), q = P(a + (riuX(z + 2.2) - riuX(z)), 0, z + 2.2); x.strokeStyle = `rgba(255,255,255,${0.25 + 0.5 * Math.abs(Math.sin(t * 2.4 + i))})`; x.lineWidth = Math.min(3, p.e * 0.16); x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); }

  // Pins pinyoners i xiprers, de lluny a prop
  for (let i = 89; i >= 0; i--) {
    const z = 6 + i * 2.7 + atzar(i + 3) * 2, costat = i % 2 ? 1 : -1, px = carrerX(Math.min(z, ZG)) + costat * (25 + atzar(i) * 26 + (z > ZG + 16 ? -18 * atzar(i + 7) : 0)), d = z - K.z; if (d < PROP + 2.5) continue;
    const p = P(px, 0, z), e = p.e, h = 7 + atzar(i + 11) * 5; if (p.x < -e * 8 || p.x > W + e * 8) continue;
    const boira = lim((d - 40) / 170); x.globalAlpha = 1 - boira * 0.35;
    x.fillStyle = 'rgba(4,30,18,.28)'; x.beginPath(); x.ellipse(p.x + e * 1.6, p.y, e * 3.6, e * 0.7, 0, 0, 7); x.fill();
    if (i % 7 === 3) { x.fillStyle = '#0c4027'; x.beginPath(); x.ellipse(p.x, p.y - h * 0.62 * e, e * 1.15, h * 0.68 * e, 0, 0, 7); x.fill(); }
    else { x.strokeStyle = '#4a3a28'; x.lineWidth = Math.max(1, e * 0.45); x.beginPath(); x.moveTo(p.x, p.y); x.quadraticCurveTo(p.x + e * 0.5 * costat, p.y - h * 0.4 * e, p.x, p.y - h * 0.72 * e); x.stroke(); const cy = p.y - h * 0.86 * e; x.fillStyle = '#0d442a'; for (const [dx, dy, rx, ry] of [[-1.9, 0.5, 2.6, 1.3], [1.9, 0.4, 2.6, 1.35], [0, -0.4, 3.2, 1.7]] as const) { x.beginPath(); x.ellipse(p.x + dx * e, cy + dy * e, rx * e, ry * e, 0, 0, 7); x.fill(); } x.fillStyle = 'rgba(255,214,150,.18)'; x.beginPath(); x.ellipse(p.x + e * 0.8, cy - e * 1.1, e * 2, e * 0.75, 0, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }

  // Forat, bandera i bola
  const forat = P(0, 0, ZG), dF = ZG - K.z, b = bola(c), enJoc = c < DINS;
  const dibuixaBola = () => {
    if (!enJoc) return; const p = P(b.x, b.y, b.z), terra = P(b.x, 0, b.z), r = Math.max(2.8, primer ? p.e * RB : Math.min(17, p.e * RB));
    x.fillStyle = `rgba(3,25,14,${0.45 * lim(1 - b.y / 30) * (c > 5.15 ? 1 - tram(c, 5.15, 5.3) : 1)})`; x.beginPath(); x.ellipse(terra.x, terra.y, r * 1.2, r * 0.36, 0, 0, 7); x.fill();
    if (c > 0 && c < VOL) {
      // L'estela: una sola forma que s'afina cap enrere
      const L = [p]; for (let i = 1; i <= 18; i++) { const q = bola(Math.max(0, c - i * 0.022)); if (q.z - K.z < PROP) break; L.push(P(q.x, q.y, q.z)); }
      const cua = L.at(-1)!, costat = (sg: number) => L.map((q, i) => { const m = L[Math.max(0, i - 1)]!, n = L[Math.min(L.length - 1, i + 1)]!, d = Math.hypot(n.x - m.x, n.y - m.y) || 1, a2 = r * 0.75 * (1 - i / L.length) * sg; return [q.x - ((n.y - m.y) / d) * a2, q.y + ((n.x - m.x) / d) * a2] as const; });
      if (L.length > 2) { const g1 = x.createLinearGradient(p.x, p.y, cua.x, cua.y); g1.addColorStop(0, 'rgba(255,246,224,.85)'); g1.addColorStop(1, 'rgba(255,200,140,0)'); x.fillStyle = g1; x.beginPath(); for (const [px, py2] of [...costat(1), ...costat(-1).reverse()]) x.lineTo(px, py2); x.fill(); }
    }
    x.save();
    // La copa amaga la bola quan hi cau
    if (c > 5.08) { x.beginPath(); x.rect(0, 0, W, forat.y); x.moveTo(forat.x + forat.e * 0.95, forat.y); x.ellipse(forat.x, forat.y, forat.e * 0.95, forat.e * 0.34, 0, 0, Math.PI); x.clip(); }
    const py = p.y;
    const g2 = x.createRadialGradient(p.x - r * 0.35, py - r * 0.4, r * 0.1, p.x, py, r); g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.65, '#f1f5f2'); g2.addColorStop(1, '#b7c6be');
    x.fillStyle = g2; x.shadowColor = 'rgba(255,255,255,.7)'; x.shadowBlur = primer ? 4 : 12; x.beginPath(); x.arc(p.x, py, r, 0, 7); x.fill(); x.shadowBlur = 0;
    if (r > 9) { const gir = (b.x + b.z * 0.2) / RB; x.fillStyle = 'rgba(90,112,100,.26)'; for (let i = 1; i < 26; i++) { const d = Math.sqrt(i / 26) * 0.86, a = i * 2.39996 + gir; x.beginPath(); x.arc(p.x + Math.cos(a) * d * r, py + Math.sin(a) * d * r, r * 0.075 * (1.15 - d * 0.5), 0, 7); x.fill(); } }
    x.restore();
  };
  if (dF > PROP) {
    const e = forat.e; x.fillStyle = 'rgba(255,255,255,.4)'; x.beginPath(); x.ellipse(forat.x, forat.y, e * 1.02, e * 0.375, 0, 0, 7); x.fill();
    x.fillStyle = '#052717'; x.beginPath(); x.ellipse(forat.x, forat.y, e * 0.95, e * 0.34, 0, 0, 7); x.fill();
    x.fillStyle = '#17482f'; x.beginPath(); x.ellipse(forat.x, forat.y, e * 0.95, e * 0.34, 0, Math.PI, 0); x.ellipse(forat.x, forat.y + e * 0.14, e * 0.9, e * 0.27, 0, 0, Math.PI, true); x.fill();
    const toc = c > DINS ? Math.sin((c - DINS) * 17) * Math.exp(-(c - DINS) * 3.2) : 0, alt = 8.2, dalt = { x: forat.x + toc * e * 0.35, y: forat.y - alt * e };
    if (b.z > ZG) dibuixaBola();
    x.strokeStyle = '#f4f7f4'; x.lineWidth = Math.max(1.5, e * 0.17); x.lineCap = 'round'; x.beginPath(); x.moveTo(forat.x, forat.y - e * 0.02); x.quadraticCurveTo(forat.x, forat.y - alt * e * 0.55, dalt.x, dalt.y); x.stroke();
    const on = (u: number, v: number) => [dalt.x + u * 3.8 * e, dalt.y + v * e + Math.sin(u * 5 - t * 6) * u * e * (0.28 + Math.abs(toc) * 0.6)] as const;
    x.fillStyle = '#ff6b4c'; x.beginPath(); x.moveTo(...on(0, 0.1)); for (let i = 1; i <= 8; i++) x.lineTo(...on(i / 8, 0.1 + (i / 8) * 1.1)); for (let i = 8; i >= 0; i--) x.lineTo(...on(i / 8, 2.4 - (i / 8) * 1.2)); x.fill();
  }
  if (!(b.z > ZG)) dibuixaBola();

  // Al tee: el suport, l'anell que convida a picar i el pal que baixa
  if (c < 0.3 && 4 - K.z > PROP) {
    const p = P(0, RB, 4), terra = P(0, 0, 4), r = p.e * RB;
    if (c <= 0) { x.fillStyle = '#ffd29a'; x.fillRect(terra.x - r * 0.13, p.y + r * 0.85, r * 0.26, terra.y - p.y - r * 0.85); }
    if (s === null) for (let k = 0; k < 2; k++) { const u = (t * 0.7 + k * 0.5) % 1; x.strokeStyle = `rgba(255,255,255,${0.7 * (1 - u) * tram(t, 0.8, 1.4)})`; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y, r * (1.25 + u * 1.7), 0, 7); x.stroke(); }
    if (s !== null) {
      const a = s < 0 ? mix(-1.5, 0, tram(s, -0.32, 0) ** 2) : mix(0, 1.25, surt(tram(s, 0, 0.3))), L = H * 0.3, pivot = { x: p.x + r * 0.9, y: p.y - L };
      for (let k = 3; k >= 0; k--) { const aa = a - k * 0.1 * (s < 0 ? 1 : 0.6), hx = pivot.x + Math.sin(-aa) * L - r * 0.9, hy = pivot.y + Math.cos(aa) * L; x.globalAlpha = k ? 0.16 : 1 - tram(s, 0.15, 0.3); x.strokeStyle = '#dbe6e0'; x.lineWidth = 4; x.beginPath(); x.moveTo(pivot.x, pivot.y); x.lineTo(hx, hy); x.stroke(); x.fillStyle = '#10231a'; x.save(); x.translate(hx, hy); x.rotate(aa); x.beginPath(); x.ellipse(r * 1.1, 0, r * 1.5, r * 0.85, 0, 0, 7); x.fill(); x.fillStyle = '#b6e875'; x.fillRect(r * 0.05, -r * 0.6, r * 0.2, r * 1.2); x.restore(); }
      x.globalAlpha = 1;
    }
  }
  // El cop: anell, guspires i ratlles de velocitat
  const imp = tram(c, 0, 0.5); if (imp > 0 && imp < 1 && 4 - K.z > PROP) {
    const p = P(0, RB, 4); x.strokeStyle = `rgba(255,255,255,${0.9 * (1 - imp)})`; x.lineWidth = 4 * (1 - imp) + 1; x.beginPath(); x.ellipse(p.x, p.y, 10 + imp * 110, 5 + imp * 60, 0, 0, 7); x.stroke();
    x.strokeStyle = `rgba(255,236,190,${1 - imp})`; x.lineWidth = 2; for (let i = 0; i < 26; i++) { const a = atzar(i) * 6.2832, d0 = 20 + surt(imp) * W * (0.2 + atzar(i + 4) * 0.5), l = 26 * (1 - imp) + 4; x.beginPath(); x.moveTo(p.x + Math.cos(a) * d0, p.y + Math.sin(a) * d0); x.lineTo(p.x + Math.cos(a) * (d0 + l), p.y + Math.sin(a) * (d0 + l)); x.stroke(); }
  }
  const vent = tram(c, 0.05, 0.4) * (1 - tram(c, 1, 1.7)); if (vent > 0) { x.strokeStyle = `rgba(255,255,255,${0.3 * vent})`; x.lineWidth = 1.5; for (let i = 0; i < 30; i++) { const a = atzar(i + 40) * 6.2832, u = (atzar(i) + c * 1.8) % 1, d0 = W * (0.3 + u * 0.9); x.beginPath(); x.moveTo(W / 2 + Math.cos(a) * d0, H * 0.45 + Math.sin(a) * d0 * 1.4); x.lineTo(W / 2 + Math.cos(a) * d0 * 1.14, H * 0.45 + Math.sin(a) * d0 * 1.6); x.stroke(); } }
  // Dins: una columna de llum surt de la copa
  if (c > DINS - 0.05 && c < AMPLE + 2.6) {
    const u = tram(c, DINS - 0.05, DINS + 0.4), cau = 1 - tram(c, AMPLE + 0.6, AMPLE + 2.6); x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { const a = -1.5708 + (i - 4) * 0.19 + Math.sin(t * 1.3 + i) * 0.05, L = H * 0.75 * surt(u), an = 0.035 + 0.02 * atzar(i); const g3 = x.createLinearGradient(forat.x, forat.y, forat.x + Math.cos(a) * L, forat.y + Math.sin(a) * L); g3.addColorStop(0, `rgba(255,232,170,${0.4 * cau})`); g3.addColorStop(1, 'rgba(255,232,170,0)'); x.fillStyle = g3; x.beginPath(); x.moveTo(forat.x, forat.y); x.lineTo(forat.x + Math.cos(a - an) * L, forat.y + Math.sin(a - an) * L); x.lineTo(forat.x + Math.cos(a + an) * L, forat.y + Math.sin(a + an) * L); x.fill(); }
    for (let k = 0; k < 3; k++) { const o = tram(c, DINS + k * 0.16, DINS + 1.1 + k * 0.16); if (o > 0 && o < 1) { x.strokeStyle = `rgba(255,255,255,${0.8 * (1 - o)})`; x.lineWidth = 3; x.beginPath(); x.ellipse(forat.x, forat.y, surt(o) * W * 0.6, surt(o) * W * 0.19, 0, 0, 7); x.stroke(); } }
    x.restore();
  }
  // Confeti amb els colors del camp, des del forat
  const u = c - AMPLE; if (festa && u > 0 && u < 3.4) { for (let i = 0; i < 120; i++) { const a = -1.5708 + (atzar(i) - 0.5) * 2.2, v = W * (0.5 + atzar(i + 1) * 1.3), k = 1 - Math.exp(-u * 1.7), px = forat.x + (Math.cos(a) * v * k) / 1.5 + Math.sin(u * 3 + i) * 8, py = forat.y + (Math.sin(a) * v * k) / 1.3 + u * u * H * 0.05; x.save(); x.translate(px, py); x.rotate(u * (3 + atzar(i + 2) * 6) + i); x.globalAlpha = lim((3.4 - u) / 0.9); x.fillStyle = ['#ff6b4c', '#a5dc5c', '#ffffff', '#8ed6ea', '#ffd29a'][i % 5]!; x.fillRect(-4.5, -2.5, 9, 5 * Math.abs(Math.cos(u * 7 + i)) + 1); x.restore(); } x.globalAlpha = 1; }
  x.restore();

  // Vora de baix més fosca per al text
  g = x.createLinearGradient(0, H * 0.56, 0, H); g.addColorStop(0, 'rgba(5,32,20,0)'); g.addColorStop(0.45, `rgba(5,32,20,${c > 0 && c < AMPLE ? 0.25 : 0.72})`); g.addColorStop(1, `rgba(5,32,20,${c > 0 && c < AMPLE ? 0.6 : 0.94})`); x.fillStyle = g; x.fillRect(0, H * 0.56, W, H * 0.44);
  // Cinema: les franges del primer pla, el tall fosc que hi entra i la resplendor que en surt
  const franja = H * 0.11 * suau(tram(c, TALL, TALL + 0.3)) * (1 - suau(tram(c, AMPLE, AMPLE + 0.4))); if (franja > 0) { x.fillStyle = '#03170d'; x.fillRect(0, 0, W, franja); x.fillRect(0, H - franja, W, franja); }
  const tall = lim(1 - Math.abs(c - TALL) / 0.12); if (tall > 0) { x.fillStyle = `rgba(3,23,13,${tall})`; x.fillRect(0, 0, W, H); }
  const llum = c < AMPLE ? tram(c, DINS + 0.12, AMPLE) ** 2 : 1 - tram(c, AMPLE, AMPLE + 0.55); if (c > DINS && llum > 0) { x.fillStyle = `rgba(255,246,222,${llum})`; x.fillRect(0, 0, W, H); }
  const vel = 1 - suau(tram(t, 0.05, 0.9)); if (vel > 0) { x.globalAlpha = vel; x.fillStyle = FOSC; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
}
