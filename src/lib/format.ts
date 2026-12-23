import type { Unitat } from '../tipus';
import { idioma, local, tr } from './i18n';

const IODA = 0.9144;
export const nombre = (x: number, decimals = 0) =>
  new Intl.NumberFormat(local(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(x).replace(/^-/, '−');
export const fins1 = (x: number) => new Intl.NumberFormat(local(), { maximumFractionDigits: 1 }).format(x).replace(/^-/, '−');
/** En anglès el símbol va davant */
export const euros = (x: number) => {
  const n = new Intl.NumberFormat(local(), { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 }).format(x);
  return idioma() === 'en' ? `€${n}` : `${n}\u00a0€`;
};

export const converteix = (metres: number, u: Unitat) => (u === 'yd' ? metres / IODA : metres);
export const aMetres = (valor: number, u: Unitat) => (u === 'yd' ? valor * IODA : valor);
export const dist = (metres: number, u: Unitat) => `${nombre(Math.round(converteix(metres, u)))}\u00a0${u}`;
export const km = (metres: number) => `${nombre(metres / 1000, metres < 10000 ? 1 : 0)}\u00a0km`;

const dos = (n: number) => String(n).padStart(2, '0');
export function data(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}
export const avuiISO = (d = new Date()) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const hora = (iso: string) => iso.slice(11, 16);
export function dataHora(iso: string): string {
  const d = new Date(iso);
  const dia = `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`, h = `${dos(d.getHours())}:${dos(d.getMinutes())}`;
  return tr`${dia} a les ${h}`;
}
export const nomDia = (iso: string) => new Intl.DateTimeFormat(local(), { weekday: 'long' }).format(new Date(iso.slice(0, 10) + 'T12:00'));
/** Dia curt per a llistes: ds. 22/12 */
export const diaCurt = (iso: string) => new Intl.DateTimeFormat(local(), { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso.slice(0, 10) + 'T12:00'));

/** Resultat respecte al par: −2, Par, +5 */
export const respectePar = (d: number) => (d === 0 ? tr`Par` : d > 0 ? `+${d}` : `−${Math.abs(d)}`);
/** Hàndicap: els plus s'escriuen amb + */
export const handicap = (h: number) => (h < 0 ? `+${nombre(Math.abs(h), 1)}` : nombre(h, 1));
export const handicapEnter = (h: number) => (h < 0 ? `+${Math.abs(h)}` : String(h));

/** Llegeix un número escrit amb coma o punt. null si és buit; NaN si no és vàlid. */
export function llegeixNombre(t: string): number | null {
  const s = t.trim().replace(',', '.');
  if (s === '') return null;
  return /^[+-]?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
/** Hàndicap index escrit per l'usuari: "+2,1" és un plus i es desa en negatiu. */
export function llegeixHandicap(t: string): number | null {
  const s = t.trim();
  if (s === '') return null;
  const n = llegeixNombre(s);
  if (n === null || Number.isNaN(n)) return NaN;
  const v = s.startsWith('+') ? -Math.abs(n) : n;
  return v < -10 || v > 54 ? NaN : v;
}
export const plural = (n: number, un: string, molts: string) => `${nombre(n)}\u00a0${n === 1 ? un : molts}`;
export const mesosDes = (iso: string, ara = new Date()) => {
  const d = new Date(iso + 'T12:00');
  return (ara.getFullYear() - d.getFullYear()) * 12 + ara.getMonth() - d.getMonth() - (ara.getDate() < d.getDate() ? 1 : 0);
};
export const nouId = () => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
export const inicials = (nom: string) => nom.trim().split(/\s+/).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('') || '?';
