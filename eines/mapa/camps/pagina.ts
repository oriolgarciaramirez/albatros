import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';
import { carregaGL, estil } from '../../../src/ui/mapes';

/** El mateix estil de l'app, sense noms ni camps de golf: aquests es dibuixen sempre en viu, a sobre */
const { Map } = await carregaGL(), s = estil('mapa') as StyleSpecification, fora = new Set(['general', 'lluny', 'camps', 'forats', 'llocs', 'tapes']); (s.sources.icgc as { minzoom?: number }).minzoom = 11;
s.layers = [...s.layers.filter((l) => l.type !== 'symbol' && l.type !== 'fill-extrusion' && !('source' in l && fora.has(l.source as string)))];
if (!s.layers.some((l) => l.id === 'ombres')) s.layers.splice(4, 0, { id: 'ombres', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': 0.3, 'hillshade-shadow-color': '#5d5a48', 'hillshade-highlight-color': '#ffffff', 'hillshade-illumination-direction': 320 } } as LayerSpecification);
const m = new Map({ container: 'm', style: s, center: [1.7, 41.7], zoom: 13.2, attributionControl: false, fadeDuration: 0, interactive: false, canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true } });
/** Retorna les quatre cantonades, en l'ordre que vol MapLibre */
(window as unknown as { vista: unknown }).vista = (lng: number, lat: number) => new Promise((ok) => { m.jumpTo({ center: [lng, lat], zoom: 13.2 }); m.once('idle', () => { const b = m.getBounds(); ok([b.getWest(), b.getNorth(), b.getEast(), b.getSouth()]); }); m.triggerRepaint(); });
m.once('load', () => { (window as unknown as { llest: number }).llest = 1; });
