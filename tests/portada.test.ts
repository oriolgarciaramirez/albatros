import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import dades from '../dades/portades.json';
import { triaPortada } from '../src/lib/portades';
import type { Ronda } from '../src/tipus';

const l = { a: [1, 3], x: [2], fontanals: [4, 7, 9] }, c = (id: string) => ({ id, nom: id.toUpperCase() });
describe('portada', () => {
  it('mana el camp on es juga', () => { expect(triaPortada({ campId: 'x', copia: { campNom: 'X' } } as Ronda, [c('a')], 5, l)).toMatchObject({ campId: 'x', camp: 'X', meu: true }); });
  it('després, el primer preferit que en té, amb una imatge diferent cada dia', () => { const [u, d] = [0, 1].map((k) => triaPortada(undefined, [c('buit'), c('a')], k, l)!); expect(u!.campId).toBe('a'); expect(u!.url).toMatch(/portades\/a-1\.webp$/); expect(d!.url).toMatch(/a-2\.webp$/); });
  it('sense preferits, un camp de mostra que no es fa passar per un de propi', () => { expect(triaPortada(undefined, [], 2, l)).toMatchObject({ campId: 'fontanals', meu: false }); expect(triaPortada(undefined, [], 2, {})).toBeNull(); });
  it('totes les imatges de la llista existeixen', () => { for (const [id, f] of Object.entries(dades)) f.forEach((_, i) => expect(existsSync(`public/portades/${id}-${i + 1}.webp`), `${id}-${i + 1}`).toBe(true)); });
});
