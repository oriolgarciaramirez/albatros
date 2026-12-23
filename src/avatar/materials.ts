import * as T from 'three';

/** Mapes de relleu de teixits i gomes, fets amb codi. Cada un es fa un sol cop i es comparteix. */
type Mena = 'ripstop' | 'lona' | 'pique' | 'sarja' | 'metxes' | 'cremallera' | 'grip' | 'pell' | 'malla' | 'feltre';
const S = 256, alcades: Record<Mena, (u: number, v: number, r: () => number) => number> = {
  ripstop: (u, v, r) => { const w = Math.sin(u * 64 * Math.PI) * Math.sin(v * 64 * Math.PI) * 0.5, q = Math.max(Math.abs(Math.cos(u * 8 * Math.PI)) ** 60, Math.abs(Math.cos(v * 8 * Math.PI)) ** 60); return 0.45 + w * 0.22 + q * 0.4 + r() * 0.05; },
  lona: (u, v, r) => { const a = Math.floor(u * 32), b = Math.floor(v * 32), p = (a + b) % 2 ? Math.sin((u * 32 - a) * Math.PI) : Math.sin((v * 32 - b) * Math.PI); return 0.25 + 0.65 * p + r() * 0.1; },
  pique: (u, v, r) => { const j = Math.floor(v * 28), x = (u * 28 + (j % 2) * 0.5) % 1 - 0.5, y = (v * 28) % 1 - 0.5; return 0.85 - Math.exp(-(x * x + y * y) * 11) * 0.8 + r() * 0.05; },
  sarja: (u, v, r) => 0.5 + 0.35 * Math.sin((u + v) * 40 * Math.PI) + 0.12 * Math.sin((u - v) * 80 * Math.PI) + r() * 0.06,
  metxes: (u, v, r) => 0.5 + 0.28 * Math.sin((u + 0.015 * Math.sin(v * 6.28)) * 60 * Math.PI) + 0.2 * Math.sin((u + 0.02 * Math.sin(v * 12.57 + 1)) * 26 * Math.PI) + r() * 0.12,
  cremallera: (u, v) => { const y = Math.abs(v - 0.5) * 2, d = ((u * 24) % 1) < 0.55 ? 1 : 0.15; return y < 0.34 ? (((u * 24) % 2 < 1) === v < 0.5 ? d : 0.25) : y < 0.42 ? 0.1 : 0.45; },
  grip: (u, v, r) => { const a = (u * 10 + v * 14) % 1, b = (u * 10 - v * 14 + 40) % 1; return 0.35 + 0.5 * (a > 0.18 && b > 0.18 ? 1 : 0) + r() * 0.05; },
  pell: (u, v, r) => 0.6 + 0.12 * Math.sin(u * 37 + Math.sin(v * 41) * 2) * Math.sin(v * 53 + Math.sin(u * 29) * 2) + r() * 0.22,
  malla: (u, v) => { const j = Math.floor(v * 20), x = (u * 20 + (j % 2) * 0.5) % 1 - 0.5, y = (v * 20) % 1 - 0.5; return Math.hypot(x, y) < 0.3 ? 0 : 0.9; },
  feltre: (_u, _v, r) => r(),
};
const fetes = new Map<Mena, T.DataTexture>();
export function relleuTeixit(m: Mena): T.DataTexture {
  let t = fetes.get(m); if (t) return t;
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, h = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = alcades[m](x / S, y / S, r);
  const d = new Uint8Array(S * S * 4), q = (x: number, y: number) => h[((y + S) % S) * S + ((x + S) % S)]!;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const nx = (q(x - 1, y) - q(x + 1, y)) * 1.6, ny = (q(x, y - 1) - q(x, y + 1)) * 1.6, l = Math.hypot(nx, ny, 1); d.set([127.5 + (127.5 * nx) / l, 127.5 + (127.5 * ny) / l, 127.5 + 127.5 / l, 255], (y * S + x) * 4); }
  t = new T.DataTexture(d, S, S); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; fetes.set(m, t); return t;
}
/** Còpia lleugera amb la seva pròpia repetició. La imatge es comparteix. */
export const teixit = (m: Mena, u: number, v = u) => { const t = relleuTeixit(m).clone(); t.repeat.set(u, v); t.needsUpdate = true; return t; };

/** Plecs de roba: ondulacions de la superfície que segueixen el cos, només per a la llum. `on` diu on se'n fan. */
export function ambPlecs(m: T.MeshPhysicalMaterial, on: string, força = 0.5) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vRep;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRep = position;');
    s.fragmentShader = `varying vec3 vRep;
      float hh(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      float nn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float ona(float a){ return .5 - .5 * cos(6.2832 * a); }
      float plec(vec3 p){ float a = nn(vec3(p.x*.55+p.y*.3, p.y*1.25-abs(p.x)*.45, p.z*.6)), b = nn(vec3(p.x*1.1-p.y*.5, p.y*2.2+abs(p.x)*.8, p.z*1.1)+7.); return ona(a * 1.6) * .7 + ona(b * 1.3) * .3; }\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 p = vRep; float on = ${on}; const vec2 e = vec2(.06, 0.); vec3 g = vec3(plec(p + e.xyy) - plec(p - e.xyy), plec(p + e.yxy) - plec(p - e.yxy), plec(p + e.yyx) - plec(p - e.yyx)) / .12; g = normalMatrix * g; g -= normal * dot(normal, g); normal = normalize(normal - g * on * ${força.toFixed(2)}); }`).replace('uniform vec3 diffuse;', 'uniform vec3 diffuse; uniform mat3 normalMatrix;');
  };
  m.customProgramCacheKey = () => `plecs-${on}-${força}`; return m;
}
