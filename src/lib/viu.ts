/** Estat de la partida en directe per a les pantalles. No porta Firebase: el motor (viuMotor.ts) només es baixa si es fa servir. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Punt } from '../tipus';
import { comptesActius } from './compte';
import type { CopDirecte, Discrepancia, JugadorDirecte, Posicio, Presencia } from './directe';
import { tr } from './i18n';
import type { Ronda } from '../tipus';

/** Les partides compartides fan servir el mateix projecte de Firebase que els comptes. */
export const directeActiu = comptesActius;
export type Connexio = 'connectant' | 'connectat' | 'sense';
export type EstatViu = {
  rondaId: string; codi: string; uid: string; amo: string; connexio: Connexio;
  /** Última vegada que el servidor ha contestat */
  contacte: number | null; pendents: number; discrepancies: Discrepancia[]; jugadors: JugadorDirecte[]; posicions: Record<string, Posicio>; cops: Record<string, CopDirecte[]>;
  /** Per què s'ha aturat, si s'ha aturat */
  aturada: 'fora' | 'esborrada' | null;
};
let estat: EstatViu | null = null;
const oients = new Set<() => void>();
export const posaViu = (e: EstatViu | null) => { estat = e; oients.forEach((f) => f()); };
export const viuAra = () => estat;
export const useViu = (rondaId: string): EstatViu | null => { const e = useSyncExternalStore((f) => { oients.add(f); return () => { oients.delete(f); }; }, () => estat); return e?.rondaId === rondaId ? e : null; };
export const motorViu = () => import('./viuMotor');

/** On sóc: la targeta ho diu i el motor decideix si cal enviar-ho. Mai surt del telèfon si no s'ha activat a la partida. */
let meva: { punt: (Punt & { precisio: number }) | null; quan: number } = { punt: null, quan: 0 };
export const informaPosicio = (punt: (Punt & { precisio: number }) | null) => { meva = { punt, quan: Date.now() }; };
export const mevaPosicio = () => (meva.punt && Date.now() - meva.quan < 60_000 ? meva.punt : null);

/** Hora que avança sola, per a rellotges i «fa 3 min». S'atura amb l'app amagada. */
export function useAra(ms = 1000) { const [t, setT] = useState(Date.now); useEffect(() => { const id = setInterval(() => { if (!document.hidden) setT(Date.now()); }, ms), f = () => setT(Date.now()); document.addEventListener('visibilitychange', f); return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); }; }, [ms]); return t; }
export const faQuant = (ms: number) => { const m = Math.floor(ms / 60_000); return m < 1 ? tr`fa menys d'un minut` : m < 60 ? tr`fa ${m} min` : tr`fa ${Math.floor(m / 60)} h`; };
export const textPresencia = (p: Presencia, x: Posicio | undefined, ara: number) => (p === 'connectat' ? tr`Connectat` : p === 'mai' ? tr`Encara no s'ha connectat` : tr`Sense connexió, ${faQuant(ara - x!.t)}`);

export function textErrorViu(e: unknown): string {
  const c = String((e as { code?: string }).code ?? (e as Error).message ?? '');
  if (/no-existeix/.test(c)) return tr`No hi ha cap partida amb aquest codi. Revisa'l amb qui te l'ha passat.`;
  if (/plena/.test(c)) return tr`La partida ja té quatre jugadors.`;
  if (/vetat/.test(c)) return tr`Qui organitza la partida t'ha tret. Demana-li un codi nou.`;
  if (/caducada/.test(c)) return tr`Aquesta partida ja és antiga i no s'hi pot entrar.`;
  if (/operation-not-allowed|admin-restricted/.test(c)) return tr`Les partides compartides encara no estan activades al servidor.`;
  if (/resource-exhausted|too-many-requests/.test(c)) return tr`S'ha arribat al límit gratuït d'avui. La targeta continua funcionant en aquest telèfon.`;
  if (!navigator.onLine || /unavailable|network|deadline|temps/.test(c)) return tr`Cal connexió per a això. Torna-ho a provar quan tinguis cobertura.`;
  return tr`No s'ha pogut connectar amb la partida. Torna-ho a provar.`;
}
export type Convidat = { ronda: Ronda; jugadors: JugadorDirecte[]; amo: string; creada: number };
