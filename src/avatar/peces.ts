/**
 * Les peces de la cara, dibuixades com a traços SVG. Les fan servir el 3D (pintades sobre la cara) i els botons per triar-les, així
 * el que es toca és el que surt. Totes van dins d'un quadre de −50 a 50, amb la y cap avall. Dissenys propis.
 */
export type Ull = { /** Forma de l'obertura de l'ull. Sense, és un ull d'una sola peça */ obert?: string; /** Traç de la parpella de dalt i les pestanyes */ linia?: string; ple?: string; /** Mida de l'iris */ iris?: number };
export const ULLS: Ull[] = [
  { obert: 'M-34 2C-30 -30 30 -32 35 0C30 28 -28 30 -34 2Z', linia: 'M-37 1C-31 -34 31 -37 38 -2', iris: 21 },
  { obert: 'M-30 0C-30 -40 30 -40 30 0C30 40 -30 40 -30 0Z', linia: 'M-31 -10C-24 -41 24 -41 31 -10', iris: 23 },
  { obert: 'M-38 6C-26 -20 18 -28 38 -8C28 18 -18 24 -38 6Z', linia: 'M-41 6C-27 -25 20 -34 42 -11', iris: 18 },
  { obert: 'M-36 -2C-20 -12 20 -14 37 -2C24 16 -20 18 -36 -2Z', linia: 'M-40 -2C-20 -18 20 -20 41 -3', iris: 15 },
  { ple: 'M-13 0C-13 -26 13 -26 13 0C13 26 -13 26 -13 0Z' },
  { ple: 'M-19 0A19 19 0 1 0 19 0A19 19 0 1 0 -19 0Z' },
  { linia: 'M-30 8C-18 -14 18 -14 30 8' },
  { obert: 'M-35 -12C-14 -18 14 -18 36 -10C32 26 -28 28 -35 -12Z', linia: 'M-39 -13C-14 -21 14 -21 40 -10', iris: 20 },
];
/** Celles: línia central i gruix a cada extrem */
export type Cella = { p: [number, number][]; g0: number; g1: number };
export const CELLES: Cella[] = [
  { p: [[-40, 3], [-10, -6], [20, -8], [42, 5]], g0: 14, g1: 7 }, { p: [[-40, 2], [-12, -2], [14, -3], [40, 0]], g0: 15, g1: 9 }, { p: [[-38, 12], [-8, -10], [18, -16], [42, 4]], g0: 7, g1: 4 },
  { p: [[-40, 10], [-14, 0], [14, -9], [40, -14]], g0: 17, g1: 8 }, { p: [[-40, -10], [-14, -4], [14, 2], [40, 10]], g0: 12, g1: 7 }, { p: [[-24, 2], [-8, -5], [8, -5], [24, 2]], g0: 15, g1: 11 },
];
/** Nas: es fon amb la cara. Mides en unitats de cap */
export type Nas = { r: number; ample: number; surt: number; pont: number; baix?: number };
export const NASSOS: Nas[] = [{ r: 0.52, ample: 1.05, surt: 0.32, pont: 0.18 }, { r: 0.4, ample: 1, surt: 0.18, pont: 0 }, { r: 0.6, ample: 1.35, surt: 0.3, pont: 0.24 }, { r: 0.42, ample: 0.85, surt: 0.62, pont: 0.3, baix: 0.1 }, { r: 0.5, ample: 0.95, surt: 0.46, pont: 0.42, baix: 0.35 }, { r: 0.3, ample: 1.5, surt: 0.12, pont: 0.05 }];
export type Boca = { linia?: string; g?: number; dins?: string; dents?: string; llengua?: string; llavi?: string; /** Punts a les comissures */ clot?: boolean };
export const BOQUES: Boca[] = [
  { linia: 'M-30 -6C-14 12 14 12 30 -6', g: 6, clot: true }, { linia: 'M-24 0C-10 3 10 3 24 0', g: 6 },
  { dins: 'M-34 -12C-14 -6 14 -6 34 -12C30 24 -30 24 -34 -12Z', dents: 'M-31 -11C-14 -5 14 -5 31 -11L28 0C12 5 -12 5 -28 0Z', llengua: 'M-16 13C-8 4 10 4 17 12C8 20 -8 20 -16 13Z' },
  { linia: 'M-22 4C-4 8 14 4 28 -10', g: 6 }, { llavi: 'M-30 0C-18 -12 -6 -13 0 -8C6 -13 18 -12 30 0C18 15 -18 15 -30 0Z', linia: 'M-29 0C-12 4 12 4 29 0', g: 3 },
  { dins: 'M-11 0C-11 -15 11 -15 11 0C11 15 -11 15 -11 0Z' }, { dents: 'M-34 -9C-14 -3 14 -3 34 -9C30 14 -30 14 -34 -9Z', linia: 'M-36 -10C-14 -3 14 -3 36 -10C31 15 -31 15 -36 -10Z', g: 4 }, { linia: 'M-22 6C-10 -4 10 -4 22 6', g: 6 },
];
/** Forma de la cara: amplada, alçada, fondària, com de quadrada i quant s'aprima cap a la barbeta */
export type Cara = { a: number; b: number; c: number; p: number; fi: number; galta: number };
export const CARES: Cara[] = [{ a: 4.3, b: 4.5, c: 4.15, p: 2.35, fi: 0.04, galta: 0.05 }, { a: 4.05, b: 4.8, c: 4.1, p: 2.25, fi: 0.13, galta: 0.02 }, { a: 4.15, b: 4.55, c: 4.05, p: 2.95, fi: 0.0, galta: 0 }, { a: 3.85, b: 5.1, c: 4.05, p: 2.45, fi: 0.08, galta: 0 }, { a: 4.35, b: 4.75, c: 4.1, p: 2.2, fi: 0.27, galta: 0.03 }, { a: 4.5, b: 4.35, c: 4.2, p: 2.45, fi: -0.03, galta: 0.09 }];
