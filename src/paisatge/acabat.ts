import * as T from 'three';

/**
 * L'acabat de càmera del vídeo i de les imatges: l'escena es dibuixa amb tota la llum que té i després passa per un objectiu de mentida.
 * Enfocament segons la distància, resplendor als blancs, contrast suau i vores una mica fosques. Es fa a cada imatge, sense cap arxiu.
 */
export type Objectiu = { /** Metres fins on està enfocat */ focus: number; /** 0: tot nítid. 1: molt desenfocat lluny del focus */ obertura: number };
const VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function creaAcabat(r: T.WebGLRenderer) {
  const op = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }, A = new T.WebGLRenderTarget(4, 4, { ...op, samples: 4 }), B = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { ...op, depthBuffer: false })); A.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  const s = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; s.add(q);
  const brilla = new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null as T.Texture | null }, p: { value: new T.Vector2() }, ll: { value: 1 } }, vertexShader: VERT, fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform vec2 p; uniform float ll; void main(){ vec3 a = vec3(0.); float w = 0.; for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) / 9.); vec3 q = min(texture2D(t, v + p * float(i)).rgb, vec3(6.)); if (ll > 0.) q *= smoothstep(.9, 2.2, max(q.r, max(q.g, q.b))); a += q * k; w += k; } gl_FragColor = vec4(a / w, 1.); }' });
  const lent = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: A.texture }, z: { value: A.depthTexture }, b: { value: B[1]!.texture }, px: { value: new T.Vector2() }, nf: { value: new T.Vector2() }, focus: { value: 10 }, ob: { value: 0 }, R: { value: 1 } }, vertexShader: VERT, fragmentShader: /* glsl */ `
    varying vec2 v; uniform sampler2D t, z, b; uniform vec2 px, nf; uniform float focus, ob, R;
    float dist(vec2 u){ float d = texture2D(z, u).r * 2. - 1.; return 2. * nf.x * nf.y / (nf.y + nf.x - d * (nf.y - nf.x)); }
    float cercle(float d){ return clamp(ob * abs(1. - focus / d) * (d < focus ? 1.25 : 1.) - .02, 0., 1.); }
    void main(){
      float d0 = dist(v), c0 = cercle(d0); vec3 a = texture2D(t, v).rgb; float w = 1.;
      if (ob > .001) for (int i = 1; i <= 56; i++) { float f = float(i), r = sqrt(f / 56.), an = f * 2.39996; vec2 o = vec2(cos(an), sin(an)) * r; vec2 u = v + o * R * px; float d = dist(u), k = cercle(d); // Un punt de darrere nítid no taca el de davant
        float m = d > d0 ? min(k, c0 * 2.) : k; float p = smoothstep(r - .12, r + .02, m); vec3 q = texture2D(t, u).rgb; p *= 1. + .8 * smoothstep(1., 3., max(q.r, max(q.g, q.b))) * k; a += min(q, vec3(8.)) * p; w += p; }
      a /= w; a += texture2D(b, v).rgb * .13;
      gl_FragColor = vec4(a, 1.);
      #include <tonemapping_fragment>
      vec3 x = gl_FragColor.rgb; float l = dot(x, vec3(.2126, .7152, .0722)); x = mix(vec3(l), x, 1.16); x = mix(x, x * x * (3. - 2. * x), .2); x *= mix(vec3(.965, 1.0, 1.035), vec3(1.035, 1.005, .955), smoothstep(.1, .75, l));
      vec2 e = (v - .5) * vec2(1., .9); x *= 1. - .34 * smoothstep(.2, .66, dot(e, e) * 1.6); gl_FragColor = vec4(x, 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
    }` });
  let W = 0, H = 0; const passa = (m: T.Material, on: T.WebGLRenderTarget | null) => { q.material = m; r.setRenderTarget(on); r.render(s, c); };
  return {
    dibuixa(esc: T.Scene, cam: T.PerspectiveCamera, o: Objectiu) {
      const m = r.getDrawingBufferSize(new T.Vector2()); if (m.x !== W || m.y !== H) { W = m.x; H = m.y; A.setSize(W, H); for (const x of B) x.setSize(Math.ceil(W / 6), Math.ceil(H / 6)); }
      const abans = r.shadowMap.autoUpdate; r.setRenderTarget(A); r.clear(); r.render(esc, cam); r.shadowMap.autoUpdate = false;
      brilla.uniforms.t!.value = A.texture; brilla.uniforms.ll!.value = 1; brilla.uniforms.p!.value.set(6 / W, 0); passa(brilla, B[0]!); brilla.uniforms.t!.value = B[0]!.texture; brilla.uniforms.ll!.value = 0; brilla.uniforms.p!.value.set(0, 6 / H); passa(brilla, B[1]!);
      const u = lent.uniforms; u.px!.value.set(1 / W, 1 / H); u.nf!.value.set(cam.near, cam.far); u.focus!.value = o.focus; u.ob!.value = o.obertura; u.R!.value = Math.min(W, H) * 0.021; passa(lent, null); r.shadowMap.autoUpdate = abans;
    },
    llenca() { A.depthTexture?.dispose(); A.dispose(); B.forEach((x) => x.dispose()); brilla.dispose(); lent.dispose(); q.geometry.dispose(); },
  };
}
