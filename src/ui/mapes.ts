import { tr } from '../lib/i18n';
import type { Map as MapaGL, StyleSpecification } from 'maplibre-gl';
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

/** Capes comprovades a les capabilities WMTS del servei Mapa Base de l'ICGC el 22/12/2026. Llicència CC BY 4.0. */
import { TESSELES, type Capa } from './mapes-url';
export type { Capa };
export const ATRIBUCIO = '<a href="https://www.icgc.cat" target="_blank" rel="noreferrer">ICGC</a>, CC BY 4.0 · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

export const estil = (capa: Capa): StyleSpecification => ({
  version: 8,
  sources: {
    topografic: { type: 'raster', tiles: [`${TESSELES}/topografic/MON3857NW/{z}/{x}/{y}.png`], tileSize: 256, minzoom: 6, maxzoom: 20, attribution: ATRIBUCIO },
    orto: { type: 'raster', tiles: [`${TESSELES}/orto/MON3857NW/{z}/{x}/{y}.png`], tileSize: 256, minzoom: 6, maxzoom: 20, attribution: ATRIBUCIO },
  },
  layers: [
    { id: 'fons', type: 'background', paint: { 'background-color': '#dfe6da' } },
    { id: 'topografic', type: 'raster', source: 'topografic', layout: { visibility: capa === 'topografic' ? 'visible' : 'none' } },
    { id: 'orto', type: 'raster', source: 'orto', layout: { visibility: capa === 'orto' ? 'visible' : 'none' } },
  ],
});
export const mostraCapa = (m: MapaGL, capa: Capa) => (['topografic', 'orto'] as const).forEach((c) => m.setLayoutProperty(c, 'visibility', c === capa ? 'visible' : 'none'));

export async function carregaGL() {
  const gl = await import('maplibre-gl');
  gl.setWorkerUrl(urlWorker);
  return gl;
}
export const localMapa = () => ({
  'AttributionControl.ToggleAttribution': tr`Mostra o amaga l'atribució`,
  'Map.Title': tr`Mapa`,
  'Marker.Title': tr`Marcador`,
  'NavigationControl.ResetBearing': tr`Orienta al nord`,
  'NavigationControl.ZoomIn': tr`Amplia`,
  'NavigationControl.ZoomOut': tr`Redueix`,
});
