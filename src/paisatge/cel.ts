import * as T from 'three';

export type Llum = 'mati' | 'dia' | 'tarda' | 'vespre';
type Paleta = { zenit: string; mig: string; horitzo: string; sol: string; llum: number; ambient: number; altura: number; costat: number; boira: string; nuvol: string; ombra: string; exposicio: number };
/** Cada hora del dia té la seva llum. L'angle del sol és respecte de la direcció del forat, perquè mai no quedi a contrallum pla. */
export const PALETES: Record<Llum, Paleta> = {
  mati: { zenit: '#4d86c4', mig: '#a9cbe6', horitzo: '#ffe6c9', sol: '#ffdcae', llum: 3.5, ambient: 0.62, altura: 20, costat: -62, boira: '#dfe3df', nuvol: '#fff6ea', ombra: '#b7c2d3', exposicio: 0.98 },
  dia: { zenit: '#2f6fb8', mig: '#7fb2dd', horitzo: '#dcebf3', sol: '#fff2dc', llum: 4.1, ambient: 0.6, altura: 38, costat: -48, boira: '#cfe0e9', nuvol: '#ffffff', ombra: '#b9c9da', exposicio: 0.92 },
  tarda: { zenit: '#3f6fae', mig: '#c9b9b6', horitzo: '#ffc988', sol: '#ffbe78', llum: 3.9, ambient: 0.55, altura: 13, costat: 58, boira: '#eccdae', nuvol: '#ffe3c2', ombra: '#a08ea6', exposicio: 0.98 },
  vespre: { zenit: '#1b2f58', mig: '#6d6a92', horitzo: '#f0a377', sol: '#ffae86', llum: 3.1, ambient: 0.95, altura: 11, costat: 40, boira: '#a28fa0', nuvol: '#d9a9a0', ombra: '#5d5878', exposicio: 1.25 },
};
export const llumDe = (h: number): Llum => (h >= 6 && h < 10 ? 'mati' : h >= 10 && h < 16 ? 'dia' : h >= 16 && h < 19 ? 'tarda' : 'vespre');

/** Cúpula de cel amb degradat, sol i núvols, i una anella de serres llunyanes. */
export function creaCel(p: Paleta, dirSol: T.Vector3) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: true,
    uniforms: { a: { value: new T.Color(p.zenit) }, b: { value: new T.Color(p.mig) }, c: { value: new T.Color(p.horitzo) }, n: { value: new T.Color(p.nuvol) }, o: { value: new T.Color(p.ombra) }, so: { value: new T.Color(p.sol) }, d: { value: dirSol.clone().normalize() }, se: { value: new T.Color(p.boira) } },
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: /* glsl */ `
      varying vec3 v; uniform vec3 a,b,c,n,o,so,d,se;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float no(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float s=0.0, k=0.5; for(int i=0;i<5;i++){ s+=k*no(p); p=p*2.03+vec2(3.1,1.7); k*=0.5; } return s; }
      void main(){
        vec3 q = normalize(v); float y = max(q.y, 0.0);
        vec3 col = mix(c, b, smoothstep(0.0, 0.17, y)); col = mix(col, a, smoothstep(0.1, 0.72, y));
        float s = max(dot(q, d), 0.0);
        col += so * (pow(s, 6.0) * 0.16 + pow(s, 48.0) * 0.3 + smoothstep(0.9994, 0.9998, s) * 5.0);
        if (q.y > 0.02) {
          vec2 w = q.xz / (q.y + 0.16) * 1.25; float f = fb(w), m = smoothstep(0.5, 0.74, f) * smoothstep(0.02, 0.2, q.y), l = smoothstep(0.42, 0.7, fb(w + d.xz * 0.13));
          col = mix(col, mix(n + so * 0.12 * pow(s, 4.0), o, l * 0.62), m * 0.85);
        }
        // Serres: dues siluetes que es fonen amb la calitja
        float an = atan(q.x, q.z);
        for (int i = 0; i < 2; i++) { float k = float(i), e = 0.026 + k * -0.010 + (0.034 - k * 0.012) * (no(vec2(an * (3.0 + k * 2.6) + 9.0 * k, k)) * 0.7 + no(vec2(an * (9.0 + k * 7.0), 4.0 + k)) * 0.3); float m = smoothstep(e + 0.0016, e - 0.0016, q.y); col = mix(col, mix(se, o * 0.72 + vec3(0.02, 0.06, 0.04), 0.34 + k * 0.2), m); }
        col = mix(col, se, smoothstep(0.012, -0.02, q.y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new T.Mesh(new T.SphereGeometry(1, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10;
  return m;
}
