import type { Cop, Punt } from '../tipus';
import { distancia } from './geo';
import { clauUsuari } from './sessio';

/** Punt de sortida del cop en curs. Quan es desa un cop, la bola passa a ser la sortida del següent. */
export type Mesura = { rondaId: string; forat: number; punt: Punt; precisio: number; objectiu?: Punt | null };
type Magatzem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const NOM = 'mesura';
const llegeix = (s: Magatzem, clau: string): Mesura | null => {
  try { const m = JSON.parse(s.getItem(clau) ?? 'null'); return typeof m?.rondaId === 'string' && typeof m?.forat === 'number' && Number.isFinite(m?.punt?.lat) && Number.isFinite(m?.punt?.lng) ? m : null; } catch { return null; }
};
/** Cada usuari té la seva. Fins a la 2.6 es desava sense usuari: si és d'aquesta ronda, es trasllada. */
export function llegeixMesura(rondaId: string, clau = clauUsuari(NOM), s: Magatzem = localStorage): Mesura | null {
  const m = llegeix(s, clau);
  if (m) return m.rondaId === rondaId ? m : null;
  if (clau === NOM) return null;
  const vella = llegeix(s, NOM);
  if (vella?.rondaId !== rondaId) return null;
  try { s.setItem(clau, JSON.stringify(vella)); s.removeItem(NOM); } catch { /* sense espai */ }
  return vella;
}
export function desaMesura(m: Mesura | null, clau = clauUsuari(NOM), s: Magatzem = localStorage) {
  try { if (m) s.setItem(clau, JSON.stringify(m)); else s.removeItem(clau); } catch { /* sense espai */ }
}
/** En acabar o descartar una ronda, el seu punt de sortida ja no val. */
export function oblidaMesura(rondaId: string) { if (llegeixMesura(rondaId)) desaMesura(null); }

/**
 * Punt de sortida després d'esborrar cops. Si sortia de la bola d'un cop que ja no hi és, torna on s'havia picat aquell cop,
 * i així enrere si també s'ha esborrat l'anterior.
 */
export function mesuraSenseCops(m: Mesura | null, abans: Cop[], queden: Cop[]): Mesura | null {
  const hiSon = new Set(queden.map((c) => c.id));
  let trets = abans.filter((c) => !hiSon.has(c.id));
  for (let i = trets.length - 1; m && i >= 0; i--) {
    const c = trets.find((x) => x.numeroForat === m!.forat && distancia(x.final, m!.punt) < 0.01);
    if (!c) break;
    trets = trets.filter((x) => x !== c);
    m = { ...m, punt: c.inici, precisio: c.precisio, objectiu: c.objectiu ?? null };
  }
  return m;
}
