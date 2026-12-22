import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { llumAra, signaturaPaisatge, triaEscena } from '../src/lib/retrats';
import type { Camp, Ronda } from '../src/tipus';

const p = (x: number) => ({ tee: { lat: 41, lng: x }, centre: { lat: 41.003, lng: x }, entrada: null, fons: null, obstacles: [] });
const camp = (id: string, amb: number[]) => ({ id, nom: id, recorreguts: [{ id: `${id}-1`, forats: [1, 2, 3].map((n) => ({ numero: n, par: 4, posicions: amb.includes(n) ? p(n) : null })) }] }) as unknown as Camp;

describe('portada', () => {
  it('mana el forat que s\'està jugant', () => { const r = { campId: 'x', foratActual: 2, copia: { campNom: 'X', recorregut: { forats: camp('x', [1, 2]).recorreguts[0]!.forats } } } as unknown as Ronda; expect(triaEscena(r, [camp('a', [1])], [], 0)).toMatchObject({ campId: 'x', forat: 2, meu: true }); });
  it('després, el primer preferit que té forats situats, un de diferent cada dia', () => { const l = [camp('buit', []), camp('a', [1, 3])]; expect(triaEscena(undefined, l, l, 0)).toMatchObject({ campId: 'a', forat: 1 }); expect(triaEscena(undefined, l, l, 1)).toMatchObject({ campId: 'a', forat: 3 }); });
  it('sense preferits, el camp de mostra; i si no hi és, res', () => { expect(triaEscena(undefined, [], [camp('fontanals', [2])], 5)).toMatchObject({ campId: 'fontanals', meu: false }); expect(triaEscena(undefined, [], [camp('a', [1])], 0)).toBeNull(); });
  it('la llum segueix l\'hora, i la signatura canvia amb ella', () => { expect([7, 12, 17, 22, 3].map(llumAra)).toEqual(['mati', 'dia', 'tarda', 'vespre', 'vespre']); const e = triaEscena(undefined, [], [camp('fontanals', [2])], 0)!; expect(signaturaPaisatge(e, 'dia')).not.toBe(signaturaPaisatge(e, 'tarda')); });
});
