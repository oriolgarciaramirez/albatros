import { describe, expect, it } from 'vitest';
import { arrodoneix, copsRebuts, diferencial, handicapDeCamp, handicapDeJoc, handicapEstimat, indexosRelatius, maximForat, puntsStableford, resultatAjustat, taulaDiferencials } from '../src/lib/handicap';

const INDEX18 = Array.from({ length: 18 }, (_, i) => i + 1);

describe('arrodoniment', () => {
  it('0,5 puja, i en negatius va cap a zero', () => {
    expect(arrodoneix(9.5)).toBe(10);
    expect(arrodoneix(-1.5)).toBe(-1);
    expect(arrodoneix(-0.4)).toBe(0);
    expect(Object.is(arrodoneix(-0.4), 0)).toBe(true);
  });
  it('exemples de la regla 5.1c', () => {
    expect(arrodoneix(-1.54, 1)).toBe(-1.5);
    expect(arrodoneix(-1.55, 1)).toBe(-1.5);
    expect(arrodoneix(-1.56, 1)).toBe(-1.6);
  });
});

describe('hàndicap de camp i de joc', () => {
  it("exemple de l'aclariment 6.2a/1: el percentatge s'aplica sense arrodonir abans", () => {
    const a = handicapDeCamp(8.6, 125, 71, 71)!, b = handicapDeCamp(10.3, 125, 71, 71)!;
    expect(a).toBeCloseTo(9.5132, 3);
    expect(b).toBeCloseTo(11.3938, 3);
    expect(handicapDeJoc(a)).toBe(10);
    expect(handicapDeJoc(b)).toBe(11);
    expect(handicapDeJoc(a, 85)).toBe(8);
    expect(handicapDeJoc(b, 85)).toBe(10);
  });
  it('hàndicap plus', () => {
    expect(handicapDeJoc(handicapDeCamp(-2, 113, 72, 72))).toBe(-2);
    expect(handicapDeJoc(handicapDeCamp(-3, 113, 72, 72), 50)).toBe(-1); // -1,5 puja cap a zero
  });
  it('sense slope, course rating o index no es calcula', () => {
    expect(handicapDeCamp(10, null, 71, 71)).toBeNull();
    expect(handicapDeCamp(10, 125, null, 71)).toBeNull();
    expect(handicapDeCamp(null, 125, 71, 71)).toBeNull();
    expect(handicapDeJoc(null)).toBeNull();
  });
});

describe('repartiment de cops', () => {
  const total = (h: number, n = 18) => Array.from({ length: n }, (_, i) => copsRebuts(h, i + 1, n)).reduce((a, b) => a + b, 0);
  it('la suma sempre és el hàndicap de joc', () => {
    for (let h = -20; h <= 60; h++) { expect(total(h)).toBe(h); expect(total(h, 9)).toBe(h); }
  });
  it('menys de 18: els forats més difícils', () => {
    expect(INDEX18.filter((i) => copsRebuts(5, i) === 1)).toEqual([1, 2, 3, 4, 5]);
  });
  it('més de 18: segona volta', () => {
    expect(copsRebuts(20, 1)).toBe(2);
    expect(copsRebuts(20, 2)).toBe(2);
    expect(copsRebuts(20, 3)).toBe(1);
    expect(copsRebuts(40, 4)).toBe(3);
  });
  it('plus: dona cops començant pel forat 18 (apèndix C)', () => {
    expect(INDEX18.filter((i) => copsRebuts(-2, i) === -1)).toEqual([17, 18]);
    expect(copsRebuts(-2, 1)).toBe(0);
  });
  it('9 forats: ordre relatiu dels forats jugats', () => {
    expect(indexosRelatius([7, 13, 3, 15, 11, 1, 17, 5, 9])).toEqual([4, 7, 2, 8, 6, 1, 9, 3, 5]);
    expect(copsRebuts(5, 5, 9)).toBe(1);
    expect(copsRebuts(5, 6, 9)).toBe(0);
    expect(copsRebuts(11, 2, 9)).toBe(2);
  });
  it("sense l'índex d'un forat no es reparteix res", () => {
    expect(indexosRelatius([1, null, 3])).toEqual([null, null, null]);
    expect(copsRebuts(18, null)).toBe(0);
  });
});

describe('Stableford', () => {
  it('taula de punts nets', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((c) => puntsStableford(c, false, 4, 0))).toEqual([5, 4, 3, 2, 1, 0, 0]);
    expect(puntsStableford(2, false, 5, 0)).toBe(5); // albatros
  });
  it('amb cops rebuts i donats', () => {
    expect(puntsStableford(5, false, 4, 1)).toBe(2);
    expect(puntsStableford(4, false, 4, -1)).toBe(1);
  });
  it('bola aixecada val 0 i un forat sense apuntar no val res', () => {
    expect(puntsStableford(null, true, 4, 2)).toBe(0);
    expect(puntsStableford(null, false, 4, 2)).toBeNull();
  });
});

describe('resultat ajustat i diferencial', () => {
  it('diagrama 3.1b de les regles: hàndicap 16, brut 88, ajustat 86', () => {
    const par = [4, 4, 4, 3, 4, 5, 3, 4, 4, 3, 4, 5, 3, 4, 5, 3, 4, 4];
    const idx = [7, 13, 3, 15, 11, 1, 17, 5, 9, 18, 12, 4, 14, 8, 2, 16, 6, 10];
    const cops = [5, 5, 6, 4, 5, 5, 3, 5, 5, 3, 4, 6, 4, 5, 5, 3, 9, 6];
    expect(par.reduce((a, b) => a + b)).toBe(70);
    expect(cops.reduce((a, b) => a + b)).toBe(88);
    const f = par.map((p, i) => ({ par: p, index: idx[i]!, cops: cops[i]!, aixecada: false }));
    expect(resultatAjustat(f, 16)).toBe(86);
  });
  const pla = (cops: number | null, aixecada = false) => INDEX18.map((i) => ({ par: 4, index: i, cops, aixecada }));
  it('bola aixecada = doble bogey net', () => {
    const f = pla(4); f[0] = { par: 4, index: 1, cops: null, aixecada: true };
    expect(resultatAjustat(f, 18)).toBe(17 * 4 + 7);
    expect(resultatAjustat(f, -1)).toBe(17 * 4 + 6);
  });
  it('sense hàndicap, el màxim és par + 5 (regla 3.1a)', () => {
    const f = pla(4); f[3]!.cops = 12;
    expect(resultatAjustat(f, null)).toBe(17 * 4 + 9);
    expect(maximForat(5, 0, false)).toBe(10);
  });
  it('més de 54 i 4 cops al forat: par + 5', () => { expect(maximForat(4, 4, true, 58)).toBe(9); expect(maximForat(4, 3, true, 54)).toBe(9); });
  it('falten dades: no es calcula', () => {
    const f = pla(4); f[2]!.cops = null;
    expect(resultatAjustat(f, 10)).toBeNull();
    expect(resultatAjustat(pla(4).slice(0, 9), 10)).toBeNull();
    expect(resultatAjustat(pla(4).map((x) => ({ ...x, index: null })), 10)).toBeNull();
    expect(diferencial(null, 70, 113)).toBeNull();
    expect(diferencial(80, null, 113)).toBeNull();
    expect(diferencial(80, 70, null)).toBeNull();
  });
  it('diferencial', () => {
    expect(diferencial(86, 70.7, 133)).toBe(13); // 12,999
    expect(diferencial(90, 71, 125)).toBe(17.2);
    expect(diferencial(68, 71.6, 137)).toBe(-3);
  });
});

describe('hàndicap estimat', () => {
  it('taula oficial de menys de 20', () => {
    const t = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 17, 18, 19, 20, 33].map((n) => { const x = taulaDiferencials(n)!; return [n, x.millors, x.ajust]; });
    expect(t).toEqual([[1, 1, -2], [2, 1, -2], [3, 1, -2], [4, 1, -1], [5, 1, 0], [6, 2, -1], [7, 2, 0], [8, 2, 0], [9, 3, 0], [11, 3, 0], [12, 4, 0], [14, 4, 0], [15, 5, 0], [16, 5, 0], [17, 6, 0], [18, 6, 0], [19, 7, 0], [20, 8, 0], [33, 8, 0]]);
    expect(taulaDiferencials(0)).toBeNull();
  });
  it('8 millors dels últims 20, oblidant els antics', () => {
    const vells = [1, 1, 1], ultims = Array.from({ length: 20 }, (_, i) => 10 + i);
    expect(handicapEstimat([...vells, ...ultims])).toEqual({ valor: 13.5, usats: 8, de: 20 });
  });
  it('casos límit', () => {
    expect(handicapEstimat([])).toBeNull();
    expect(handicapEstimat([15])).toEqual({ valor: 13, usats: 1, de: 1 });
    expect(handicapEstimat([80, 90])!.valor).toBe(54);
    expect(handicapEstimat([-1.2, 0, 1, 2, 3])!.valor).toBe(-1.2);
  });
});
