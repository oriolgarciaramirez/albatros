// Comprova que tots els textos de l'app tenen castellà i anglès, i que no n'hi ha cap d'escrit fora de tr`…`.
//   npm run textos           comprova
//   npm run textos -- falten escriu les claus que falten
import { readFileSync, globSync } from 'node:fs';
import ts from 'ts-api';

const claus = new Map(), solts = [];
const PROPIS = /^(tee|no|Ctrl Z|\d+dvh|#[0-9a-f]{6}|ui-rounded.*|GPS|gps|OpenStreetMap|Fontanals Golf Club|, CC BY 4\.0 · ©|Golf|P&P|Hcp|Riu's Golf|Open-Meteo|ICGC|ICGC, CC BY 4\.0 · © OpenStreetMap|CC BY 4\.0|World Handicap System|© OpenStreetMap|CSV|React|Dexie|MapLibre GL JS|Firebase JS SDK|Three\.js|MediaPipe|Workbox|MIT|,? ?CC BY 4\.0|mm|Català|Castellano|English|Targeta pròpia|Únic|Apache 2\.0|BSD-3-Clause)[.,:/ ]*$/;
const PROPS = new Set(['titol', 'detall', 'valor', 'text', 'peu', 'lloc', 'etiqueta', 'subtitol', 'aria-label', 'placeholder', 'alt', 'accepta', 'cancella', 't', 'nom', 'que', 'exercici', 'origen']);
for (const f of globSync('src/**/*.{ts,tsx}').filter((f) => !f.includes('textos/') && !f.includes('camps-dades') && !(f.includes('src/paisatge') && !f.includes('cinema')) && !f.includes('src/avatar'))) {
  const src = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const on = (n) => `${f}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const solt = (n, s) => { if (/\p{L}{2,}/u.test(s) && !PROPIS.test(s.trim())) solts.push(`${on(n)}  ${s.trim()}`); };
  (function v(n) {
    if (ts.isTaggedTemplateExpression(n) && n.tag.getText() === 'tr') {
      const t = n.template;
      const k = ts.isNoSubstitutionTemplateLiteral(t) ? t.text : t.head.text + t.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join('');
      if (!claus.has(k.trim())) claus.set(k.trim(), on(n));
    } else if (ts.isJsxText(n)) solt(n, n.text);
    else if (ts.isStringLiteral(n)) {
      const p = n.parent, prop = ts.isJsxAttribute(p) ? p.name.getText() : ts.isPropertyAssignment(p) ? p.name.getText().replace(/['"]/g, '') : '';
      if (prop === 'nom' && ts.isJsxAttribute(p) && p.parent.parent.tagName?.getText() === 'Icona') return;
      const enJsx = ts.isJsxExpression(p) || (ts.isConditionalExpression(p) && ts.isJsxExpression(p.parent) && !ts.isJsxAttribute(p.parent.parent));
      if (PROPS.has(prop) || enJsx || (/\p{L}+ \p{L}+ \p{L}+/u.test(n.text) && !/^(M\d|var\(|http|calc)/.test(n.text) && prop !== 'className' && prop !== 'd')) solt(n, n.text);
    }
    // Plantilles sense tr amb paraules a dins, com `des de ${preu}`
    if (ts.isTemplateExpression(n) && f.endsWith('x') && !/^`(marca|fila) /.test(n.getText()) && !(ts.isTaggedTemplateExpression(n.parent))) {
      const s = [n.head.text, ...n.templateSpans.map((q) => q.literal.text)]; let p = n.parent; while (p && !ts.isJsxAttribute(p) && !ts.isStatement(p)) p = p.parent;
      if (!(ts.isJsxAttribute(p) && /^(className|d|style|viewBox|transform|points|href|a|key|media|src)$/.test(p.name.getText())) && s.some((q) => /(^|\s)\p{Ll}{2,}\s/u.test(q) && !/[/#:=(]/.test(q))) solt(n, s.join('…'));
    }
    ts.forEachChild(n, v);
  })(src);
}
const llegeix = (i, nom) => { const m = {}; const s = ts.createSourceFile('x.ts', readFileSync(`src/textos/${i}.ts`, 'utf8'), ts.ScriptTarget.Latest, true); (function v(n) { if (ts.isVariableDeclaration(n) && n.name.getText() === nom) n.initializer.forEachChild((p) => { if (ts.isPropertyAssignment(p)) { if (p.name.text in m) solts.push(`src/textos/${i}.ts  clau repetida: ${p.name.text}`); m[p.name.text] = p.initializer.text; } }); ts.forEachChild(n, v); })(s); return m; };
const dades = new Set();
for (const l of Object.values(JSON.parse(readFileSync('dades/fotos.json', 'utf8')).fotos)) for (const f of l) dades.add(f.peu);
for (const f of globSync('dades/camps/*.json')) {
  const c = JSON.parse(readFileSync(f, 'utf8')), a = (s) => s && dades.add(s);
  a(c.estatNota); a(c.gespa); a(c.greens); a(c.horaris?.text); c.serveis.forEach(a); (c.requisits ?? []).forEach((r) => a(r.text));
  c.preus.forEach((p) => { a(p.concepte); a(p.nota); a(p.temporada); });
  c.recorreguts.forEach((r) => { a(r.nom); r.tees.forEach((t) => a(t.nom)); });
}
['Targeta pròpia', 'Únic'].forEach((s) => dades.add(s));
let mal = 0;
for (const i of ['es', 'en']) {
  const d = llegeix(i, 'UI'), D = llegeix(i, 'DADES');
  const f = [...claus.keys()].filter((k) => !(k in d)), F = [...dades].filter((k) => !(k in D)), sobren = Object.keys(d).filter((k) => !claus.has(k));
  const params = [...claus.keys()].filter((k) => k in d && [...k.matchAll(/\{\d+\}/g)].map(String).sort().join() !== [...d[k].matchAll(/\{\d+\}/g)].map(String).sort().join());
  console.log(`${i}: ${claus.size} textos, falten ${f.length}, sobren ${sobren.length}, paràmetres malament ${params.length}. Dades: ${dades.size}, falten ${F.length}`);
  params.forEach((k) => console.log('   paràmetres:', k)); if (process.argv[2] === 'sobren') sobren.forEach((k) => console.log('   sobra:', k));
  if (process.argv[2] === 'falten') { f.forEach((k) => console.log(JSON.stringify(k))); console.log('--- dades'); F.forEach((k) => console.log(JSON.stringify(k))); break; }
  mal += f.length + F.length + params.length;
}
if (solts.length) { console.log(`Fora de tr: ${solts.length}`); solts.forEach((s) => console.log('  ', s)); mal += solts.length; }
process.exit(mal ? 1 : 0);
