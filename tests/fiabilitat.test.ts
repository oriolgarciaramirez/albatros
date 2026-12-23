import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dadesClau, fiabilitat } from '../src/lib/fiabilitat';
import type { Camp } from '../src/tipus';
const camps = readdirSync('dades/camps').map((f) => JSON.parse(readFileSync(`dades/camps/${f}`, 'utf8')) as Camp), de = (id: string) => camps.find((c) => c.id === id)!, m = (c: Camp) => Object.fromEntries(fiabilitat(c).map((x) => [x.id, x.origen]));
describe('d\'on ve cada dada', () => {
  it('distingeix el que publica el club, la federació i el que no hi ha', () => { expect(m(de('terramar'))).toMatchObject({ preus: 'club', horaris: 'club', serveis: 'federacio', contacte: 'federacio' }); expect(m(de('pp-can-pascual'))).toMatchObject({ preus: 'no', horaris: 'no', targeta: 'no', serveis: 'no' }); });
  it('un preu orientatiu surt com a estimat, mai com a confirmat', () => { const o = camps.filter((c) => c.preus.find((p) => p.categoria === 'greenfee')?.orientatiu); expect(o.length).toBeGreaterThan(0); for (const c of o) expect(m(c).preus).toBe('estimat'); });
  it('tot el que no és «no disponible» porta data, a tots els camps', () => { for (const c of camps) for (const x of fiabilitat(c)) expect(x.origen === 'no' ? x.verificat === null : /^\d{4}-\d\d-\d\d/.test(x.verificat ?? ''), `${c.id} ${x.id}`).toBe(true); });
  it('dades clau: el preu de sortida no és mai un descompte de júnior ni de soci', () => { const d = dadesClau(de('terramar')); expect(d.desde).toBe(85); expect(d.par).toBeGreaterThan(60); expect(d.metres![0]).toBeLessThan(d.metres![1]); expect(dadesClau(de('pp-can-pascual'))).toEqual({ par: null, metres: null, recorreguts: 0, desde: null }); });
});
