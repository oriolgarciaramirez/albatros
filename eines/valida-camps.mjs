// Valida dades/camps/*.json amb l'esquema i amb comprovacions de coherència. S'executa a cada desplegament.
import Ajv from 'ajv';
import { readdirSync, readFileSync } from 'node:fs';

const dir = 'dades/camps/';
const v = new Ajv({ allErrors: true, allowUnionTypes: true, strictTypes: false }).compile(JSON.parse(readFileSync('dades/esquema.json', 'utf8')));
const errors = [], ids = new Set(), recs = new Set();
const res = { golf: 0, pitch_and_putt: 0, obert: 0, tancat: 0, no_verificat: 0, tecnica: 0, preus: 0, completes: [] };
const metres = (a, b) => Math.hypot((a.lat - b.lat) * 110574, (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180));
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  let c;
  try { c = JSON.parse(readFileSync(dir + f, 'utf8')); } catch (e) { errors.push(`${f}: JSON no vàlid (${e.message})`); continue; }
  const err = (t) => errors.push(`${f}: ${t}`);
  if (!v(c)) { v.errors.forEach((e) => err(`${e.instancePath || '/'} ${e.message}`)); continue; }
  if (c.id + '.json' !== f) err(`l'id "${c.id}" no coincideix amb el nom del fitxer`);
  if (ids.has(c.id)) err('id repetit');
  ids.add(c.id);
  if (c.estat !== 'obert' && !c.estatNota) err("un camp tancat o no verificat necessita estatNota");
  if (new Set(c.preus.map((p) => p.id)).size !== c.preus.length) err('hi ha preus amb id repetit');
  for (const p of c.preus) if (!c.fonts.includes(p.font)) err(`la font del preu ${p.id} no és a la llista de fonts`);
  for (const x of [...(c.requisits ?? []), ...(c.valoracions ?? []), ...(c.preuVariable ? [c.preuVariable] : [])]) if (!c.fonts.includes(x.font)) err(`font ${x.font} no és a la llista de fonts`);
  for (const r of c.recorreguts) {
    const n = r.forats.length, on = `recorregut ${r.nom}`;
    if (recs.has(r.id)) err(`${on}: id repetit`);
    recs.add(r.id);
    if (r.campId !== c.id) err(`${on}: campId incorrecte`);
    if (n !== 9 && n !== 18) err(`${on}: ${n} forats`);
    r.forats.forEach((h, i) => { if (h.numero !== i + 1) err(`${on}: el forat ${i + 1} té número ${h.numero}`); });
    const perm = (l) => l.every((x) => x === null) || [...l].sort((a, b) => a - b).every((x, i) => x === i + 1);
    if (!perm(r.forats.map((h) => h.handicap))) err(`${on}: els hàndicaps no van de l'1 al ${n}`);
    for (const t of r.tees) {
      const pars = t.parPerForat ?? r.forats.map((h) => h.par);
      if (pars.length !== n || pars.reduce((a, b) => a + b, 0) !== t.par) err(`${on}, tee ${t.nom}: els pars no sumen ${t.par}`);
      if (t.handicapPerForat && !(t.handicapPerForat.length === n && perm(t.handicapPerForat))) err(`${on}, tee ${t.nom}: hàndicaps no vàlids`);
      const m = r.forats.map((h) => h.metresPerTee[t.id]);
      if (t.metres !== null && m.reduce((a, b) => a + (b ?? NaN), 0) !== t.metres) err(`${on}, tee ${t.nom}: els metres no sumen ${t.metres}`);
      if ((t.courseRating === null) !== (t.slope === null)) err(`${on}, tee ${t.nom}: course rating i slope van junts`);
    }
    for (const h of r.forats) {
      const p = h.posicions;
      if (!p) continue;
      if (!r.fontPosicions) err(`${on}: posicions sense font`);
      if (p.centre && metres(p.centre, c) > 5000) err(`${on}, forat ${h.numero}: el green és a més de 5 km del camp`);
      if (p.entrada && p.fons && metres(p.entrada, p.fons) > 80) err(`${on}, forat ${h.numero}: el green fa més de 80 m`);
      if (p.tee && p.entrada && p.fons && metres(p.tee, p.entrada) > metres(p.tee, p.fons)) err(`${on}, forat ${h.numero}: entrada i fons girats`);
    }
  }
  res[c.tipus]++; res[c.estat]++;
  const gf = c.preus.some((p) => p.categoria === 'greenfee' && !p.orientatiu);
  if (c.recorreguts.length) res.tecnica++;
  if (gf) res.preus++;
  if (c.telefon && c.web && c.recorreguts.length && gf && c.horaris) res.completes.push(c.nom);
}
if (errors.length) { console.error(`${errors.length} errors a les dades:\n` + errors.join('\n')); process.exit(1); }
console.log(`${ids.size} camps vàlids: ${res.golf} de golf i ${res.pitch_and_putt} de pitch and putt. ${res.obert} oberts, ${res.tancat} tancats, ${res.no_verificat} no verificats.`);
console.log(`Amb targeta: ${res.tecnica}. Amb green fee: ${res.preus}. Completes (contacte, targeta, green fee i horaris): ${res.completes.length} (${res.completes.join('; ')}).`);
