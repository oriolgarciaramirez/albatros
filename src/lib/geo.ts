import type { Punt } from '../tipus';
import { tr } from './i18n';

const RADI = 6371008.8;
const rad = (g: number) => (g * Math.PI) / 180;

/**
 * Radis de curvatura de l'el·lipsoide GRS80 a la latitud mitjana: M en sentit nord-sud, N en sentit est-oest.
 * A l'escala d'un camp l'error respecte de la geodèsica exacta és inferior a 1 cm. Amb una esfera seria de fins al 0,3 %.
 */
const A = 6378137, E2 = 0.00669438002290;
const radis = (lat: number) => { const s = 1 - E2 * Math.sin(rad(lat)) ** 2; return { m: (A * (1 - E2)) / s ** 1.5, n: (A / Math.sqrt(s)) * Math.cos(rad(lat)) }; };
/** Desplaçament local de a cap a b, en metres cap a l'est i cap al nord. */
export function pla(a: Punt, b: Punt): { e: number; n: number } {
  const r = radis((a.lat + b.lat) / 2);
  return { e: rad(b.lng - a.lng) * r.n, n: rad(b.lat - a.lat) * r.m };
}
/** Distància en línia recta, en metres. */
export function distancia(a: Punt, b: Punt): number {
  if (Math.abs(a.lat - b.lat) + Math.abs(a.lng - b.lng) < 0.2) { const p = pla(a, b); return Math.hypot(p.e, p.n); }
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADI * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Rumb de a cap a b, en graus des del nord. */
export function rumb(a: Punt, b: Punt): number {
  if (Math.abs(a.lat - b.lat) + Math.abs(a.lng - b.lng) < 0.2) { const p = pla(a, b); return ((Math.atan2(p.e, p.n) * 180) / Math.PI + 360) % 360; }
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
/** Punt que surt d'avançar `metres` en un rumb. Per a distàncies de joc. */
export function avanca(p: Punt, graus: number, metres: number): Punt {
  const n = metres * Math.cos(rad(graus)), e = metres * Math.sin(rad(graus));
  let r = radis(p.lat);
  const lat = p.lat + (n / r.m) * (180 / Math.PI);
  r = radis((p.lat + lat) / 2);
  return { lat: p.lat + (n / r.m) * (180 / Math.PI), lng: p.lng + (e / r.n) * (180 / Math.PI) };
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
