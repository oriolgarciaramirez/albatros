import type { Punt } from '../tipus';
import { tr } from './i18n';

const RADI = 6371008.8;
const rad = (g: number) => (g * Math.PI) / 180;

/** Distància en línia recta, en metres. */
export function distancia(a: Punt, b: Punt): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADI * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Rumb inicial de a cap a b, en graus des del nord. */
export function rumb(a: Punt, b: Punt): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export type VentRelatiu = { tipus: 'en contra' | 'a favor' | 'lateral'; costat: 'esquerra' | 'dreta' | null; angle: number };

/**
 * Vent respecte a la línia de joc. `direccio` és d'on ve el vent (conveni meteorològic).
 * angle 0 = de cara, 180 = d'esquena. Es considera lateral entre 45 i 135 graus.
 */
export function ventRelatiu(direccio: number, rumbForat: number): VentRelatiu {
  const angle = ((direccio - rumbForat + 540) % 360) - 180;
  const abs = Math.abs(angle);
  if (abs < 45) return { tipus: 'en contra', costat: null, angle };
  if (abs > 135) return { tipus: 'a favor', costat: null, angle };
  return { tipus: 'lateral', costat: angle > 0 ? 'dreta' : 'esquerra', angle };
}

export function urlComArribarHi(p: Punt): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
}

/** «Vent en contra de 12 km/h, segons la previsió» */
export const textVent = (v: VentRelatiu, kmh: string): string =>
  v.tipus === 'en contra' ? tr`Vent en contra de ${kmh} km/h, segons la previsió` : v.tipus === 'a favor' ? tr`Vent a favor de ${kmh} km/h, segons la previsió`
    : v.costat === 'dreta' ? tr`Vent lateral per la dreta de ${kmh} km/h, segons la previsió` : tr`Vent lateral per l'esquerra de ${kmh} km/h, segons la previsió`;
