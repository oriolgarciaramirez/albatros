import * as T from 'three';
import { carregaFigura, URL_AVATAR, type Figura } from './dades';
import type { Avatar } from '../tipus';
import { teixit } from './materials';

export type Cos = {
  grup: T.Group; ossos: Record<string, T.Bone>; repos: Record<string, T.Vector3>; f: Figura; llenca: () => void;
  /** Canvia només els colors: cap malla ni cap textura no es torna a fer */ pinta: (a: Avatar) => void;
  /** Cap on miren els ulls, en radians: costat (positiu, cap a +X) i alçada */ mirada: (costat: number, alt: number) => void;
  /** Mà esquerra: 0 agafa un pal, `puny` la tanca del tot i `relax` la deixa penjar oberta. La dreta sempre agafa. */ mans: (puny: number, relax: number) => void;
  /** 0 a 1: parpelles tancades i somriure */ cara: (tanca: number, somriu: number) => void;
};
const PENGEN = new Set(['llarg', 'cua', 'mitja']);

const imatges = new Map<string, Promise<T.Texture>>();
/** Cada textura es baixa i es descodifica un sol cop, i la comparteixen totes les figures */
function imatge(nom: string, color = false): Promise<T.Texture> {
  let p = imatges.get(nom);
  if (!p) { p = new T.TextureLoader().loadAsync(`${URL_AVATAR}${nom}.webp`).then((t) => { t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; return t; }); p.catch(() => imatges.delete(nom)); imatges.set(nom, p); }
  return p;
}
const SOROLL = 'float hs(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); } float ns(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }\n';
type Uniforms = Record<string, { value: unknown }>;
/** Afegeix trossos propis als materials de three.js. `vRep` és la posició en repòs i `vTint`, les màscares de la pell. */
function retoca(m: T.MeshPhysicalMaterial, clau: string, u: Uniforms, o: { color?: string; normal?: string; vertex?: string; tint?: boolean }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); const dec = Object.entries(u).map(([k, v]) => `uniform ${typeof v.value === 'number' ? 'float' : 'vec3'} ${k};`).join('');
    s.vertexShader = `varying vec3 vRep;${dec}${o.tint ? 'attribute vec4 tint; varying vec4 vTint;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvRep = position;${o.tint ? 'vTint = tint;' : ''}${o.vertex ?? ''}`);
    s.fragmentShader = `varying vec3 vRep;${dec}${o.tint ? 'varying vec4 vTint;' : ''}${SOROLL}` + s.fragmentShader.replace('#include <map_fragment>', o.color ?? '#include <map_fragment>').replace('#include <normal_fragment_maps>', o.normal ?? '#include <normal_fragment_maps>');
  };
  m.customProgramCacheKey = () => clau;
}
const lin = (c: string) => new T.Color(c);

export async function creaCos(a: Avatar): Promise<Cos> {
  const ambBarret = a.barret !== 'cap', malla = a.cabell === 'cap' || a.cabell === 'rapat' || (ambBarret && a.barret === 'gorra' && !PENGEN.has(a.cabell)) ? null : a.cabell;
  const [f, tPell, tRoba, tSab, tUll, tCelles, tPest, tCab] = await Promise.all([
    carregaFigura(a.sexe, a.pes, a.muscul, malla, (n) => n !== 'guantL' || a.guant), imatge(`pell-${a.sexe}`), imatge(`roba-${a.sexe}`), imatge('sabata'), imatge('ull', true), imatge(`celles-${a.sexe}`), imatge('pestanyes'), malla ? imatge(`cab-${malla}`) : null,
  ]);
  const grup = new T.Group(), llença: { dispose(): void }[] = [], reg = <X extends { dispose(): void }>(x: X) => { llença.push(x); return x; };
  const os: T.Bone[] = f.ossos.map((n, i) => { const b = new T.Bone(); b.name = n; const p = f.meta.j[i]!, q = f.pare[i]! < 0 ? [0, 0, 0] : f.meta.j[f.pare[i]!]!; b.position.set(p[0] - q[0]!, p[1] - q[1]!, p[2] - q[2]!); return b; });
  os.forEach((b, i) => { const p = f.pare[i]!; if (p >= 0) os[p]!.add(b); });
  grup.add(os[0]!); grup.updateMatrixWorld(true);
  const esq = new T.Skeleton(os); reg(esq);
  const mat = (color: string, o: T.MeshPhysicalMaterialParameters = {}) => reg(new T.MeshPhysicalMaterial({ color, roughness: 0.5, ...o })), tex = (...q: Parameters<typeof teixit>) => reg(teixit(...q));
  const { cap, ulls } = f.meta, u = cap.u, teCabell = a.cabell !== 'cap';

  // Pell: la textura porta porus, ombres, llavis i galtes; el to el posa l'usuari
  const uPel = { value: lin(a.colorCabell) }, uClosca = { value: teCabell ? (a.cabell === 'rapat' ? 0.78 : 0.86) : 0 }, uBarba = { value: { cap: 0, ombra: 0.34, curta: 0.86, plena: 0.9, bigoti: 0.12, perilla: 0.12 }[a.barba] };
  const pell = mat(a.pell, { roughness: 0.56, map: tPell, sheen: 0.3, sheenRoughness: 0.5, specularIntensity: 0.6 });
  retoca(pell, `pell3-${a.sexe}`, { uPel, uClosca, uBarba }, { tint: true, color: `
    { vec3 q = texture2D(map, vMapUv).rgb * 1.7; float calb = vTint.r * (1. - step(.01, uClosca)); q = mix(q, vec3(dot(q, vec3(.34)) * .25 + .74), calb); diffuseColor.rgb *= pow(q, vec3(2.2));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${a.sexe === 'd' ? 'vec3(.92, .52, .54)' : 'vec3(.95, .74, .73)'}, vTint.b * ${a.sexe === 'd' ? '.75' : '.5'});
      float gra = .72 + .28 * smoothstep(.25, .75, ns(vRep * 46.)); diffuseColor.rgb = mix(diffuseColor.rgb, uPel, clamp(vTint.r * uClosca + vTint.g * uBarba * gra, 0., .9)); diffuseColor.rgb *= 1. - .45 * vTint.a; }` });
  pell.normalMap = tex('pell', 9); pell.normalScale = new T.Vector2(0.12, 0.12);

  // Cabell: clapes amb transparència i un reflex que segueix la corba del cap
  const uCab = { value: lin(a.colorCabell) }, PEL = `{ vec4 q = texture2D(map, vMapUv); diffuseColor.a *= q.a; diffuseColor.rgb = uCab * (.22 + q.r * 1.75); }`;
  const deCabell = (t: T.Texture | null, clau: string, o: T.MeshPhysicalMaterialParameters = {}) => { const m = mat('#ffffff', { map: t, roughness: 0.52, side: T.DoubleSide, alphaTest: 0.6, sheen: 0.4, sheenRoughness: 0.35, sheenColor: lin(a.colorCabell).lerp(lin('#fff'), 0.3), specularIntensity: 0.6, ...o }); retoca(m, clau, { uCab }, { color: PEL }); return m; };
  const VEL = { alphaTest: 0.01, transparent: true, depthWrite: false }, cabell = tCab ? deCabell(tCab, 'cab2') : null, cabellVel = tCab ? deCabell(tCab, 'cab2', VEL) : null, celles = deCabell(tCelles, 'cab2', { ...VEL, roughness: 0.9, sheen: 0, opacity: 0.85 });
  const pestanyes = mat('#1a1210', { map: tPest, roughness: 0.9, side: T.DoubleSide, ...VEL, opacity: a.sexe === 'd' ? 0.8 : 0.45 }); retoca(pestanyes, 'pest2', {}, { color: 'diffuseColor.a *= texture2D(map, vMapUv).a;' });

  // Roba: plecs de debò a la textura (vermell i verd), ombres i costures (blau), i el punt del teixit a sobre
  const J = f.meta.j, y = (n: string) => J[f.ossos.indexOf(n)]![1], malucs = y('arrel'), pit = y('bra.L');
  const deRoba = (c: string, t: T.Texture, clau: string, punt: string, plec: string, o: T.MeshPhysicalMaterialParameters = {}) => {
    const m = mat(c, { roughness: 0.82, normalMap: t, side: T.DoubleSide, sheen: 0.4, sheenRoughness: 0.6, sheenColor: lin(c).lerp(lin('#fff'), 0.35), specularIntensity: 0.4, ...o });
    retoca(m, clau, { uMal, uPit }, { color: `{ float ao = texture2D(normalMap, vNormalMapUv).b; diffuseColor.rgb *= mix(.42, 1.06, smoothstep(.15, .98, ao)); }`, normal: `
      { vec3 mapN; mapN.xy = texture2D(normalMap, vNormalMapUv).xy * 2. - 1.; float lluny = clamp(1.3 - fwidth(vNormalMapUv.x) * 420., 0., 1.); vec2 g = vNormalMapUv * ${punt}; mapN.xy = mapN.xy * normalScale + ${clau.startsWith('polo') ? 'vec2(sin(g.x + 1.57 * step(0., sin(g.y * .5))) * cos(g.y), cos(g.x) * sin(g.y))' : 'vec2(sin(g.x + g.y), sin(g.x + g.y))'} * .10 * lluny;
        vec3 p = vRep * vec3(.8, 1.5, .8) + vec3(0., abs(vRep.x) * -.5, 0.); const vec2 e = vec2(.09, 0.); float n0 = ns(p); mapN.xy += vec2(ns(p + e.xyy) - n0, ns(p + e.yxy) - n0) * (${plec});
        mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN); }` }); return m;
  };
  const h = a.sexe === 'h', banda = (c: string, w: string) => `exp(-pow((vRep.y - ${c}) / ${w}, 2.))`, uMal = { value: malucs }, uPit = { value: pit }, uU = { value: u }, uUll = { value: new T.Vector3(...ulls[0]!.c) }, uUllR = { value: ulls[0]!.r };
  const polo = deRoba(a.colors.polo, tRoba, `polo2-${a.sexe}`, '900.', `${h ? '.9' : '2.6'} * (.25 + ${banda('uMal - .8', '1.')} + .5 * ${banda('uPit + 1.', '.9')} * smoothstep(.8, 1.9, abs(vRep.x)))`, { normalScale: new T.Vector2(1.15, 1.15) });
  const pant = deRoba(a.colors.pantalo, tRoba, 'pant2', '1300.', '.25', { normalScale: new T.Vector2(1.25, 1.25) });
  const coll = mat(a.colors.coll, { side: T.DoubleSide, roughness: 0.8, normalMap: tex('pique', 3.4), normalScale: new T.Vector2(0.35, 0.35), sheen: 0.4, sheenColor: lin(a.colors.coll).lerp(lin('#fff'), 0.35) });
  const uSola = { value: lin(a.colors.sola) }, sab = mat(a.colors.sabata, { roughness: 0.42, normalMap: tSab, clearcoat: 0.25, clearcoatRoughness: 0.4, side: T.DoubleSide });
  retoca(sab, 'sab2', { uSola }, { color: `{ vec2 q = vNormalMapUv; float ll = texture2D(normalMap, q).b / .745; float mitjo = step(.832, q.x) * step(.74, q.y), so = step(.735, q.y) * (1. - mitjo), vora = smoothstep(.70, .76, length((q - vec2(.36, .36)) * vec2(1.05, 1.1)) * 1.9) * (1. - so) * (1. - mitjo) * step(q.x, .62); diffuseColor.rgb = mix(mix(diffuseColor.rgb, uSola, so), vec3(.86), mitjo) * mix(1., ll, .8 - .5 * mitjo); }`,
    normal: '{ vec3 mapN; mapN.xy = (texture2D(normalMap, vNormalMapUv).xy * 2. - 1.) * normalScale * .8; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN); }' });
  const guant = mat(a.colors.guant, { roughness: 0.62, side: T.DoubleSide, sheen: 0.3 });
  // Les ombres entre els dits són el que fa que sembli una mà i no una manyopla
  retoca(guant, 'guant2', {}, { tint: true, color: '{ float so = smoothstep(.05, .55, vTint.r); diffuseColor.rgb *= mix(vec3(.86, .865, .87), vec3(.30, .32, .36), so); float punt = .5 + .5 * sin(vRep.x * 95.) * sin(vRep.y * 95.); diffuseColor.rgb *= .955 + .045 * punt; }' });
  // Ulls: esclera i iris de la textura. L'iris és gris i pren el color triat
  const uIris = { value: lin(a.ulls) }, uMirada = { value: new T.Vector3() }, ull = mat('#ffffff', { map: tUll, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.4 });
  retoca(ull, 'ull3', { uIris, uUll, uUllR, uMirada }, { vertex: `{ vec3 cu = vec3(sign(position.x) * uUll.x, uUll.yz), qu = transformed - cu; float ca = cos(uMirada.x), sa = sin(uMirada.x), cb = cos(uMirada.y), sb = sin(uMirada.y); qu = vec3(qu.x, cb * qu.y + sb * qu.z, -sb * qu.y + cb * qu.z); qu = vec3(ca * qu.x + sa * qu.z, qu.y, -sa * qu.x + ca * qu.z); transformed = cu + qu; }`, color: `{ vec4 q = texture2D(map, vMapUv); float d = min(distance(vMapUv, vec2(.2925, .29)), distance(vMapUv, vec2(.7075, .7025))), m = smoothstep(.121, .106, d), l = dot(q.rgb, vec3(.5, .4, .1)); float nina = smoothstep(.034, .040, d); q.rgb = mix(q.rgb * vec3(1.02, .99, .97), uIris * (.35 + l * 9.) * (.55 + .45 * smoothstep(.115, .085, d)), m); q.rgb *= mix(1., nina, step(d, .06)); float ombraP = 1. - smoothstep(uUll.y - uUllR * .1, uUll.y + uUllR * .75, vRep.y); diffuseColor.rgb *= q.rgb * mix(.34, .8, ombraP); }` });
  const cornia = mat('#ffffff', { transparent: true, opacity: 0.02, roughness: 0.03, clearcoat: 0.6, clearcoatRoughness: 0.02, depthWrite: false, envMapIntensity: 0.6 });

  const M: Record<string, T.Material | null> = { pell, polo, coll, pantalo: pant, sabates: sab, guantL: guant, celles, pestanyes, ulls: ull, pel: null }, gestos: T.SkinnedMesh[] = [], dits: { m: T.SkinnedMesh; i: number }[] = [];
  const penja = (g: T.BufferGeometry, m: T.Material, nom: string, ombra = true) => { const x = new T.SkinnedMesh(g, m); x.bind(esq, new T.Matrix4()); x.castShadow = ombra; x.receiveShadow = true; x.frustumCulled = false; x.name = nom; grup.add(x); const nm = g.morphAttributes.position?.length ?? 0; if (nm && nom !== 'guantL') gestos.push(x); if (nom === 'guantL' || nm > 2) dits.push({ m: x, i: nm - 2 }); return x; };
  if (f.parts.pell && f.parts.polo) amaga(f.parts.pell, f.parts.polo, f);
  if (f.parts.sabates && f.parts.pantalo) mitjons(f.parts.sabates, f.parts.pantalo, f);
  const y0 = cap.ulls[1] + 0.34 * u;
  for (const [n, g] of Object.entries(f.parts)) {
    reg(g); const esCab = n.startsWith('cab_'), m = esCab ? cabell : M[n];
    if (n === 'ulls') { const [dins, fora] = parteix(g, (uv, i) => uv.getX(i) > 0.86 && uv.getY(i) < 0.14); penja(dins, ull, n, false); penja(fora, cornia, 'cornia', false); reg(fora); continue; }
    if (n === 'pel') { pelCurt(g); continue; }
    if (esCab && ambBarret) aplana(g, cap, y0, a.barret === 'gorra');
    if (m) penja(g, m, n, n !== 'celles' && n !== 'pestanyes');
    if (esCab && cabellVel) penja(g, cabellVel, `${n}-vel`, false).renderOrder = 12;
  }
  /** Barba i cabell rapat: capes fines sobre la pell, cada una amb menys pèls que l'anterior */
  function pelCurt(g: T.BufferGeometry) {
    const canal = { cap: -1, ombra: -1, curta: 1, plena: 1, bigoti: 2, perilla: 3 }[a.barba], rapat = a.cabell === 'rapat' || (teCabell && !malla), llarg = { cap: 0, ombra: 0, curta: 0.018, plena: 0.075, bigoti: 0.05, perilla: 0.06 }[a.barba];
    const fes = (c: number, gruix: number, capes: number, dens: number) => {
      const t = g.attributes.tint!, ix = g.index!, ok: number[] = []; for (let i = 0; i < ix.count; i += 3) { const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!v.some((q) => t.getComponent(q, c) > 0.06)) continue; const alt = Math.max(...v.map((q) => g.attributes.position!.getY(q))); if (!c && ambBarret && alt > y0 + 0.02 * u && (a.barret === 'gorra' || alt < y0 + 0.4 * u)) continue; ok.push(...v); }
      if (!ok.length) return; const q = g.clone(); q.setIndex(ok); reg(q);
      for (let k = 1; k <= capes; k++) {
        const w = k / capes, m = mat('#ffffff', { roughness: 0.75, alphaTest: 0.02, transparent: true, depthWrite: false, sheen: 0.3, sheenColor: lin(a.colorCabell).lerp(lin('#fff'), 0.25), specularIntensity: 0.3 });
        retoca(m, `pel2-${c}-${k}-${capes}-${gruix}-${dens}`, { uCab, uU }, { tint: true, vertex: `transformed += normal * uU * ${(gruix * w).toFixed(4)} * smoothstep(0., .8, tint[${c}]); transformed.y -= uU * ${(gruix * w * w * 0.7).toFixed(4)} * ${c ? '1.' : '.2'};`,
          color: `{ vec3 p = vRep / uU; float r = ns(vec3(p.x * ${dens.toFixed(1)}, p.y * ${(dens * 0.45).toFixed(1)}, p.z * ${dens.toFixed(1)})) * .75 + ns(p * ${(dens * 1.9).toFixed(1)}) * .25; diffuseColor.rgb = uCab * (.5 + ${(w * 0.5).toFixed(2)} + r * .3); diffuseColor.a = smoothstep(0., .55, vTint[${c}]) * smoothstep(${(0.16 + w * 0.4).toFixed(2)}, ${(0.38 + w * 0.4).toFixed(2)}, r) * .9; }` });
        penja(q, m, 'pel', false).renderOrder = k;
      }
    };
    if (rapat) fes(0, a.cabell === 'rapat' ? 0.03 : 0.05, 4, 62);
    if (canal > 0) fes(canal, llarg, a.barba === 'plena' ? 9 : 6, 42);
  }
  const ossos = Object.fromEntries(os.map((b) => [b.name, b])), repos = Object.fromEntries(f.ossos.map((n, i) => [n, new T.Vector3(...f.meta.j[i]!)]));
  // Peces rígides: posicions de repòs convertides a l'espai de l'os
  const enganxa = (o: T.Object3D, on: string) => { o.position.sub(repos[on]!); ossos[on]!.add(o); o.traverse((x) => { if (x instanceof T.Mesh) { x.castShadow = true; reg(x.geometry); } }); };
  const boto = mat('#f4f1ea', { roughness: 0.35 }), folres: T.MeshPhysicalMaterial[] = [];
  for (const b of f.meta.botons) { const m = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.03, 14), boto); m.rotation.x = Math.PI / 2 - 0.25; m.position.set(...b); enganxa(m, 'col3'); }
  const telaB = mat(a.colors.barret, { side: T.DoubleSide, roughness: 0.82, normalMap: tex('sarja', 7, 4), normalScale: new T.Vector2(0.4, 0.4), sheen: 0.4, sheenColor: lin(a.colors.barret).lerp(lin('#fff'), 0.4) }), foscB = mat('#000', { roughness: 0.9 });
  // Farciment a l'aixella: la samarreta hi té una costura oberta que, amb el braç endavant, deixava veure-hi a través
  if (f.parts.polo) { const folre = mat(a.colors.polo, { roughness: 0.9 }); folres.push(folre); const p = f.parts.polo.attributes.position!, v = new T.Vector3(); for (const s of ['L', 'R']) { const A = repos[`bra.${s}`]!, c = A.clone().add(new T.Vector3((s === 'L' ? -1 : 1) * 0.12, -0.35, 0)); const d: number[] = []; for (let i = 0; i < p.count; i++) { const q = v.fromBufferAttribute(p, i).distanceTo(c); if (q < 1.6) d.push(q); } d.sort((x, y) => x - y); const m = new T.Mesh(new T.SphereGeometry((d[Math.floor(d.length * 0.03)] ?? 0.7) * 0.86, 20, 14), folre); m.position.copy(c); enganxa(m, `clav.${s}`); m.castShadow = false; } }
  if (ambBarret) enganxa(barret(a, cap, telaB, foscB), 'cap');
  if (a.ulleres !== 'cap') enganxa(ulleres(a, cap, ulls, mat), 'cap');
  const pinta = (b: Avatar) => {
    pell.color.set(b.pell); pell.sheenColor.set(b.pell).lerp(lin('#ffb49c'), 0.25); uPel.value.set(b.colorCabell); uCab.value.set(b.colorCabell); uIris.value.set(b.ulls); uSola.value.set(b.colors.sola); foscB.color.set(b.colors.barret).multiplyScalar(0.72);
    for (const [m, c] of [[polo, b.colors.polo], [pant, b.colors.pantalo], [coll, b.colors.coll], [telaB, b.colors.barret]] as const) { m.color.set(c); m.sheenColor.set(c).lerp(lin('#fff'), 0.35); }
    for (const m of folres) m.color.set(b.colors.polo).multiplyScalar(0.8); sab.color.set(b.colors.sabata); guant.color.set(b.colors.guant); for (const m of [cabell, cabellVel]) m?.sheenColor.set(b.colorCabell).lerp(lin('#fff'), 0.3);
  };
  pinta(a);
  return { grup, ossos, repos, f, pinta, mirada: (x, y) => { uMirada.value.set(x, y, 0); }, mans: (puny, relax) => { for (const { m, i } of dits) { m.morphTargetInfluences![i] = puny; m.morphTargetInfluences![i + 1] = relax; } }, cara: (tanca, somriu) => { for (const m of gestos) { m.morphTargetInfluences![0] = tanca; m.morphTargetInfluences![1] = somriu; } }, llenca: () => llença.forEach((x) => x.dispose()) };
}

/** Sota la màniga i a l'espatlla, la pell s'enfonsa una mica: en aixecar els braços no ha de travessar la roba */
function amaga(pell: T.BufferGeometry, polo: T.BufferGeometry, f: Figura) {
  const J = (n: string) => new T.Vector3(...f.meta.j[f.ossos.indexOf(n)]!), v = new T.Vector3(), q = new T.Vector3();
  for (const s of ['L', 'R']) {
    const A = J(`bra.${s}`), B = J(`avant.${s}`), d = B.clone().sub(A), l2 = d.lengthSq(), mira = (g: T.BufferGeometry, fes: (i: number, u: number, r: number) => void) => { const p = g.attributes.position!; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const u = v.clone().sub(A).dot(d) / l2, r = v.distanceTo(q.copy(A).addScaledVector(d, u)); if (u > -0.45 && u < 1 && r < 1.5) fes(i, u, r); } };
    let fi = 0; mira(polo, (_, u, r) => { if (r < 1.1) fi = Math.max(fi, u); }); if (fi < 0.2) continue;
    const p = pell.attributes.position!; mira(pell, (i, u) => { const w = Math.min(1, Math.max(0, (fi - 0.1 - u) / 0.12)); if (!w || p.getY(i) > A.y + 0.75) return; q.copy(A).addScaledVector(d, Math.max(0, u)); v.fromBufferAttribute(p, i).lerp(q, 0.24 * w); p.setXYZ(i, v.x, v.y, v.z); });
  }
}
/** Els mitjons que queden dins del pantaló s'aprimen, perquè en doblegar el genoll no surtin per fora */
function mitjons(sab: T.BufferGeometry, pant: T.BufferGeometry, f: Figura) {
  const b = pant.attributes.position!, p = sab.attributes.position!; let y0 = Infinity; for (let i = 0; i < b.count; i++) y0 = Math.min(y0, b.getY(i));
  for (const s of ['L', 'R']) { const A = f.meta.j[f.ossos.indexOf(`peu.${s}`)]!, B = f.meta.j[f.ossos.indexOf(`cama.${s}`)]!; for (let i = 0; i < p.count; i++) { const y = p.getY(i), w = Math.min(1, Math.max(0, (y - y0 - 0.12) / 0.2)); if (!w || Math.sign(p.getX(i)) !== Math.sign(A[0])) continue; const u = (y - A[1]) / (B[1] - A[1]), cx = A[0] + (B[0] - A[0]) * u, cz = A[2] + (B[2] - A[2]) * u; p.setX(i, p.getX(i) + (cx - p.getX(i)) * 0.4 * w); p.setZ(i, p.getZ(i) + (cz - p.getZ(i)) * 0.4 * w); } }
}
/** Separa els triangles en dos grups que comparteixen els punts */
function parteix(g: T.BufferGeometry, fora: (uv: T.BufferAttribute, i: number) => boolean): [T.BufferGeometry, T.BufferGeometry] {
  const uv = g.attributes.uv as T.BufferAttribute, ix = g.index!, a: number[] = [], b: number[] = []; for (let i = 0; i < ix.count; i += 3) { const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; (v.every((q) => fora(uv, q)) ? b : a).push(...v); }
  const x = g.clone(); x.setIndex(b); g.setIndex(a); return [g, x];
}
/** Amb gorra o visera, el cabell que quedaria a fora s'enfonsa cap al crani */
function aplana(g: T.BufferGeometry, c: Figura['meta']['cap'], y0: number, gorra: boolean) {
  const p = g.attributes.position!, z0 = (c.davant + c.darrere) / 2, rx = c.amp * 1.0, rz = (c.davant - c.darrere) / 2, h = c.alt - y0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), dy = (y - y0) / h; if (dy < -0.35 || (!gorra && dy > 0.35)) continue; const pes = Math.min(1, (dy + 0.35) / 0.35) * (gorra ? 1 : Math.min(1, (0.35 - dy) / 0.1)), r = Math.hypot(x / rx, Math.max(0, dy), (z - z0) / rz), k = r > 0.98 ? 1 + (0.98 / r - 1) * pes : 1; p.setXYZ(i, x * k, y0 + (y - y0) * (dy > 0 ? k : 1), z0 + (z - z0) * k); }
}
type Mat = (c: string, o?: T.MeshPhysicalMaterialParameters) => T.Material;
function ulleres(a: Avatar, cap: Figura['meta']['cap'], ulls: Figura['meta']['ulls'], mat: Mat): T.Group {
  const u = cap.u, g = new T.Group(), sol = a.ulleres === 'sol', marc = mat(sol ? '#15181a' : '#2b2320', { roughness: 0.25, clearcoat: 1 }), vidre = mat(sol ? '#101614' : '#ffffff', { roughness: 0.05, clearcoat: 1, transparent: true, opacity: sol ? 0.86 : 0.14, side: T.DoubleSide });
  const w = Math.abs(ulls[0]!.c[0]), z = cap.ulls[2] + 0.36 * u, y = cap.ulls[1] - 0.03 * u, R = w * 0.86;
  for (const s of [1, -1]) {
    const forma = new T.Shape(), hx = R * 0.98, hy = R * (sol ? 0.74 : 0.68), c = R * 0.45; forma.moveTo(-hx + c, -hy); forma.lineTo(hx - c, -hy); forma.quadraticCurveTo(hx, -hy, hx, -hy + c); forma.lineTo(hx, hy - c); forma.quadraticCurveTo(hx, hy, hx - c, hy); forma.lineTo(-hx + c, hy); forma.quadraticCurveTo(-hx, hy, -hx, hy - c); forma.lineTo(-hx, -hy + c); forma.quadraticCurveTo(-hx, -hy, -hx + c, -hy);
    const punts = forma.getPoints(10).map((p) => new T.Vector3(p.x, p.y, 0)), p = new T.Group();
    p.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(punts.slice(0, -1), true), 64, 0.024 * u, 6, true), marc), new T.Mesh(new T.ShapeGeometry(forma, 8), vidre));
    p.position.set(s * w * 1.05, 0, 0); p.rotation.y = s * 0.16; g.add(p);
    const lat = cap.amp * 0.98, v = new T.CatmullRomCurve3([new T.Vector3(s * (w * 1.05 + hx * 0.98), hy * 0.45, -0.12 * u), new T.Vector3(s * lat * 0.98, hy * 0.4, -0.45 * u), new T.Vector3(s * lat, hy * 0.25, -1.0 * u), new T.Vector3(s * lat * 0.97, -hy * 0.6, -1.28 * u)]);
    g.add(new T.Mesh(new T.TubeGeometry(v, 24, 0.022 * u, 6), marc));
  }
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-w * 0.17, R * 0.12, 0.03 * u), new T.Vector3(0, R * 0.2, 0.06 * u), new T.Vector3(w * 0.17, R * 0.12, 0.03 * u)]), 10, 0.024 * u, 6), marc));
  g.position.set(0, y, z); return g;
}

function barret(a: Avatar, c: Figura['meta']['cap'], tela: T.Material, fosc: T.Material): T.Group {
  const g = new T.Group(), u = c.u, z0 = (c.davant + c.darrere) / 2 - 0.06 * u, y0 = c.ulls[1] + 0.34 * u;
  const rx = c.amp + 0.05 * u, rz = (c.davant - c.darrere) / 2 + 0.03 * u, h = c.alt - y0 + 0.1 * u;
  const NX = 60, NY = a.barret === 'visera' ? 3 : 16, pos: number[] = [], uvs: number[] = [], idx: number[] = [];
  const caiguda = (t: number) => 0.13 * u * Math.sin(t); // més baixa al clatell que al front
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const t = (i / NX) * 2 * Math.PI, k = a.barret === 'visera' ? (j / NY) * 0.26 : j / NY, f = k * (Math.PI / 2), r = Math.cos(f) ** 0.7, panell = 1;
    pos.push(Math.cos(t) * rx * r * panell, Math.sin(f) ** 0.95 * h + (1 - k) * caiguda(t), Math.sin(t) * rz * r * panell); uvs.push(i / NX, j / NY);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const p = j * (NX + 1) + i; idx.push(p, p + NX + 1, p + 1, p + 1, p + NX + 1, p + NX + 2); }
  const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); cg.setIndex(idx); cg.computeVertexNormals();
  g.add(new T.Mesh(cg, tela));
  if (a.barret === 'gorra') { const b = new T.Mesh(new T.SphereGeometry(0.06 * u, 12, 8), tela); b.scale.y = 0.6; b.position.y = h; g.add(b);
    // Costures dels sis panells
    for (let s = 0; s < 6; s++) { const t = (s / 6) * 2 * Math.PI + Math.PI / 6, l = Array.from({ length: 14 }, (_, j) => { const k = j / 13, f = k * (Math.PI / 2), r = Math.cos(f) ** 0.7; return new T.Vector3(Math.cos(t) * rx * r * 1.004, Math.sin(f) ** 0.95 * h * 1.004 + (1 - k) * caiguda(t), Math.sin(t) * rz * r * 1.004); }); g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(l), 24, 0.008 * u, 5), fosc)); const o = new T.Mesh(new T.TorusGeometry(0.03 * u, 0.011 * u, 6, 14), fosc), q = t + Math.PI / 6, r = Math.cos(0.95) ** 0.7; o.position.set(Math.cos(q) * rx * r * 1.01, Math.sin(0.95) ** 0.95 * h, Math.sin(q) * rz * r * 1.01); o.lookAt(o.position.clone().multiplyScalar(2)); g.add(o); }
  }
  // Visera: làmina corbada amb gruix
  const VP: number[] = [], VI: number[] = [], nx = 28, ny = 8, ll = 1.0 * u, am = 1.08;
  for (const s of [0, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const q = (i / nx) * 2 - 1, t = Math.PI / 2 - q * am, k = j / ny, e = ll * k * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 3.2)) ;
    const x = Math.cos(t) * rx * 1.005 + Math.cos(t) * e * 0.10, z = Math.sin(t) * rz * 1.005 + e, y = caiguda(t) + 0.02 * u - 0.13 * u * (x / rx) ** 2 * k - 0.16 * e + (s ? -0.035 * u : 0);
    VP.push(x, y, z);
  }
  const n = (nx + 1) * (ny + 1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; VI.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2, n + p, n + p + 1, n + p + nx + 1, n + p + 1, n + p + nx + 2, n + p + nx + 1); }
  for (let i = 0; i < nx; i++) { const p = ny * (nx + 1) + i; VI.push(p, n + p, p + 1, p + 1, n + p, n + p + 1); }
  const vg = new T.BufferGeometry(); vg.setAttribute('position', new T.Float32BufferAttribute(VP, 3)); vg.setAttribute('uv', new T.Float32BufferAttribute(VP.flatMap((_, i) => (i % 3 ? [] : [VP[i]! / (3 * u), VP[i + 2]! / (3 * u)])), 2)); vg.setIndex(VI); vg.computeVertexNormals();
  g.add(new T.Mesh(vg, tela));
  g.position.set(0, y0, z0); g.rotation.x = -0.05;
  return g;
}
