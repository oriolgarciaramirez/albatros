import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creaRitme } from '../src/lib/ritme';

let cua: ((t: number) => void)[] = [], ara = 0;
beforeEach(() => { vi.useFakeTimers(); cua = []; ara = 0; vi.stubGlobal('window', globalThis); vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => cua.push(f)); vi.stubGlobal('cancelAnimationFrame', () => {}); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const passa = (dt: number) => { ara += dt; const l = cua; cua = []; l.forEach((f) => f(ara)); };
describe('ritme del 3D', () => {
  it('molts avisos alhora fan un sol dibuix', () => { let n = 0; const r = creaRitme(() => n++, () => {}, 2); for (let i = 0; i < 20; i++) r.demana(); passa(16); expect(n).toBe(1); });
  it('si va sobrat no toca la resolució', () => { const d: number[] = []; const r = creaRitme(() => {}, (x) => d.push(x), 2); for (let i = 0; i < 200; i++) { r.demana(); passa(16); } expect(r.nivell()).toBe(0); expect(d).toEqual([]); });
  it('si va just, la baixa mentre es mou i la torna a posar sencera en aturar-se', () => { const d: number[] = []; let n = 0; const r = creaRitme(() => n++, (x) => d.push(x), 2); for (let i = 0; i < 60; i++) { r.demana(); passa(45); } expect(r.nivell()).toBeGreaterThan(0); expect(d.at(-1)).toBeLessThan(2); const abans = n; vi.advanceTimersByTime(300); expect(d.at(-1)).toBe(2); expect(n).toBe(abans + 1); });
  it('un cop aturat no dibuixa res més', () => { let n = 0; const r = creaRitme(() => n++, () => {}, 2); r.demana(); r.atura(); passa(16); expect(n).toBe(0); });
});
