import type { Punt } from '../tipus';
import { bd } from './bd';
import { idioma, tr } from './i18n';

export type HoraMeteo = { hora: string; temp: number; probPluja: number | null; pluja: number; vent: number; ratxa: number; direccio: number; codi: number };
export type Previsio = { clau: string; obtinguda: string; hores: HoraMeteo[]; dies: { data: string; sortida: string; posta: string }[] };

// Contractes comprovats en viu el 22/12/2026 amb api.open-meteo.com/v1/forecast
const URL_API = 'https://api.open-meteo.com/v1/forecast';
export const clauMeteo = (p: Punt) => `${p.lat.toFixed(2)},${p.lng.toFixed(2)}`;
const VIGENCIA = 60 * 60 * 1000;

export async function obtePrevisio(p: Punt, forca = false): Promise<{ previsio: Previsio; deCau: boolean }> {
  const clau = clauMeteo(p);
  const desada = await bd.meteo.get(clau);
  if (desada && !forca && Date.now() - Date.parse(desada.obtinguda) < VIGENCIA) return { previsio: desada, deCau: false };
  try {
    const q = new URLSearchParams({
      latitude: p.lat.toFixed(4), longitude: p.lng.toFixed(4),
      hourly: 'temperature_2m,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code',
      daily: 'sunrise,sunset', timezone: 'Europe/Madrid', forecast_days: '7', wind_speed_unit: 'kmh',
    });
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    const r = await fetch(`${URL_API}?${q}`, { signal: ctl.signal }).finally(() => clearTimeout(t));
    if (!r.ok) throw new Error(tr`Open-Meteo ${r.status}`);
    const previsio = llegeixResposta(clau, await r.json());
    await bd.meteo.put(previsio);
    return { previsio, deCau: false };
  } catch (e) {
    if (desada) return { previsio: desada, deCau: true };
    throw e;
  }
}

export function llegeixResposta(clau: string, j: any, ara = new Date()): Previsio {
  const h = j.hourly, d = j.daily;
  if (!h?.time?.length || !d?.time?.length) throw new Error(tr`Resposta inesperada`);
  return {
    clau, obtinguda: ara.toISOString(),
    hores: h.time.map((hora: string, i: number) => ({ hora, temp: h.temperature_2m[i], probPluja: h.precipitation_probability[i] ?? null, pluja: h.precipitation[i] ?? 0, vent: h.wind_speed_10m[i], ratxa: h.wind_gusts_10m[i], direccio: h.wind_direction_10m[i], codi: h.weather_code[i] })).filter((x: HoraMeteo) => x.temp !== null && x.vent !== null),
    dies: d.time.map((data: string, i: number) => ({ data, sortida: d.sunrise[i], posta: d.sunset[i] })),
  };
}

export type Icon = 'sol' | 'nuvolsol' | 'nuvol' | 'boira' | 'pluja' | 'neu' | 'tempesta';
/** Codis WMO segons la documentació d'Open-Meteo */
export function codiTemps(c: number): { text: string; icona: Icon } {
  if (c === 0) return { text: tr`Serè`, icona: 'sol' };
  if (c === 1) return { text: tr`Poc ennuvolat`, icona: 'nuvolsol' };
  if (c === 2) return { text: tr`Mig ennuvolat`, icona: 'nuvolsol' };
  if (c === 3) return { text: tr`Cobert`, icona: 'nuvol' };
  if (c === 45 || c === 48) return { text: tr`Boira`, icona: 'boira' };
  if (c >= 51 && c <= 57) return { text: tr`Plugim`, icona: 'pluja' };
  if (c === 61 || c === 80) return { text: tr`Pluja feble`, icona: 'pluja' };
  if (c === 63 || c === 81) return { text: tr`Pluja`, icona: 'pluja' };
  if (c === 65 || c === 82) return { text: tr`Pluja forta`, icona: 'pluja' };
  if (c === 66 || c === 67) return { text: tr`Pluja gelant`, icona: 'pluja' };
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { text: tr`Neu`, icona: 'neu' };
  if (c >= 95) return { text: tr`Tempesta`, icona: 'tempesta' };
  return { text: tr`Sense dades`, icona: 'nuvol' };
}
const PUNTS = { ca: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], es: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] };
export const puntCardinal = (g: number) => PUNTS[idioma()][Math.round((((g % 360) + 360) % 360) / 45) % 8]!;

export const RATXA_FORTA = 50;
export type ResumJoc = { hores: HoraMeteo[]; tempMin: number; tempMax: number; ventMitja: number; ratxaMax: number; direccio: number; pluja: number; probMax: number | null; avisos: string[] };
/** Resum de les hores de joc a partir de l'hora de sortida. */
export function resumJoc(p: Previsio, inici: string, durada: number): ResumJoc | null {
  const i = p.hores.findIndex((h) => h.hora === inici);
  if (i < 0) return null;
  const hores = p.hores.slice(i, i + durada);
  if (hores.length < durada) return null;
  let x = 0, y = 0;
  for (const h of hores) { x += h.vent * Math.sin((h.direccio * Math.PI) / 180); y += h.vent * Math.cos((h.direccio * Math.PI) / 180); }
  const probs = hores.map((h) => h.probPluja).filter((v): v is number => v !== null);
  const ratxaMax = Math.max(...hores.map((h) => h.ratxa));
  const avisos: string[] = [];
  const tempesta = hores.find((h) => h.codi >= 95);
  if (tempesta) avisos.push(tr`Tempesta prevista cap a les ${tempesta.hora.slice(11, 16)}. No juguis amb llamps a prop.`);
  if (ratxaMax >= RATXA_FORTA) avisos.push(tr`Ratxes de fins a ${Math.round(ratxaMax)} km/h.`);
  const posta = p.dies.find((d) => d.data === inici.slice(0, 10))?.posta;
  const [hh, mm] = inici.slice(11, 16).split(':').map(Number);
  const fi = hh! * 60 + mm! + durada * 60;
  if (posta) {
    const [ph, pm] = posta.slice(11, 16).split(':').map(Number);
    if (fi > ph! * 60 + pm!) avisos.push(tr`El sol es pon a les ${posta.slice(11, 16)}, abans d'acabar la ronda.`);
  }
  return { hores, tempMin: Math.min(...hores.map((h) => h.temp)), tempMax: Math.max(...hores.map((h) => h.temp)), ventMitja: hores.reduce((s, h) => s + h.vent, 0) / hores.length, ratxaMax, direccio: ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360, pluja: hores.reduce((s, h) => s + h.pluja, 0), probMax: probs.length ? Math.max(...probs) : null, avisos };
}
