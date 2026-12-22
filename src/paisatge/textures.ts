import * as T from 'three';

/** Textures fetes amb codi: cap imatge de tercers i res per baixar. */
const atzar = (llavor: number) => () => { llavor = (llavor + 0x6d2b79f5) | 0; let t = Math.imul(llavor ^ (llavor >>> 15), 1 | llavor); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export { atzar };
const llenc = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

/** Soroll suau que es repeteix sense costura. R: gra fi. G: clapes. B: ones de sorra. A: soroll mitjà. */
export function texturaSoroll(mida = 256): T.DataTexture {
  const r = atzar(7), d = new Uint8Array(mida * mida * 4);
  const capa = (n: number) => { const g = Float32Array.from({ length: n * n }, r); return (x: number, y: number) => { const u = (x / mida) * n, v = (y / mida) * n, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), q = (k: number, l: number) => g[(l % n) * n + (k % n)]!; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const f = [capa(128), capa(64), capa(32), capa(16), capa(8), capa(4)];
  for (let y = 0; y < mida; y++) for (let x = 0; x < mida; x++) {
    const o = (y * mida + x) * 4, v = f.map((q) => q(x, y));
    d[o] = 255 * (0.55 * r() + 0.3 * v[0]! + 0.15 * v[1]!);
    d[o + 1] = 255 * (0.4 * v[3]! + 0.35 * v[4]! + 0.25 * v[5]!);
    d[o + 2] = 127 + 110 * Math.sin((y / mida) * Math.PI * 2 * 12 + v[4]! * 5 + v[3]! * 2);
    d[o + 3] = 255 * (0.5 * v[1]! + 0.3 * v[2]! + 0.2 * v[3]!);
  }
  const t = new T.DataTexture(d, mida, mida); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
/** Relleu de l'aigua: ones petites en totes direccions */
export function normalAigua(mida = 256): T.DataTexture {
  const r = atzar(21), ones = Array.from({ length: 26 }, () => { const k = 2 + Math.floor(r() * 13), l = Math.floor((r() - 0.5) * 18); return { k, l, f: r() * 6.28, a: 1 / (4 + Math.hypot(k, l)) }; }), d = new Uint8Array(mida * mida * 4);
  for (let y = 0; y < mida; y++) for (let x = 0; x < mida; x++) { let dx = 0, dy = 0; for (const o of ones) { const c = Math.cos(((o.k * x + o.l * y) / mida) * 6.2832 + o.f) * o.a; dx += c * o.k; dy += c * o.l; } const n = new T.Vector3(-dx * 0.09, -dy * 0.09, 1).normalize(); d.set([127.5 + 127.5 * n.x, 127.5 + 127.5 * n.y, 127.5 + 127.5 * n.z, 255], (y * mida + x) * 4); }
  const t = new T.DataTexture(d, mida, mida); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** Dos poms de fulles: a l'esquerra d'arbre de fulla ampla, a la dreta de pi. Vores foradades perquè el cel hi passi. */
export function texturaFulles(): T.CanvasTexture {
  const S = 512, [c, x] = llenc(S * 2, S), r = atzar(3);
  const fulla = (px: number, py: number, a: number, l: number, g: number, llum: number) => { const k = Math.min(255, Math.max(0, llum)); x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${k},${k},${k * 0.94})`; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -g * 1.5, l, 0); x.quadraticCurveTo(0, g * 1.5, -l, 0); x.fill(); x.restore(); };
  // Branquillons: cada un porta un grapat de fulles, i entre branquillons queda aire
  const branques = Array.from({ length: 58 }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * S * 0.36; return { x: S / 2 + Math.cos(a) * d, y: S / 2 + Math.sin(a) * d, a: a + (r() - 0.5) * 1.4, l: 34 + r() * 44 }; });
  branques.forEach((b, k) => { const t = k / branques.length; for (let i = 0; i < 26; i++) { const u = r(), w = (r() - 0.5) * 34 * (1 - u * 0.5); fulla(b.x + Math.cos(b.a) * b.l * u - Math.sin(b.a) * w, b.y + Math.sin(b.a) * b.l * u + Math.cos(b.a) * w, b.a + (r() - 0.5) * 2.4, 7 + r() * 7, 3 + r() * 2.6, 82 + t * 78 + r() * 88 - (b.y / S) * 34); } });
  for (let k = 0; k < 120; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * S * 0.37, px = S * 1.5 + Math.cos(a) * d, py = S / 2 + Math.sin(a) * d * 0.78, t = k / 120, v = r() * 0.7 - 0.35; for (let j = 0; j < 30; j++) { const b = -Math.PI / 2 + v + (r() - 0.5) * 2.7, l = 26 + r() * 30; fulla(px + (Math.cos(b) * l) / 2, py + (Math.sin(b) * l) / 2, b, l / 2, 1.3, 70 + t * 84 + r() * 84); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Un tuf d'herba alta per al primer pla */
export function texturaHerba(): T.CanvasTexture {
  const [c, x] = llenc(128, 128), r = atzar(11);
  for (let k = 0; k < 46; k++) { const b = 22 + r() * 84, h = 46 + r() * 74, dx = (r() - 0.5) * 52, l = 110 + r() * 130; const g = x.createLinearGradient(0, 128, 0, 128 - h); g.addColorStop(0, `rgb(${l * 0.55},${l * 0.55},${l * 0.55})`); g.addColorStop(1, `rgb(${l},${l},${l})`); x.fillStyle = g; x.beginPath(); x.moveTo(b - 2.6, 128); x.quadraticCurveTo(b + dx * 0.2, 128 - h * 0.6, b + dx, 128 - h); x.quadraticCurveTo(b + dx * 0.3 + 3, 128 - h * 0.5, b + 2.6, 128); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
