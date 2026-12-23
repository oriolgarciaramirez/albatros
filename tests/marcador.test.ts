import Ajv from 'ajv';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aplica, aText, escriuDesat, estatForat, fisics, FONT_ICGC, llegeixDesat, marca, posicionsDe, recompte, seguent, tocat, valida, type Marques } from '../src/marcador/nucli';
import type { Camp } from '../src/tipus';

const camps = readdirSync('dades/camps').map((f) => JSON.parse(readFileSync(`dades/camps/${f}`, 'utf8')) as Camp), de = (id: string) => camps.find((c) => c.id === id)!;
const esquema = new Ajv({ allErrors: true, allowUnionTypes: true, strictTypes: false }).compile(JSON.parse(readFileSync('dades/esquema.json', 'utf8')));
const tot = (c: Camp) => c.recorreguts.reduce<Marques>((m, r) => fisics(r).reduce((q, f, i) => { const t = { lat: c.lat + i * 0.0004, lng: c.lng }, metres = Math.max(...Object.values(f.metresPerTee), 100); return marca(marca(q, r.id, f.numero, 'tee', t), r.id, f.numero, 'centre', { lat: t.lat + metres / 111320, lng: c.lng + 0.0001 }); }, m), {});

describe('marcador de camps', () => {
  it('proposa el tee, el green i el forat següent que falti', () => {
    const r = de('aravell').recorreguts[0]!; let m: Marques = {}; expect(seguent(r, m, 1)).toEqual({ numero: 1, clau: 'tee' }); m = marca(m, r.id, 1, 'tee', { lat: 42.3, lng: 1.4 }); expect(seguent(r, m, 1)).toEqual({ numero: 1, clau: 'centre' }); expect(estatForat(posicionsDe(r, m, 1))).toBe('a_mitges');
    m = marca(m, r.id, 1, 'centre', { lat: 42.303, lng: 1.4 }); expect(seguent(r, m, 1)).toEqual({ numero: 2, clau: 'tee' }); expect(recompte(r, m)).toEqual({ fets: 1, total: 18 }); expect(seguent(r, tot(de('aravell')), 5)).toBeNull();
  });
  it('l\'exportació de cada camp compleix l\'esquema i només canvia les posicions', () => {
    for (const c of camps.filter((x) => x.recorreguts.length)) { const x = JSON.parse(aText(aplica(c, tot(c)))) as Camp; expect(esquema(x), `${c.id} ${JSON.stringify(esquema.errors?.[0])}`).toBe(true); const net = (q: Camp) => ({ ...q, fonts: 0, completesa: 0, recorreguts: q.recorreguts.map((r) => ({ ...r, fontPosicions: 0, forats: r.forats.map((f) => ({ ...f, posicions: 0 })) })) }); expect(net(x)).toEqual(net(c)); expect(x.recorreguts.every((r) => r.forats.every((f) => f.posicions?.tee && f.posicions.centre))).toBe(true); }
  });
  it('sense marques, el fitxer surt idèntic', () => { for (const c of camps) expect(aplica(c, {})).toEqual(c); expect(tocat(de('aravell'), {})).toBe(false); });
  it('a doble volta es marquen nou forats i s\'escriuen divuit', () => { const c = de('caldes'), r = c.recorreguts[0]!; expect(fisics(r)).toHaveLength(9); const x = aplica(c, marca({}, r.id, 2, 'tee', { lat: c.lat, lng: c.lng })).recorreguts[0]!; expect(x.forats[1]!.posicions!.tee).toEqual(x.forats[10]!.posicions!.tee); });
  it('conserva l\'atribució d\'abans mentre en quedi alguna posició', () => { const c = de('terramar'), r = c.recorreguts[0]!; expect(aplica(c, marca({}, r.id, 1, 'tee', { lat: c.lat, lng: c.lng })).recorreguts[0]!.fontPosicions).toBe(r.fontPosicions); const a = de('aravell'); expect(aplica(a, tot(a)).recorreguts[0]!.fontPosicions).toBe(FONT_ICGC); });
  it('moure i esborrar: null treu el punt del fitxer', () => { const c = de('terramar'), r = c.recorreguts[0]!, m = marca(marca({}, r.id, 1, 'tee', null), r.id, 1, 'centre', null); expect(posicionsDe(r, m, 1).tee).toBeNull(); expect(aplica(c, m).recorreguts[0]!.forats[0]!.posicions!.tee).toBeNull(); });
  it('avisa del que falta, del que és lluny i de les mides que no quadren amb la targeta', () => {
    const c = de('aravell'), r = c.recorreguts[0]!, f = r.forats[0]!, max = Math.max(...Object.values(f.metresPerTee)), a = { lat: c.lat, lng: c.lng }, t = (m: Marques) => valida(c, r, m).filter((p) => p.forat === 1).map((p) => p.text); expect(t({})).toEqual(['falta_tee', 'falta_green']);
    const amb = (metres: number) => marca(marca({}, r.id, 1, 'tee', a), r.id, 1, 'centre', { lat: a.lat + metres / 111320, lng: a.lng }); expect(t(amb(max))).toEqual([]); expect(t(amb(max * 1.5))).toEqual(['massa_llarg']); expect(t(amb(60))).toEqual(['massa_curt']); expect(t(marca({}, r.id, 1, 'tee', { lat: 40, lng: 1 }))).toContain('lluny_camp');
  });
  it('els camps que ja estan situats passen la validació sense res greu', () => { for (const c of camps) for (const r of c.recorreguts) expect(valida(c, r, {}).filter((p) => p.greu), r.id).toEqual([]); });
  it('el progrés es desa i es recupera; un fitxer dolent no el trepitja', () => { const m = marca({}, 'r', 1, 'tee', { lat: 41.12345678, lng: 2 }); expect(llegeixDesat(escriuDesat(m))).toEqual({ r: { 1: { tee: { lat: 41.123457, lng: 2 } } } }); expect(llegeixDesat(null)).toEqual({}); for (const d of ['{}', '[]', 'x']) expect(() => llegeixDesat(d)).toThrow(); });
});
