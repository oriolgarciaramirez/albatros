import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapaGL, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { Punt, Ronda } from '../tipus';
import { presencia, type CopDirecte, type Posicio } from '../lib/directe';
import { inicials } from '../lib/format';
import { tr } from '../lib/i18n';
import { textPresencia } from '../lib/viu';
import { Carregant, Estat } from './components';
import { ControlsMapa } from './ControlsMapa';
import { afinaTacte, TACTE, canviaCapa, carregaGL, estil, localMapa, posa3D, posaGolf, vigilaForats, type Capa } from './mapes';

export const COLORS_GRUP = ['#1f6feb', '#d9480f', '#8a3ffc', '#0b7285'];
export type EnMapa = { id: string; nom: string; jo: boolean; color: string; pos: Posicio | null; cops: CopDirecte[] };
const linia = (l: [number, number][], properties: object) => ({ type: 'Feature' as const, properties, geometry: { type: 'LineString' as const, coordinates: l.map(([a, b]) => [b, a]) } });
/** On és cadascú i els cops que ha mesurat. El recorregut caminat només surt a qui el porta al telèfon. */
export default function MapaGrup({ r, gent, camina, forat, ara }: { r: Ronda; gent: EnMapa[]; camina: number[]; forat: number | null; ara: number }) {
  const caixa = useRef<HTMLDivElement>(null), mapa = useRef<{ m: MapaGL; gl: Awaited<ReturnType<typeof carregaGL>> } | null>(null), enquadrat = useRef('');
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant'), [capa, setCapa] = useState<Capa>('satellit'), [tresD, set3D] = useState(false);
  useEffect(() => {
    let mort = false, m: MapaGL | undefined, v: { atura: () => void } | undefined;
    carregaGL().then((gl) => {
      if (mort || !caixa.current) return;
      m = new gl.Map({ container: caixa.current, style: estil('satellit'), center: [r.copia.lng, r.copia.lat], zoom: 15, minZoom: 11, maxZoom: 19, ...TACTE, locale: localMapa(), attributionControl: { compact: true } });
      afinaTacte(m); m.on('load', () => {
        if (mort) return; for (const s of ['camina', 'cops-grup']) m!.addSource(s, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m!.addLayer({ id: 'camina', type: 'line', source: 'camina', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 3, 'line-opacity': 0.75, 'line-dasharray': [0.4, 1.8] } });
        m!.addLayer({ id: 'cops-grup', type: 'line', source: 'cops-grup', layout: { 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 3.5 } });
        const c = [{ id: r.campId, nom: r.copia.campNom, lat: r.copia.lat, lng: r.copia.lng }]; void posaGolf(m!, c); v = vigilaForats(m!, c); mapa.current = { m: m!, gl }; setEstat('llest');
      });
    }).catch(() => !mort && setEstat('error'));
    return () => { mort = true; v?.atura(); mapa.current = null; m?.remove(); };
  }, []);
  const clau = JSON.stringify([gent.map((g) => [g.id, g.pos?.lat, g.pos?.lng, g.cops.length, presencia(g.pos ?? undefined, ara)]), forat, camina.length]);
  useEffect(() => {
    if (estat !== 'llest' || !mapa.current) return; const { m, gl } = mapa.current, ks: Marker[] = [], tots: Punt[] = [];
    for (const g of gent) {
      if (!g.pos || g.pos.lat === null || g.pos.lng === null) continue; const el = document.createElement('div'), viu = presencia(g.pos, ara);
      el.className = `jugador-mapa ${viu}`; el.style.setProperty('--c', g.color); el.textContent = inicials(g.nom); el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${g.nom}. ${textPresencia(viu, g.pos, ara)}`);
      ks.push(new gl.Marker({ element: el }).setLngLat([g.pos.lng, g.pos.lat]).addTo(m)); tots.push({ lat: g.pos.lat, lng: g.pos.lng });
    }
    const cops = gent.flatMap((g) => g.cops.filter((c) => forat === null || c.f === forat).map((c) => ({ g, c }))); for (const { c } of cops) tots.push({ lat: c.i[0], lng: c.i[1] }, { lat: c.e[0], lng: c.e[1] });
    (m.getSource('cops-grup') as GeoJSONSource).setData({ type: 'FeatureCollection', features: cops.map(({ g, c }) => linia([c.i, c.e], { c: g.color })) });
    const l: [number, number][] = []; for (let i = 0; i < camina.length; i += 3) l.push([camina[i]!, camina[i + 1]!]);
    (m.getSource('camina') as GeoJSONSource).setData({ type: 'FeatureCollection', features: l.length > 1 ? [linia(l, {})] : [] }); if (!tots.length) for (const [lat, lng] of l) tots.push({ lat, lng });
    const f = r.copia.recorregut.forats.find((x) => x.numero === forat)?.posicions; for (const p of [f?.tee, f?.centre]) if (p) tots.push(p);
    // S'enquadra un cop per forat: després mana el dit de l'usuari
    const e = `${forat}:${tots.length > 0}`; if (tots.length && enquadrat.current !== e) { enquadrat.current = e; const b = new gl.LngLatBounds(); tots.forEach((p) => b.extend([p.lng, p.lat])); m.fitBounds(b, { padding: { top: 50, bottom: 40, left: 40, right: 74 }, maxZoom: 17.5, duration: 0 }); }
    return () => ks.forEach((k) => k.remove());
  }, [clau, estat]);
  return (
    <div className="mapa-caixa" style={{ height: 'min(46dvh, 380px)' }}><div ref={caixa} className="mapa" />
      {estat === 'carregant' && <Carregant />}{estat === 'error' && <Estat icona="mapa" titol={tr`Sense mapa`} text={tr`La targeta i les distàncies continuen funcionant.`} />}
      {estat === 'llest' && <ControlsMapa m={mapa.current!.m} capa={capa} onCapa={(c) => { setCapa(c); canviaCapa(mapa.current!.m, c); }} tresD={tresD} on3D={(v, tacte) => { set3D(v); posa3D(mapa.current!.m, v, tacte); }} />}
    </div>
  );
}
