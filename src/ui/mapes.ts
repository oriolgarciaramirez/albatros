import type { ExpressionSpecification as Ex, GeoJSONSource, LayerSpecification, Map as MapaGL, StyleSpecification } from 'maplibre-gl';
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { tr } from '../lib/i18n';
import { carregaContorns, type Contorn } from '../lib/relleu';
import { TESSELES } from './mapes-url';

/**
 * Cartografia pròpia sobre les tessel·les vectorials, l'ortofoto i el model d'elevacions de l'ICGC (CC BY 4.0), comprovats el 22/12/2026.
 * El límit de cada camp i els contorns de greens, carrers, búnquers i aigua són d'OpenStreetMap (ODbL 1.0).
 */
export type Capa = 'mapa' | 'satellit' | 'relleu';
const G = 'https://geoserveis.icgc.cat', ANTIC: Record<string, string> = { topografic: 'mapa', orto: 'satellit' };
export const normalitzaCapa = (c: string): Capa => (ANTIC[c] ?? c) as Capa;
export const ATRIBUCIO = '© <a href="https://www.icgc.cat" target="_blank" rel="noreferrer">ICGC</a>, CC BY 4.0 · © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

const CLAR = { terra: '#f3f1ea', bosc: '#d5e5c5', herba: '#e3edd3', urba: '#e9e6df', aigua: '#a4d3ec', aiguaT: '#3f7fa3', edifici: '#e0dbd0', edificiV: '#d0c9bb', cami: '#ffffff', camiV: '#ddd6c8', via: '#ffffff', viaV: '#cfc7b6', gran: '#ffe3a1', granV: '#e6bd62', auto: '#ffcb77', autoV: '#dd9a3c', limit: '#b6ab98', text: '#303a33', text2: '#6d766f', halo: '#ffffffe0', corba: '#b89f74', ombra: '#5d5a48', llum: '#ffffff', golf: '#b9dc9a', golfV: '#4c8f4a', carrer: '#9fd07c', green: '#6fbf62', tee: '#8ccb74', sorra: '#f3e2b2', sorraV: '#d8c083' };
const FOSC: typeof CLAR = { terra: '#1c211e', bosc: '#22332a', herba: '#25362b', urba: '#262a28', aigua: '#17384a', aiguaT: '#7fb7d6', edifici: '#303633', edificiV: '#3c4440', cami: '#39403c', camiV: '#262b28', via: '#48504b', viaV: '#232826', gran: '#6d5c33', granV: '#2a2619', auto: '#8a6a2c', autoV: '#2f2715', limit: '#5b645e', text: '#e6ece7', text2: '#a3aea6', halo: '#141816e6', corba: '#6d6350', ombra: '#000000', llum: '#8c9a90', golf: '#2c5a37', golfV: '#7cc47e', carrer: '#3b7a43', green: '#58a95b', tee: '#4a8f4f', sorra: '#c9b27c', sorraV: '#8f7d52' };
const zoom = (...p: number[]): Ex => ['interpolate', ['exponential', 1.5], ['zoom'], ...p] as Ex, es = (camp: string, ...v: string[]): Ex => ['match', ['get', camp], v, true, false] as Ex;
const NOM: Ex = ['coalesce', ['get', 'name:latin'], ['get', 'name']];

export const mapaFosc = () => document.documentElement.dataset.tema === 'fosc';
export function estil(capa: Capa, fosc = mapaFosc()): StyleSpecification {
  const sat = capa === 'satellit', C = sat ? { ...FOSC, text: '#ffffff', halo: '#0b140fcc', text2: '#e2ece4', limit: '#ffffff' } : fosc ? FOSC : CLAR, vec = (id: string, l: string, x: object): LayerSpecification => ({ id, source: 'icgc', 'source-layer': l, ...x }) as LayerSpecification;
  // Vies de menys a més importants: primer la vora i després l'interior, perquè les cruïlles quedin netes
  const vies: [string, string[], string, string, number[], number][] = [['cami', ['path', 'track', 'pedestrian'], C.cami, C.camiV, [13, 0.4, 16, 2, 19, 7], 13], ['minor', ['minor', 'service'], C.via, C.viaV, [12, 0.3, 14, 1.6, 17, 9, 19, 20], 12.5], ['terc', ['tertiary'], C.via, C.viaV, [10, 0.5, 13, 2.2, 17, 12, 19, 26], 10], ['secu', ['secondary'], C.gran, C.granV, [9, 0.6, 13, 3, 17, 14, 19, 30], 9], ['prim', ['primary', 'trunk'], C.gran, C.granV, [7, 0.6, 12, 3, 17, 17, 19, 36], 7], ['auto', ['motorway'], C.auto, C.autoV, [6, 0.8, 11, 3.2, 17, 20, 19, 42], 6]];
  const v = vies.flatMap(([id, cl, , vora, w, z]) => [vec(`${id}-vora`, 'transportation', { type: 'line', minzoom: z, filter: ['all', es('class', ...cl), ['==', ['geometry-type'], 'LineString']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': vora, 'line-width': zoom(...w.map((n, i) => (i % 2 ? n + Math.min(2, 0.6 + n * 0.14) : n))) } })]).concat(vies.map(([id, cl, col, , w, z]) => vec(id, 'transportation', { type: 'line', minzoom: z, filter: ['all', es('class', ...cl), ['==', ['geometry-type'], 'LineString']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': col, 'line-width': zoom(...w) } })));
  const base: LayerSpecification[] = sat ? [{ id: 'orto', type: 'raster', source: 'orto', paint: { 'raster-saturation': 0.12, 'raster-contrast': 0.06, 'raster-fade-duration': 250 } }] : [
    vec('bosc', 'landcover', { type: 'fill', filter: es('class', 'wood'), paint: { 'fill-color': C.bosc } }), vec('herba', 'landcover', { type: 'fill', filter: es('class', 'grass', 'parterre', 'wetland'), paint: { 'fill-color': C.herba } }),
    vec('urba', 'landuse', { type: 'fill', filter: ['all', es('class', 'residential', 'urban_area', 'commercial', 'industrial'), ['==', ['geometry-type'], 'Polygon']] as Ex, paint: { 'fill-color': C.urba, 'fill-opacity': 0.7 } }),
    { id: 'ombres', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': capa === 'relleu' ? 0.62 : 0.26, 'hillshade-shadow-color': C.ombra, 'hillshade-highlight-color': C.llum, 'hillshade-accent-color': C.ombra, 'hillshade-illumination-direction': 320 } },
    ...(capa === 'relleu' ? [vec('corbes', 'contour', { type: 'line', minzoom: 11.5, filter: es('class', 'mes', 'sen'), paint: { 'line-color': C.corba, 'line-opacity': ['match', ['get', 'class'], 'mes', 0.75, 0.38], 'line-width': ['match', ['get', 'class'], 'mes', 1, 0.6] } })] : []),
    vec('aigua', 'water', { type: 'fill', paint: { 'fill-color': C.aigua } }), vec('rius', 'waterway', { type: 'line', minzoom: 9, paint: { 'line-color': C.aigua, 'line-width': zoom(9, 0.6, 14, 1.6, 18, 5) } }),
    vec('limits-m', 'boundary', { type: 'line', minzoom: 7, filter: es('class', 'comarca', 'country'), paint: { 'line-color': C.limit, 'line-width': 1, 'line-dasharray': [3, 2], 'line-opacity': 0.6 } }),
  ];
  return {
    version: 8, glyphs: `${G}/vector-tiles/simbologia/glyphs/{fontstack}/{range}.pbf`,
    sources: {
      icgc: { type: 'vector', tiles: [`${G}/servei/catalunya/mapa-base2/vt/{z}/{x}/{y}.pbf`], maxzoom: 15, attribution: ATRIBUCIO },
      orto: { type: 'raster', tiles: [`${TESSELES}/orto/MON3857NW/{z}/{x}/{y}.png`], tileSize: 256, minzoom: 6, maxzoom: 20, attribution: ATRIBUCIO },
      dem: { type: 'raster-dem', tiles: [`${G}/servei/catalunya/contextmaps-terreny-5m-rgb/wmts/{z}/{x}/{y}.png`], tileSize: 512, bounds: [0, 40.5, 4.2, 42.86], minzoom: 7, maxzoom: 14 },
      camps: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, forats: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    sky: { 'sky-color': fosc && !sat ? '#0f1a22' : '#6aa5d8', 'horizon-color': fosc && !sat ? '#26323a' : '#dcebf3', 'fog-color': fosc && !sat ? '#1c2420' : '#e6eef0', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 },
    layers: [
      { id: 'fons', type: 'background', paint: { 'background-color': sat ? '#2c3a2c' : C.terra } }, ...base,
      ...(sat ? [] : [{ id: 'golf', type: 'fill', source: 'camps', paint: { 'fill-color': C.golf, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.95, 15, 0.62] } } as LayerSpecification,
        ...([['c', C.carrer], ['t', C.tee], ['a', C.aigua], ['b', C.sorra], ['g', C.green]] as const).map(([t, c]) => ({ id: `forat-${t}`, type: 'fill', source: 'forats', minzoom: 12.5, filter: ['==', ['get', 't'], t], paint: { 'fill-color': c, 'fill-outline-color': t === 'b' ? C.sorraV : c } }) as LayerSpecification)]),
      { id: 'golf-vora', type: 'line', source: 'camps', minzoom: 11, paint: { 'line-color': sat ? '#d7f56c' : C.golfV, 'line-width': zoom(11, 1, 16, 2.2), 'line-opacity': sat ? 0.85 : 0.6, ...(sat ? { 'line-dasharray': [2, 1.6] } : {}) } },
      ...(sat ? [{ id: 'forat-linia', type: 'line', source: 'forats', minzoom: 14, filter: ['==', ['get', 't'], 'g'], paint: { 'line-color': '#d7f56c', 'line-width': 1.6, 'line-opacity': 0.9 } } as LayerSpecification] : [...v,
        vec('edificis', 'building', { type: 'fill-extrusion', minzoom: 14, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-extrusion-color': C.edifici, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14.4, 0, 15.4, ['coalesce', ['get', 'render_height'], 4]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.88 } })]),
      vec('t-carrers', 'transportation_name', { type: 'symbol', minzoom: 13.5, filter: ['has', 'name'], layout: { 'symbol-placement': 'line', 'text-font': ['FiraSans-Regular'], 'text-field': NOM, 'text-size': 11.5, 'text-max-angle': 30, 'symbol-spacing': 380 }, paint: { 'text-color': C.text2, 'text-halo-color': C.halo, 'text-halo-width': 1.4 } }),
      vec('t-aigua', 'water_name', { type: 'symbol', minzoom: 12, filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-font': ['FiraSans-Italic'], 'text-field': NOM, 'text-size': 11, 'text-max-width': 7 }, paint: { 'text-color': sat ? '#cfeaf8' : C.aiguaT, 'text-halo-color': C.halo, 'text-halo-width': 1.2 } }),
      vec('t-llocs', 'place', { type: 'symbol', minzoom: 11, filter: es('class', 'village', 'hamlet', 'neighbourhood', 'suburb'), layout: { 'text-font': ['FiraSans-Regular'], 'text-field': NOM, 'text-size': zoom(11, 11, 16, 14), 'text-max-width': 8, 'text-padding': 8 }, paint: { 'text-color': C.text2, 'text-halo-color': C.halo, 'text-halo-width': 1.5 } }),
      vec('t-viles', 'place', { type: 'symbol', minzoom: 8.6, filter: es('class', 'town', 'municipality'), layout: { 'text-font': ['FiraSans-Regular'], 'text-field': NOM, 'text-size': zoom(8, 11, 13, 16), 'text-max-width': 8, 'text-padding': 10 }, paint: { 'text-color': C.text, 'text-halo-color': C.halo, 'text-halo-width': 1.6 } }),
      vec('t-ciutats', 'place', { type: 'symbol', minzoom: 5.5, filter: es('class', 'city'), layout: { 'text-font': ['FiraSans-Bold'], 'text-field': NOM, 'text-size': zoom(6, 11.5, 11, 20), 'text-max-width': 8, 'text-padding': 12 }, paint: { 'text-color': C.text, 'text-halo-color': C.halo, 'text-halo-width': 1.8 } }),
      { id: 't-golf', type: 'symbol', source: 'camps', minzoom: 12.2, filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-font': ['FiraSans-Bold'], 'text-field': ['get', 'nom'], 'text-size': 13, 'text-max-width': 9, 'text-offset': [0, 1.9], 'text-anchor': 'top' }, paint: { 'text-color': sat ? '#eaffb0' : fosc ? '#a9e6a5' : '#23602f', 'text-halo-color': C.halo, 'text-halo-width': 1.8 } },
    ],
  };
}

export async function carregaGL() {
  const gl = await import('maplibre-gl');
  gl.setWorkerUrl(urlWorker);
  return gl;
}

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
/** Terreny en 3D: s'aixeca amb una inclinació suau, i es torna a aplanar */
export function posa3D(m: MapaGL, si: boolean, anima = true) {
  m.setTerrain(si ? { source: 'dem', exaggeration: 1.25 } : null);
  const o = { pitch: si ? 62 : 0, ...(si ? {} : { bearing: 0 }), duration: anima && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 900 : 0 }; m.easeTo(o);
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
    if (!abans) return nou; const propies = Object.fromEntries(Object.entries(abans.sources).filter(([k]) => !(k in nou.sources))), dades = Object.fromEntries((['camps', 'forats'] as const).map((k) => [k, abans.sources[k] ?? nou.sources[k]!]));
    return { ...nou, sources: { ...nou.sources, ...dades, ...propies }, layers: [...nou.layers, ...abans.layers.filter((l) => 'source' in l && typeof l.source === 'string' && l.source in propies)], ...(t ? { terrain: t } : {}) };
  } });
}
