import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapaGL } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { Punt } from '../tipus';
import type { CopMapa } from '../lib/progres';
import { tr } from '../lib/i18n';
import { Carregant, Estat } from './components';
import { ControlsMapa } from './ControlsMapa';
import { afinaTacte, TACTE, canviaCapa, carregaGL, estil, localMapa, posa3D, posaGolf, vigilaForats, type Capa } from './mapes';

export const MIN_CALOR = 12;
/** Densitat d'on acaben els cops. Amb pocs cops surten només els punts: una taca feta amb quatre dades enganyaria. */
export default function MapaCalor({ camp, cops, forat }: { camp: { id: string; nom: string; lat: number; lng: number }; cops: CopMapa[]; forat: { tee: Punt | null; centre: Punt | null } | null }) {
  const caixa = useRef<HTMLDivElement>(null), mapa = useRef<MapaGL | null>(null), [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant'), [capa, setCapa] = useState<Capa>('satellit'), [tresD, set3D] = useState(false);
  useEffect(() => {
    let mort = false, m: MapaGL | undefined, v: { atura: () => void } | undefined;
    carregaGL().then((gl) => {
      if (mort || !caixa.current) return; m = new gl.Map({ container: caixa.current, style: estil('satellit'), center: [camp.lng, camp.lat], zoom: 14.5, minZoom: 11, maxZoom: 19, ...TACTE, locale: localMapa(), attributionControl: { compact: true } });
      afinaTacte(m); m.on('load', () => {
        if (mort) return; m!.addSource('calor', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        // Una sola tonalitat, de fosca a clara: sobre l'ortofoto, com més clar, més cops
        m!.addLayer({ id: 'calor', type: 'heatmap', source: 'calor', paint: { 'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 13, 6, 16, 26, 19, 130], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 13, 0.7, 18, 1.3], 'heatmap-opacity': 0.82, 'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(120,40,0,0)', 0.15, 'rgba(150,52,0,0.55)', 0.4, 'rgba(214,96,8,0.8)', 0.7, 'rgba(255,168,56,0.9)', 1, 'rgba(255,240,196,1)'] } });
        m!.addLayer({ id: 'punts', type: 'circle', source: 'calor', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 2.5, 18, 6], 'circle-color': '#fff', 'circle-stroke-color': '#5a2300', 'circle-stroke-width': 1.5 } });
        void posaGolf(m!, [camp]); v = vigilaForats(m!, [camp]); mapa.current = m!; setEstat('llest');
      });
    }).catch(() => !mort && setEstat('error'));
    return () => { mort = true; v?.atura(); mapa.current = null; m?.remove(); };
  }, []);
  useEffect(() => {
    const m = mapa.current; if (estat !== 'llest' || !m) return;
    (m.getSource('calor') as GeoJSONSource).setData({ type: 'FeatureCollection', features: cops.map((c) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: [c.lng, c.lat] } })) }); m.setLayoutProperty('calor', 'visibility', cops.length >= MIN_CALOR ? 'visible' : 'none');
    const l = [...cops, forat?.tee, forat?.centre].filter((x) => !!x); if (!l.length) return; const la = l.map((x) => x.lat), ln = l.map((x) => x.lng);
    m.fitBounds([[Math.min(...ln), Math.min(...la)], [Math.max(...ln), Math.max(...la)]], { padding: { top: 44, bottom: 44, left: 40, right: 74 }, maxZoom: 17.6, duration: 0 });
  }, [cops, estat]);
  return (
    <div className="mapa-caixa" style={{ height: 'min(56dvh, 470px)' }} data-cops={cops.length}><div ref={caixa} className="mapa" />
      {estat === 'carregant' && <Carregant />}{estat === 'error' && <Estat icona="mapa" titol={tr`Sense mapa`} />}
      {estat === 'llest' && <ControlsMapa m={mapa.current!} capa={capa} onCapa={(c) => { setCapa(c); canviaCapa(mapa.current!, c); }} tresD={tresD} on3D={(v, tacte) => { set3D(v); posa3D(mapa.current!, v, tacte); }} />}
    </div>
  );
}
