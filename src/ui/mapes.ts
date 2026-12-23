import type { ExpressionSpecification as Ex, GeoJSONSource, LayerSpecification, Map as MapaGL, StyleSpecification } from 'maplibre-gl';
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { tr } from '../lib/i18n';
import { carregaContorns, type Contorn } from '../lib/relleu';
import { TESSELES } from './mapes-url';
import imatges from '../../dades/mapes-camps.json';

/**
 * Cartografia pròpia sobre les tessel·les vectorials, l'ortofoto i el model d'elevacions de l'ICGC (CC BY 4.0), comprovats el 22/12/2026.
 * El límit de cada camp i els contorns de greens, carrers, búnquers i aigua són d'OpenStreetMap (ODbL 1.0).
 */
export type Capa = 'mapa' | 'satellit' | 'relleu';
const G = 'https://geoserveis.icgc.cat', ANTIC: Record<string, string> = { topografic: 'mapa', orto: 'satellit' };
export const normalitzaCapa = (c: string): Capa => (ANTIC[c] ?? c) as Capa;
export const ATRIBUCIO = '© <a href="https://www.icgc.cat" target="_blank" rel="noreferrer">ICGC</a>, CC BY 4.0 · © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

const CLAR = { terra: '#f3f1ea', bosc: '#d5e5c5', herba: '#e3edd3', urba: '#e9e6df', aigua: '#a4d3ec', aiguaT: '#3f7fa3', edifici: '#e0dbd0', edificiV: '#d0c9bb', cami: '#ffffff', camiV: '#ddd6c8', via: '#ffffff', viaV: '#cfc7b6', gran: '#ffe3a1', granV: '#e6bd62', auto: '#ffcb77', autoV: '#dd9a3c', limit: '#b6ab98', text: '#303a33', text2: '#6d766f', halo: '#ffffffe0', corba: '#b89f74', ombra: '#5d5a48', llum: '#ffffff', golf: '#b9dc9a', golfV: '#4c8f4a', carrer: '#9fd07c', green: '#6fbf62', tee: '#8ccb74', sorra: '#f3e2b2', sorraV: '#d8c083' };
const zoom = (...p: number[]): Ex => ['interpolate', ['exponential', 1.5], ['zoom'], ...p] as Ex, es = (camp: string, ...v: string[]): Ex => ['match', ['get', camp], v, true, false] as Ex;
/** Les imatges es queden a sota dels carrers fins que ja no hi fan falta: el mapa no queda mai buit mentre carrega */
const FOSA: Ex = ['interpolate', ['linear'], ['zoom'], 15.4, 1, 16.6, 0];
const NOM: Ex = ['coalesce', ['get', 'name:latin'], ['get', 'name']];

/** Per sota d'aquest zoom es fa servir el mapa general propi (eines/mapa): una imatge lleugera. Les tessel·les vectorials d'un país sencer pesen un mega cadascuna i encallen el telèfon. */
const DETALL = 11;
/** Zoom on comencen els carrers vectorials. Els mosaics de l'11 al 13 pesen uns 230 kB cadascun; els del 14, uns 60. Fins aquí es veu la imatge pròpia de cada camp. */
const CARRERS = 14;
export function estil(capa: Capa): StyleSpecification {
  const sat = capa === 'satellit', C = sat ? { ...CLAR, text: '#ffffff', halo: '#0b140fcc', text2: '#e2ece4', limit: '#ffffff' } : CLAR, vec = (id: string, l: string, x: object): LayerSpecification => ({ id, source: 'icgc', 'source-layer': l, ...x }) as LayerSpecification;
  // Vies de menys a més importants: primer la vora i després l'interior, perquè les cruïlles quedin netes
  const vies: [string, string[], string, string, number[], number][] = [['cami', ['path', 'track', 'pedestrian'], C.cami, C.camiV, [13, 0.4, 16, 2, 19, 7], 13], ['minor', ['minor', 'service'], C.via, C.viaV, [12, 0.3, 14, 1.6, 17, 9, 19, 20], 12.5], ['terc', ['tertiary'], C.via, C.viaV, [10, 0.5, 13, 2.2, 17, 12, 19, 26], 10], ['secu', ['secondary'], C.gran, C.granV, [9, 0.6, 13, 3, 17, 14, 19, 30], 9], ['prim', ['primary', 'trunk'], C.gran, C.granV, [7, 0.6, 12, 3, 17, 17, 19, 36], 7], ['auto', ['motorway'], C.auto, C.autoV, [6, 0.8, 11, 3.2, 17, 20, 19, 42], 6]];
  const v = vies.flatMap(([id, cl, , vora, w, z]) => [vec(`${id}-vora`, 'transportation', { type: 'line', minzoom: z, filter: ['all', es('class', ...cl), ['==', ['geometry-type'], 'LineString']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': vora, 'line-width': zoom(...w.map((n, i) => (i % 2 ? n + Math.min(2, 0.6 + n * 0.14) : n))) } })]).concat(vies.map(([id, cl, col, , w, z]) => vec(id, 'transportation', { type: 'line', minzoom: z, filter: ['all', es('class', ...cl), ['==', ['geometry-type'], 'LineString']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': col, 'line-width': zoom(...w) } })));
  const base: LayerSpecification[] = sat ? [{ id: 'orto', type: 'raster', source: 'orto', paint: { 'raster-saturation': 0.1, 'raster-brightness-min': 0.07, 'raster-fade-duration': 180 } }] : [
    { id: 'lluny', type: 'raster', source: 'lluny', maxzoom: DETALL, paint: { 'raster-fade-duration': 0 } },
    { id: 'general', type: 'raster', source: 'general', maxzoom: 17, paint: { 'raster-opacity': FOSA, 'raster-fade-duration': 0 } },
    vec('bosc', 'landcover', { type: 'fill', filter: es('class', 'wood'), paint: { 'fill-color': C.bosc } }), vec('herba', 'landcover', { type: 'fill', filter: es('class', 'grass', 'parterre', 'wetland'), paint: { 'fill-color': C.herba } }),
    vec('urba', 'landuse', { type: 'fill', filter: ['all', es('class', 'residential', 'urban_area', 'commercial', 'industrial'), ['==', ['geometry-type'], 'Polygon']] as Ex, paint: { 'fill-color': C.urba, 'fill-opacity': 0.7 } }),
    ...(capa === 'relleu' ? [{ id: 'ombres', type: 'hillshade', source: 'dem', minzoom: DETALL, paint: { 'hillshade-exaggeration': 0.62, 'hillshade-shadow-color': C.ombra, 'hillshade-highlight-color': C.llum, 'hillshade-accent-color': C.ombra, 'hillshade-illumination-direction': 320 } } as LayerSpecification] : []),
    ...(capa === 'relleu' ? [vec('corbes', 'contour', { type: 'line', minzoom: 11.5, filter: es('class', 'mes', 'sen'), paint: { 'line-color': C.corba, 'line-opacity': ['match', ['get', 'class'], 'mes', 0.75, 0.38], 'line-width': ['match', ['get', 'class'], 'mes', 1, 0.6] } })] : []),
    vec('aigua', 'water', { type: 'fill', paint: { 'fill-color': C.aigua } }), vec('rius', 'waterway', { type: 'line', minzoom: 9, paint: { 'line-color': C.aigua, 'line-width': zoom(9, 0.6, 14, 1.6, 18, 5) } }),
    vec('limits-m', 'boundary', { type: 'line', minzoom: 7, filter: es('class', 'comarca', 'country'), paint: { 'line-color': C.limit, 'line-width': 1, 'line-dasharray': [3, 2], 'line-opacity': 0.6 } }),
  ];
  return {
    version: 8, glyphs: `${G}/vector-tiles/simbologia/glyphs/{fontstack}/{range}.pbf`,
    sources: {
      general: { type: 'raster', tiles: [`${location.origin}${import.meta.env.BASE_URL}mapa/{z}/{x}/{y}.webp`], tileSize: 256, minzoom: 7, maxzoom: 12, bounds: [-0.05, 40.38, 3.5, 42.98], attribution: ATRIBUCIO },
      // Els voltants, amb poc detall: així el mapa no s'acaba mai de cop
      lluny: { type: 'raster', tiles: [`${location.origin}${import.meta.env.BASE_URL}mapa/{z}/{x}/{y}.webp`], tileSize: 256, minzoom: 7, maxzoom: 7, bounds: [-5.6, 37.1, 8.4, 45.9] },
      tapes: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      llocs: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      icgc: { type: 'vector', tiles: [`${G}/servei/catalunya/mapa-base2/vt/{z}/{x}/{y}.pbf`], minzoom: capa === 'relleu' ? 12 : CARRERS, maxzoom: 15, attribution: ATRIBUCIO },
      orto: { type: 'raster', tiles: [`${TESSELES}/orto/MON3857NW/{z}/{x}/{y}.png`], tileSize: 256, minzoom: 6, maxzoom: 20, attribution: ATRIBUCIO },
      dem: { type: 'raster-dem', tiles: [`${G}/servei/catalunya/contextmaps-terreny-5m-rgb/wmts/{z}/{x}/{y}.png`], tileSize: 512, bounds: [0, 40.5, 4.2, 42.86], minzoom: 7, maxzoom: 14 },
      camps: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, forats: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    sky: { 'sky-color': '#6aa5d8', 'horizon-color': '#dcebf3', 'fog-color': '#e6eef0', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 },
    layers: [
      { id: 'fons', type: 'background', paint: { 'background-color': sat ? '#4a5a48' : '#ecebe0' } }, ...base,
      ...(sat ? [] : [{ id: 'golf', type: 'fill', source: 'camps', paint: { 'fill-color': C.golf, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.95, 15, 0.62] } } as LayerSpecification,
        ...([['c', C.carrer], ['t', C.tee], ['a', C.aigua], ['b', C.sorra], ['g', C.green]] as const).map(([t, c]) => ({ id: `forat-${t}`, type: 'fill', source: 'forats', minzoom: 12.5, filter: ['==', ['get', 't'], t], paint: { 'fill-color': c, 'fill-outline-color': t === 'b' ? C.sorraV : c } }) as LayerSpecification)]),
      { id: 'golf-vora', type: 'line', source: 'camps', minzoom: 11, paint: { 'line-color': sat ? '#d7f56c' : C.golfV, 'line-width': zoom(11, 1, 16, 2.2), 'line-opacity': sat ? 0.85 : 0.6, ...(sat ? { 'line-dasharray': [2, 1.6] } : {}) } },
      ...(sat ? [{ id: 'forat-linia', type: 'line', source: 'forats', minzoom: 14, filter: ['==', ['get', 't'], 'g'], paint: { 'line-color': '#d7f56c', 'line-width': 1.6, 'line-opacity': 0.9 } } as LayerSpecification] : [...v,
        vec('edificis', 'building', { type: 'fill-extrusion', minzoom: 14, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-extrusion-color': C.edifici, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14.4, 0, 15.4, ['coalesce', ['get', 'render_height'], 4]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.88 } })]),
      vec('t-carrers', 'transportation_name', { type: 'symbol', minzoom: 13.5, filter: ['has', 'name'], layout: { 'symbol-placement': 'line', 'text-font': ['FiraSans-Regular'], 'text-field': NOM, 'text-size': 11.5, 'text-max-angle': 30, 'symbol-spacing': 380 }, paint: { 'text-color': C.text2, 'text-halo-color': C.halo, 'text-halo-width': 1.4 } }),
      vec('t-aigua', 'water_name', { type: 'symbol', minzoom: 12, filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-font': ['FiraSans-Italic'], 'text-field': NOM, 'text-size': 11, 'text-max-width': 7 }, paint: { 'text-color': sat ? '#cfeaf8' : C.aiguaT, 'text-halo-color': C.halo, 'text-halo-width': 1.2 } }),
      vec('t-llocs', 'place', { type: 'symbol', minzoom: 11, filter: es('class', 'village', 'hamlet', 'neighbourhood', 'suburb'), layout: { 'text-font': ['FiraSans-Regular'], 'text-field': NOM, 'text-size': zoom(11, 11, 16, 14), 'text-max-width': 8, 'text-padding': 8 }, paint: { 'text-color': C.text2, 'text-halo-color': C.halo, 'text-halo-width': 1.5 } }),
      vec('t-viles', 'place', { type: 'symbol', minzoom: DETALL, filter: es('class', 'town', 'municipality', 'city'), layout: { 'text-font': ['FiraSans-Bold'], 'text-field': NOM, 'text-size': zoom(11, 14, 15, 19), 'text-max-width': 8, 'text-padding': 10 }, paint: { 'text-color': C.text, 'text-halo-color': C.halo, 'text-halo-width': 1.7 } }),
      // Mapa general: noms propis, amb l'ordre d'importància que toca a cada zoom
      { id: 't-comarques', type: 'symbol', source: 'llocs', minzoom: 7.7, maxzoom: 10.2, filter: ['==', ['get', 'k'], 'c'], layout: { 'text-font': ['FiraSans-Regular'], 'text-field': ['upcase', ['get', 'n']], 'text-size': zoom(7.7, 9.5, 10, 14), 'text-letter-spacing': 0.18, 'text-max-width': 7, 'symbol-sort-key': 9 }, paint: { 'text-color': sat ? '#f3ead2' : '#7a6a57', 'text-opacity': 0.85, 'text-halo-color': C.halo, 'text-halo-width': 1.2 } },
      { id: 't-cims', type: 'symbol', source: 'llocs', minzoom: 8, maxzoom: CARRERS, filter: ['==', ['get', 'k'], 'm'], layout: { 'text-font': ['FiraSans-Italic'], 'text-field': ['concat', '▲ ', ['get', 'n'], '\n', ['to-string', ['get', 'r']], ' m'], 'text-size': 10.5, 'symbol-sort-key': 8 }, paint: { 'text-color': sat ? '#ffffff' : '#6b4b2e', 'text-halo-color': C.halo, 'text-halo-width': 1.3 } },
      ...([[0, 5, 'FiraSans-Bold', [6, 14.5, 10.8, 22]], [1, 6.9, 'FiraSans-Bold', [6.9, 11.5, 10.8, 17]], [2, 7.9, 'FiraSans-Regular', [7.9, 11, 10.8, 15.5]], [3, 9.3, 'FiraSans-Regular', [9.3, 10.5, 10.8, 13.5]]] as const).map(([k, min, font, mida]) => ({ id: `t-general-${k}`, type: 'symbol', source: 'llocs', minzoom: min, maxzoom: CARRERS, filter: ['all', ['==', ['get', 'k'], 'v'], ['==', ['get', 'r'], k]], layout: { 'text-font': [font], 'text-field': ['get', 'n'], 'text-size': zoom(...mida), 'text-max-width': 8, 'text-padding': 5, 'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'], 'text-radial-offset': k ? 0.9 : 1.5, 'text-justify': 'auto', 'symbol-sort-key': k }, paint: { 'text-color': C.text, 'text-halo-color': C.halo, 'text-halo-width': 1.7 } }) as LayerSpecification),
      { id: 't-golf', type: 'symbol', source: 'camps', minzoom: 10.4, filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-font': ['FiraSans-Bold'], 'text-field': ['get', 'nom'], 'text-size': 13, 'text-max-width': 9, 'text-offset': [0, 1.9], 'text-anchor': 'top' }, paint: { 'text-color': sat ? '#eaffb0' : '#23602f', 'text-halo-color': C.halo, 'text-halo-width': 1.8 } },
      // Les marques són botons HTML: aquí es reserva el seu espai perquè cap nom no hi quedi a sota
      { id: 'tapes', type: 'symbol', source: 'tapes', maxzoom: CARRERS, layout: { 'text-font': ['FiraSans-Bold'], 'text-field': 'OO', 'text-size': 26, 'text-allow-overlap': true, 'text-ignore-placement': false }, paint: { 'text-opacity': 0 } },
    ],
  };
}

export async function carregaGL() {
  const gl = await import('maplibre-gl');
  gl.setWorkerUrl(urlWorker);
  return gl;
}

type Lloc = [nom: string, lng: number, lat: number, tipus: string, rang: number];
let llocs: Promise<Lloc[]> | undefined;
const carregaLlocs = () => (llocs ??= fetch(`${import.meta.env.BASE_URL}mapa/llocs.json`).then((r): Promise<Lloc[]> | Lloc[] => (r.ok ? r.json() as Promise<Lloc[]> : [])).catch(() => { llocs = undefined; return []; }));
/** Noms del mapa general. Només cal on es pot allunyar fins a veure mig país. */
export async function posaLlocs(m: MapaGL) { const l = await carregaLlocs(); (m.getSource('llocs') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: l.map(([n, lng, lat, k, r]) => ({ type: 'Feature' as const, properties: { n, k, r }, geometry: { type: 'Point' as const, coordinates: [lng, lat] } })) }); }

/** Espai que ocupen les marques, perquè els noms del mapa se n'apartin */
export const posaTapes = (m: MapaGL, p: [number, number][]) => (m.getSource('tapes') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: p.map((coordinates) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates } })) });

type Limits = { camps: Record<string, number[][]> };
let limits: Promise<Limits | null> | undefined;
const carregaLimits = () => (limits ??= fetch(`${import.meta.env.BASE_URL}limits.json`).then((r) => (r.ok ? (r.json() as Promise<Limits>) : null)).catch(() => { limits = undefined; return null; }));
const poligon = (l: number[][], properties: object = {}) => ({ type: 'Feature' as const, properties, geometry: { type: 'Polygon' as const, coordinates: [l] } });
export const contornsGeo = (c: Contorn[]) => ({ type: 'FeatureCollection' as const, features: c.map((x) => poligon([...x.p, x.p[0]!].map((p) => [p.lng, p.lat]), { t: x.t })) });
/** Límits de tots els camps i, quan un s'acosta, els seus greens, carrers i búnquers. Es torna a cridar després de canviar d'estil. */
export async function posaGolf(m: MapaGL, camps: { id: string; nom: string; lat: number; lng: number }[]) {
  const l = await carregaLimits(), font = m.getSource('camps') as GeoJSONSource | undefined; if (!font) return;
  font.setData({ type: 'FeatureCollection', features: camps.flatMap((c) => [...(l?.camps[c.id] ?? []).map((a) => { const q: number[][] = []; for (let i = 0; i < a.length; i += 2) q.push([a[i + 1]!, a[i]!]); return poligon(q, { id: c.id }); }), { type: 'Feature' as const, properties: { id: c.id, nom: c.nom }, geometry: { type: 'Point' as const, coordinates: [c.lng, c.lat] } }]) });
}
export function vigilaForats(m: MapaGL, camps: { id: string; lat: number; lng: number }[]) {
  const fets = new Map<string, Contorn[]>();
  const f = async () => {
    if (m.getZoom() < 12.3) return; const b = m.getBounds(), nous = camps.filter((c) => !fets.has(c.id) && c.lng > b.getWest() - 0.02 && c.lng < b.getEast() + 0.02 && c.lat > b.getSouth() - 0.02 && c.lat < b.getNorth() + 0.02).slice(0, 6);
    if (nous.length) { await Promise.all(nous.map(async (c) => { fets.set(c.id, []); fets.set(c.id, await carregaContorns(c.id)); })); pinta(); }
  };
  const pinta = () => (m.getSource('forats') as GeoJSONSource | undefined)?.setData(contornsGeo([...fets.values()].flat()));
  m.on('moveend', f); void f(); return { pinta, atura: () => { m.off('moveend', f); } };
}
const IMATGES = imatges as unknown as Record<string, [number, number, number, number]>, urlFoto = (id: string) => `${location.origin}${import.meta.env.BASE_URL}mapa/camps/${id}.webp`;
/** La imatge del voltant d'un camp, un sol fitxer d'uns 50 kB, entre el mapa general i els carrers. */
function posaFoto(m: MapaGL, id: string) {
  const q = IMATGES[id], k = `foto-${id}`; if (!q || !m.getLayer('bosc') || m.getSource(k)) return; const [w, n, e, s] = q;
  m.addSource(k, { type: 'image', url: urlFoto(id), coordinates: [[w, n], [e, n], [e, s], [w, s]] }); m.addLayer({ id: k, type: 'raster', source: k, minzoom: 10.6, maxzoom: 17, paint: { 'raster-opacity': FOSA, 'raster-fade-duration': 150 } }, 'bosc');
}
/** Baixa les imatges dels camps que hi ha a la vista, els més propers al centre primer. */
export function vigilaFotos(m: MapaGL, camps: { id: string; lat: number; lng: number }[]) {
  let ultim = 0;
  const posa = () => { if (!m.isStyleLoaded() && !m.getLayer('bosc')) return; const z = m.getZoom(); if (z < 9.8) return; const c = m.getCenter(), b = m.getBounds(); camps.filter((x) => x.lng > b.getWest() - 0.03 && x.lng < b.getEast() + 0.03 && x.lat > b.getSouth() - 0.03 && x.lat < b.getNorth() + 0.03).sort((p, q) => Math.hypot(p.lng - c.lng, p.lat - c.lat) - Math.hypot(q.lng - c.lng, q.lat - c.lat)).slice(0, z < 11 ? 4 : 8).forEach((x) => posaFoto(m, x.id)); };
  const mou = () => { const t = performance.now(); if (t - ultim > 200) { ultim = t; posa(); } };
  m.on('move', mou); m.on('moveend', posa); m.on('style.load', posa); posa(); return () => { m.off('move', mou); m.off('moveend', posa); m.off('style.load', posa); };
}
/** Tot el que caldrà en arribar a un camp es demana en tocar-lo, no quan s'acaba el moviment. Retorna on enquadrar-lo. */
export function preparaMapaCamp(m: MapaGL, c: { id: string; lat: number; lng: number }): Promise<[[number, number], [number, number]] | null> {
  posaFoto(m, c.id); void carregaContorns(c.id);
  if (m.getLayer('bosc')) { const n = 2 ** CARRERS, x = Math.floor(((c.lng + 180) / 360) * n), y = Math.floor(((1 - Math.asinh(Math.tan((c.lat * Math.PI) / 180)) / Math.PI) / 2) * n); for (const i of [0, -1, 1]) for (const j of [0, -1, 1]) void fetch(`${G}/servei/catalunya/mapa-base2/vt/${CARRERS}/${x + i}/${y + j}.pbf`).catch(() => {}); }
  return carregaLimits().then((l) => { const q = (l?.camps[c.id] ?? []).flat(); if (q.length < 6) return null; const la = q.filter((_, i) => !(i % 2)), ln = q.filter((_, i) => i % 2); return [[Math.min(...ln), Math.min(...la)], [Math.max(...ln), Math.max(...la)]]; });
}
/** El tacte de tots els mapes: un dit arrossega i llisca, dos dits apropen, giren i inclinen, dos tocs apropen on s'ha tocat. El nord s'enganxa quan hi ets a prop */
export const TACTE = { clickTolerance: 8, bearingSnap: 9, maxPitch: 72, touchPitch: true, touchZoomRotate: true, dragRotate: true, doubleClickZoom: true, fadeDuration: 120 } as const;
export function afinaTacte(m: MapaGL) { m.dragPan.enable({ linearity: 0.28, maxSpeed: 2600, deceleration: 1900, easing: (t: number) => 1 - (1 - t) ** 3 }); m.scrollZoom.setWheelZoomRate(1 / 380); }
/** Terreny en 3D: s'aixeca amb una inclinació suau, i es torna a aplanar */
export function posa3D(m: MapaGL, si: boolean, tacte = false) {
  m.setTerrain(si ? { source: 'dem', exaggeration: 1.25 } : null); if (tacte) return; // Si s'ha inclinat amb els dits, la càmera ja és on la persona vol
  const o = { pitch: si ? 62 : 0, ...(si ? {} : { bearing: 0 }), duration: !matchMedia('(prefers-reduced-motion: reduce)').matches ? 900 : 0 }; m.easeTo(o);
}
export const localMapa = () => ({
  'AttributionControl.ToggleAttribution': tr`Mostra o amaga l'atribució`,
  'Map.Title': tr`Mapa`,
  'Marker.Title': tr`Marcador`,
  'NavigationControl.ResetBearing': tr`Orienta al nord`,
  'NavigationControl.ZoomIn': tr`Amplia`,
  'NavigationControl.ZoomOut': tr`Redueix`,
});
/** Canvia de capa conservant les fonts i les capes que hi ha posat cada pantalla, el terreny i les dades de golf */
export function canviaCapa(m: MapaGL, capa: Capa) {
  const t = m.getTerrain();
  m.setStyle(estil(capa), { diff: false, transformStyle: (abans, nou) => {
    if (!abans) return nou; const propies = Object.fromEntries(Object.entries(abans.sources).filter(([k]) => !(k in nou.sources) && !k.startsWith('foto-'))), dades = Object.fromEntries((['camps', 'forats', 'llocs', 'tapes'] as const).map((k) => [k, abans.sources[k] ?? nou.sources[k]!]));
    return { ...nou, sources: { ...nou.sources, ...dades, ...propies }, layers: [...nou.layers, ...abans.layers.filter((l) => 'source' in l && typeof l.source === 'string' && l.source in propies)], ...(t ? { terrain: t } : {}) };
  } });
}
