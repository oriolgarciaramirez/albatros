/**
 * Càlculs de hàndicap. Funcions pures.
 * Contrastades amb "Reglas del Sistema de Hándicaps" (WHS, edició 2024) de la RFEG:
 * regles 3.1, 5.1, 5.2, 6.1, 6.2 i apèndix C. Vegeu DECISIONS.md.
 */

/** Arrodoniment de les regles: 0,5 cap amunt, també en negatius (-1,5 passa a -1). */
export function arrodoneix(x: number, decimals = 0): number {
  const f = 10 ** decimals;
  const r = Math.floor(x * f + 0.5 + 1e-9) / f;
  return r === 0 ? 0 : r;
}

/** Regla 6.1a. Sense arrodonir. null si falten slope o course rating. */
export function handicapDeCamp(hi: number | null, slope: number | null, courseRating: number | null, par: number): number | null {
  if (hi === null || slope === null || courseRating === null) return null;
  return hi * (slope / 113) + (courseRating - par);
}

/** Regla 6.2a. El percentatge s'aplica a l'hàndicap de camp sense arrodonir. */
export function handicapDeJoc(handicapCamp: number | null, percentatge = 100): number | null {
  if (handicapCamp === null) return null;
  return arrodoneix(handicapCamp * (percentatge / 100));
}

/**
 * Cops rebuts en un forat (negatiu si els dona un jugador plus).
 * `index` és l'ordre de dificultat del forat dins dels `total` forats jugats.
 */
export function copsRebuts(handicapJoc: number, index: number | null, total = 18): number {
  if (index === null || total <= 0) return 0;
  const h = Math.abs(Math.trunc(handicapJoc));
  const voltes = Math.floor(h / total);
  const resta = h % total;
  if (handicapJoc >= 0) return voltes + (index <= resta ? 1 : 0);
  const dona = voltes + (index > total - resta ? 1 : 0);
  return dona === 0 ? 0 : -dona;
}

/** Ordre de dificultat (1 = més difícil) dels forats jugats. Serveix per a 9 i 18 forats. */
export function indexosRelatius(handicaps: (number | null)[]): (number | null)[] {
  if (handicaps.some((h) => h === null)) return handicaps.map(() => null);
  const ordre = [...(handicaps as number[])].sort((a, b) => a - b);
  return (handicaps as number[]).map((h) => ordre.indexOf(h) + 1);
}

export function puntsStableford(cops: number | null, aixecada: boolean, par: number, rebuts: number): number | null {
  if (aixecada) return 0;
  if (cops === null) return null;
  return Math.max(0, par + rebuts + 2 - cops);
}

/**
 * Regla 3.1: màxim per forat a efectes de hàndicap. Doble bogey net;
 * par + 5 si el jugador encara no té hàndicap, o si rep 4 cops o més amb un hàndicap de camp superior a 54.
 */
export function maximForat(par: number, rebuts: number, teHandicap: boolean, handicapCamp = 0): number {
  if (!teHandicap) return par + 5;
  if (handicapCamp > 54 && rebuts >= 4) return par + 5;
  return par + 2 + rebuts;
}

export type ForatPerAjustar = { par: number; index: number | null; cops: number | null; aixecada: boolean };

/** Resultat brut ajustat de 18 forats. null si no hi ha 18 forats complets o falta l'índex d'algun. */
export function resultatAjustat(forats: ForatPerAjustar[], handicapCamp: number | null): number | null {
  if (forats.length !== 18) return null;
  const hc = handicapCamp === null ? null : arrodoneix(handicapCamp);
  let total = 0;
  for (const f of forats) {
    if (f.cops === null && !f.aixecada) return null;
    if (hc !== null && f.index === null) return null;
    const max = maximForat(f.par, hc === null ? 0 : copsRebuts(hc, f.index), hc !== null, hc ?? 0);
    total += f.aixecada || f.cops === null ? max : Math.min(f.cops, max);
  }
  return total;
}

/** Regla 5.1. PCC (ASC en castellà) = 0 perquè l'app no el coneix. */
export function diferencial(ajustat: number | null, courseRating: number | null, slope: number | null, pcc = 0): number | null {
  if (ajustat === null || courseRating === null || slope === null || slope === 0) return null;
  return arrodoneix((113 / slope) * (ajustat - courseRating - pcc), 1);
}

/** Taula de la regla 5.2a: quants diferencials es fan servir i quin ajust s'hi aplica. */
export function taulaDiferencials(n: number): { millors: number; ajust: number } | null {
  if (n <= 0) return null;
  if (n <= 3) return { millors: 1, ajust: -2 };
  if (n === 4) return { millors: 1, ajust: -1 };
  if (n === 5) return { millors: 1, ajust: 0 };
  if (n === 6) return { millors: 2, ajust: -1 };
  if (n <= 8) return { millors: 2, ajust: 0 };
  if (n <= 11) return { millors: 3, ajust: 0 };
  if (n <= 14) return { millors: 4, ajust: 0 };
  if (n <= 16) return { millors: 5, ajust: 0 };
  if (n <= 18) return { millors: 6, ajust: 0 };
  if (n === 19) return { millors: 7, ajust: 0 };
  return { millors: 8, ajust: 0 };
}

/** Estimació no oficial. `diferencials` en ordre cronològic, del més antic al més recent. */
export function handicapEstimat(diferencials: number[]): { valor: number; usats: number; de: number } | null {
  const ultims = diferencials.slice(-20);
  const t = taulaDiferencials(ultims.length);
  if (!t) return null;
  const millors = [...ultims].sort((a, b) => a - b).slice(0, t.millors);
  const mitjana = millors.reduce((s, d) => s + d, 0) / millors.length;
  return { valor: Math.min(54, arrodoneix(mitjana + t.ajust, 1)), usats: t.millors, de: ultims.length };
}
