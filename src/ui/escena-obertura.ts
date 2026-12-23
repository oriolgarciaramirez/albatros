/** L'obertura: un forat a trenc d'alba, travessat pel riu, amb Montserrat al fons. És un sol dibuix en funció del temps,
 *  amb una càmera en perspectiva feta a mà: sense 3D ni fitxers, perquè surti fluid a la primera obertura, encara sense res desat. */
type X = CanvasRenderingContext2D;
export const DURADA = 6.4;
/** El color de la pantalla d'arrencada d'iOS: el primer fotograma hi enllaça */
export const FOSC = '#0b3d25';

const lim = (v: number) => Math.max(0, Math.min(1, v)), tram = (t: number, a: number, b: number) => lim((t - a) / (b - a)), suau = (u: number) => u * u * (3 - 2 * u), surt = (u: number) => 1 - (1 - u) ** 3, mix = (a: number, b: number, u: number) => a + (b - a) * u;
const atzar = (n: number) => { const s = Math.sin(n * 91.7 + 13.13) * 43758.5453; return s - Math.floor(s); };

const COP = 1.15, CAU = 3.95, RODA = 4.55, DINS = 5.25, ZG = 150;
const riuX = (z: number) => 15 * Math.sin(z / 23 + 1.1) + 3 * Math.sin(z / 9);
const carrerX = (z: number) => 5 * Math.sin(z / 44);
/** Passat el green, el riu el volta per darrere: és el que es veu al final */
const MEANDRE: [number, number][] = (() => { const C: [number, number][] = [[riuX(130), 130], [riuX(136), 136], [22, 146], [23, 162], [8, 170], [-12, 169], [-30, 178], [-55, 196]], out: [number, number][] = []; for (let i = 0; i + 1 < C.length; i++) for (let k = 0; k < 8; k++) { const u = k / 8, a = C[Math.max(0, i - 1)]!, b = C[i]!, c = C[i + 1]!, d = C[Math.min(C.length - 1, i + 2)]!; out.push([0, 1].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * u + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * u * u + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * u * u * u)) as [number, number]); } out.push(C.at(-1)!); return out; })();

/** On és la bola a cada instant */
export function bola(t: number): { x: number; y: number; z: number; dins: boolean } {
  if (t < COP) return { x: 0, y: 0.35, z: 4, dins: false };
  if (t < CAU) { const u = tram(t, COP, CAU), v = mix(u, surt(u), 0.35); return { x: 7 * Math.sin(Math.PI * v), y: 0.35 + 104 * v * (1 - v), z: mix(4, ZG - 8, v), dins: false }; }
  if (t < RODA) { const u = tram(t, CAU, RODA); return { x: mix(0, -0.6, u), y: 0.35 + 3.2 * Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u), z: mix(ZG - 8, ZG - 3.6, u), dins: false }; }
  const u = surt(tram(t, RODA, DINS)); return { x: mix(-0.6, 0, u), y: 0.35, z: mix(ZG - 3.6, ZG, u), dins: t >= DINS };
}
export function camera(t: number) {
  const u = suau(tram(t, COP + 0.12, CAU + 0.5));
  return { x: 3 * Math.sin(Math.PI * u), y: 8.5 + 11 * Math.sin(Math.PI * u), z: mix(-13, ZG - 25, u) };
}

export function pintaObertura(x: X, W: number, H: number, t: number) {
  const K = camera(t), f = W * 0.98, hz = H * 0.385, PROP = 2.2;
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
  const av = suau(tram(t, COP, CAU + 0.5)), ms = 1 + av * 0.14, base = hz + 2;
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
  const forat = P(0, 0, ZG), dF = ZG - K.z, b = bola(t);
  const dibuixaBola = () => {
    if (b.dins) return; const p = P(b.x, b.y, b.z), terra = P(b.x, 0, b.z), r = Math.max(2.6, Math.min(11, p.e * 0.42));
    x.fillStyle = `rgba(3,25,14,${0.4 * lim(1 - b.y / 30)})`; x.beginPath(); x.ellipse(terra.x, terra.y, r * 1.2, r * 0.45, 0, 0, 7); x.fill();
    if (t > COP && t < CAU + 0.25) { x.lineCap = 'round'; let abans = p; for (let i = 1; i <= 16; i++) { const q = bola(t - i * 0.028); if (q.z - K.z < PROP) break; const s = P(q.x, q.y, q.z); x.strokeStyle = `rgba(255,255,255,${0.62 * (1 - i / 17)})`; x.lineWidth = r * 1.5 * (1 - i / 18); x.beginPath(); x.moveTo(abans.x, abans.y); x.lineTo(s.x, s.y); x.stroke(); abans = s; } }
    x.fillStyle = '#ffffff'; x.shadowColor = 'rgba(255,255,255,.75)'; x.shadowBlur = 10; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); x.shadowBlur = 0;
  };
  if (dF > PROP) {
    const e = forat.e; x.fillStyle = '#0d4a2b'; x.beginPath(); x.ellipse(forat.x, forat.y, e * 0.95, e * 0.34, 0, 0, 7); x.fill();
    const toc = t > DINS ? Math.sin((t - DINS) * 17) * Math.exp(-(t - DINS) * 3.2) : 0, alt = 8.2, dalt = { x: forat.x + toc * e * 0.55, y: forat.y - alt * e };
    if (b.z > ZG) dibuixaBola();
    x.strokeStyle = '#f4f7f4'; x.lineWidth = Math.max(1.5, e * 0.2); x.lineCap = 'round'; x.beginPath(); x.moveTo(forat.x, forat.y); x.quadraticCurveTo(forat.x, forat.y - alt * e * 0.55, dalt.x, dalt.y); x.stroke();
    const on = (u: number, v: number) => [dalt.x + u * 3.8 * e, dalt.y + v * e + Math.sin(u * 5 - t * 6) * u * e * (0.28 + Math.abs(toc) * 0.6)] as const;
    x.fillStyle = '#ff6b4c'; x.beginPath(); x.moveTo(...on(0, 0.1)); for (let i = 1; i <= 8; i++) x.lineTo(...on(i / 8, 0.1 + (i / 8) * 1.1)); for (let i = 8; i >= 0; i--) x.lineTo(...on(i / 8, 2.4 - (i / 8) * 1.2)); x.fill();
  }
  if (!(b.z > ZG)) dibuixaBola();

  // El cop: un anell a l'impacte
  const imp = tram(t, COP, COP + 0.45); if (imp > 0 && imp < 1) { const p = P(0, 0.35, 4); x.strokeStyle = `rgba(255,255,255,${0.8 * (1 - imp)})`; x.lineWidth = 3; x.beginPath(); x.ellipse(p.x, p.y, 8 + imp * 60, 3 + imp * 22, 0, 0, 7); x.stroke(); }
  // Dins: ones al green i confeti amb els colors del camp
  if (t > DINS) {
    for (let k = 0; k < 2; k++) { const u = tram(t, DINS + k * 0.18, DINS + 1 + k * 0.18); if (u > 0 && u < 1) { x.strokeStyle = `rgba(255,255,255,${0.85 * (1 - u)})`; x.lineWidth = 3; x.beginPath(); x.ellipse(forat.x, forat.y, surt(u) * W * 0.38, surt(u) * W * 0.12, 0, 0, 7); x.stroke(); } }
    const u = t - DINS; if (u < 2.4) for (let i = 0; i < 46; i++) { const a = -1.5708 + (atzar(i) - 0.5) * 2.1, v = W * (0.45 + atzar(i + 1) * 0.75), px = forat.x + Math.cos(a) * v * (1 - Math.exp(-u * 1.8)) / 1.4, py = forat.y + (Math.sin(a) * v * (1 - Math.exp(-u * 1.8))) / 1.4 + u * u * H * 0.055; x.save(); x.translate(px, py); x.rotate(u * (3 + atzar(i + 2) * 6) + i); x.globalAlpha = lim((2.4 - u) / 0.8); x.fillStyle = ['#ff6b4c', '#a5dc5c', '#ffffff', '#8ed6ea', '#ffd29a'][i % 5]!; x.fillRect(-3.5, -2, 7, 4 * Math.abs(Math.cos(u * 7 + i)) + 1); x.restore(); }
    x.globalAlpha = 1;
  }

  // Vora de baix més fosca per al text, i entrada des del color d'arrencada
  g = x.createLinearGradient(0, H * 0.56, 0, H); g.addColorStop(0, 'rgba(5,32,20,0)'); g.addColorStop(0.45, 'rgba(5,32,20,.72)'); g.addColorStop(1, 'rgba(5,32,20,.94)'); x.fillStyle = g; x.fillRect(0, H * 0.56, W, H * 0.44);
  const vel = 1 - suau(tram(t, 0.05, 0.9)); if (vel > 0) { x.globalAlpha = vel; x.fillStyle = FOSC; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
}
