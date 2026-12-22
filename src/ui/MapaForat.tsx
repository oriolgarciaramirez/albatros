import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapaGL, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { Posicions, Punt } from '../tipus';
import { rumb } from '../lib/geo';
import { Carregant, Estat } from './components';
import { carregaGL, estil, localMapa } from './mapes';
import { tr } from '../lib/i18n';

type Props = { posicions: Posicions; centreCamp: Punt; jo: Punt | null; editable: boolean; onCentre: (p: Punt) => void; toc: Punt | null; onToc: (p: Punt) => void };
/** Forat sobre l'ortofoto, amb el tee a baix. En mode edició, la creu del centre marca la posició. */
export default function MapaForat({ posicions: p, centreCamp, jo, editable, onCentre, toc, onToc }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<{ m: MapaGL; gl: Awaited<ReturnType<typeof carregaGL>> } | null>(null);
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant');
  const cb = useRef(onCentre);
  cb.current = onCentre;
  const cbToc = useRef<((p: Punt) => void) | null>(null);
  cbToc.current = editable ? null : onToc;

  useEffect(() => {
    let mort = false, m: MapaGL | undefined;
    carregaGL().then((gl) => {
      if (mort || !caixa.current) return;
      const c = p.centre ?? jo ?? centreCamp;
      m = new gl.Map({ container: caixa.current, style: estil('orto'), center: [c.lng, c.lat], zoom: p.centre ? 17 : 16, minZoom: 12, maxZoom: 20, bearing: p.tee && p.centre ? rumb(p.tee, p.centre) : 0, pitchWithRotate: false, touchPitch: false, locale: localMapa(), attributionControl: { compact: true } });
      if (p.tee && p.centre) m.fitBounds([[Math.min(p.tee.lng, p.centre.lng), Math.min(p.tee.lat, p.centre.lat)], [Math.max(p.tee.lng, p.centre.lng), Math.max(p.tee.lat, p.centre.lat)]], { padding: 50, bearing: rumb(p.tee, p.centre), animate: false });
      m.on('load', () => {
        if (mort) return;
        m!.addSource('linia', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m!.addLayer({ id: 'linia', type: 'line', source: 'linia', paint: { 'line-color': '#fff', 'line-width': 2.5, 'line-dasharray': [2, 1.6] } });
        mapa.current = { m: m!, gl };
        setEstat('llest');
      });
      const avisa = () => { const q = m!.getCenter(); cb.current({ lat: q.lat, lng: q.lng }); };
      m.on('moveend', avisa);
      m.on('click', (e) => cbToc.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
      avisa();
    }).catch(() => !mort && setEstat('error'));
    return () => { mort = true; mapa.current = null; m?.remove(); };
    // El mapa es crea un sol cop per forat; les posicions s'actualitzen a sota
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    if (estat !== 'llest' || !mapa.current) return;
    const { m, gl } = mapa.current;
    const ks: Marker[] = [];
    const posa = (q: Punt | null | undefined, fons: string, mida: number, nom: string, vora = '#fff') => {
      if (!q) return;
      const el = document.createElement('div');
      el.style.cssText = `width:${mida}px;height:${mida}px;border-radius:50%;background:${fons};border:2px solid ${vora};box-shadow:0 1px 4px #0008`;
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', nom);
      ks.push(new gl.Marker({ element: el }).setLngLat([q.lng, q.lat]).addTo(m));
    };
    p.obstacles.forEach((o) => posa(o, o.tipus === 'aigua' ? '#2a7fff' : '#f0dba0', 10, o.tipus === 'aigua' ? tr`Aigua` : tr`Búnquer`, '#10281a'));
    posa(p.tee, '#111', 14, tr`Tee`);
    posa(p.entrada, '#d7f56c', 12, tr`Entrada del green`, '#10281a');
    posa(p.fons, '#d7f56c', 12, tr`Fons del green`, '#10281a');
    posa(p.centre, '#d92d20', 16, tr`Centre del green`);
    if (jo) { const el = document.createElement('div'); el.className = 'jo'; ks.push(new gl.Marker({ element: el }).setLngLat([jo.lng, jo.lat]).addTo(m)); }
    posa(toc, '#fff', 18, tr`Punt mesurat`, '#111');
    const des = jo ?? p.tee;
    const linia = [des, toc, p.centre].filter((q): q is Punt => !!q).map((q) => [q.lng, q.lat]);
    (m.getSource('linia') as GeoJSONSource).setData({ type: 'FeatureCollection', features: linia.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: linia } }] : [] });
    return () => ks.forEach((k) => k.remove());
  }, [p, jo, estat, toc]);

  return (
    <div className="mapa-caixa" style={{ height: 'min(52dvh, 440px)' }}>
      <div ref={caixa} className="mapa" />
      {estat === 'carregant' && <Carregant text={tr`Carregant l'ortofoto…`} />}
      {estat === 'error' && <Estat icona="mapa" titol={tr`Sense mapa`} text={tr`La targeta i les distàncies continuen funcionant.`} />}
      {estat === 'llest' && editable && (
        <svg width="54" height="54" viewBox="0 0 54 54" style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', pointerEvents: 'none', zIndex: 2 }} aria-hidden="true">
          <path d="M27 2v18M27 34v18M2 27h18M34 27h18" stroke="#000" strokeWidth="5" opacity=".5" /><path d="M27 2v18M27 34v18M2 27h18M34 27h18" stroke="#fff" strokeWidth="2.5" />
        </svg>
      )}
    </div>
  );
}
