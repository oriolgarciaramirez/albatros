import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MapaGL, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { Fila as FilaCamp } from '../lib/camps';
import type { Punt } from '../tipus';
import { euros, km } from '../lib/format';
import { Carregant, Estat, Fila } from './components';
import { Icona } from './Icona';
import { carregaGL, estil, localMapa, mostraCapa, type Capa } from './mapes';
import { tr } from '../lib/i18n';

const RADI = 42;
export default function MapaCamps({ files, jo, onUbica }: { files: FilaCamp[]; jo: Punt | null; onUbica: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<{ m: MapaGL; gl: Awaited<ReturnType<typeof carregaGL>> } | null>(null);
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant');
  const [capa, setCapa] = useState<Capa>('topografic');
  const [triat, setTriat] = useState<string | null>(null);

  useEffect(() => {
    let mort = false, m: MapaGL | undefined;
    carregaGL().then((gl) => {
      if (mort || !caixa.current) return;
      m = new gl.Map({ container: caixa.current, style: estil('topografic'), bounds: [[0.2, 40.55], [3.3, 42.75]], fitBoundsOptions: { padding: 14 }, minZoom: 5.5, maxZoom: 19, maxBounds: [[-1.4, 39.8], [4.9, 43.6]], dragRotate: false, pitchWithRotate: false, touchPitch: false, locale: localMapa(), attributionControl: { compact: false } });
      m.touchZoomRotate.disableRotation();
      m.on('click', () => setTriat(null));
      m.on('load', () => { if (!mort) { mapa.current = { m: m!, gl }; setEstat('llest'); } });
    }).catch(() => !mort && setEstat('error'));
    return () => { mort = true; mapa.current = null; m?.remove(); };
  }, []);

  useEffect(() => { if (estat === 'llest' && mapa.current) mostraCapa(mapa.current.m, capa); }, [capa, estat]);

  // Agrupació per distància en píxels: amb menys de cent camps no cal cap servei de tipografies per als comptadors
  useEffect(() => {
    if (estat !== 'llest' || !mapa.current) return;
    const { m, gl } = mapa.current;
    let marques: Marker[] = [];
    const pinta = () => {
      marques.forEach((x) => x.remove());
      marques = [];
      const grups: { x: number; y: number; fs: FilaCamp[] }[] = [];
      const z = m.getZoom();
      for (const f of files) {
        const p = m.project([f.camp.lng, f.camp.lat]);
        const g = z < 13 ? grups.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < RADI) : undefined;
        if (g) g.fs.push(f); else grups.push({ x: p.x, y: p.y, fs: [f] });
      }
      for (const g of grups) {
        const un = g.fs.length === 1 ? g.fs[0]! : null;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `marca ${un ? (un.camp.tipus === 'golf' ? '' : 'pp') : 'grup-m'} ${un && un.camp.estat !== 'obert' ? 'no' : ''} ${un && un.camp.id === triat ? 'triada' : ''}`;
        const s = document.createElement('span');
        s.textContent = un ? (un.camp.tipus === 'golf' ? 'G' : 'P') : String(g.fs.length);
        el.append(s);
        el.setAttribute('aria-label', un ? un.camp.nom : `${g.fs.length} camps. Amplia`);
        const lng = g.fs.reduce((a, f) => a + f.camp.lng, 0) / g.fs.length, lat = g.fs.reduce((a, f) => a + f.camp.lat, 0) / g.fs.length;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          if (un) { setTriat(un.camp.id); return; }
          const b = new gl.LngLatBounds();
          g.fs.forEach((f) => b.extend([f.camp.lng, f.camp.lat]));
          m.fitBounds(b, { padding: 70, maxZoom: 14 });
        });
        marques.push(new gl.Marker({ element: el }).setLngLat([lng, lat]).addTo(m));
      }
    };
    pinta();
    m.on('zoomend', pinta);
    return () => { m.off('zoomend', pinta); marques.forEach((x) => x.remove()); };
  }, [files, estat, triat]);

  useEffect(() => {
    if (estat !== 'llest' || !mapa.current || !jo) return;
    const { m, gl } = mapa.current;
    const el = document.createElement('div');
    el.className = 'jo';
    const k = new gl.Marker({ element: el }).setLngLat([jo.lng, jo.lat]).addTo(m);
    m.easeTo({ center: [jo.lng, jo.lat], zoom: Math.max(m.getZoom(), 9) });
    return () => { k.remove(); };
  }, [jo, estat]);

  const f = files.find((x) => x.camp.id === triat);
  return (
    <div className="mapa-caixa gran">
      <div ref={caixa} className="mapa" />
      {estat === 'carregant' && <Carregant text={tr`Carregant el mapa…`} />}
      {estat === 'error' && <Estat icona="mapa" titol={tr`No s'ha pogut obrir el mapa`} text={tr`La llista funciona igualment, també sense connexió.`} />}
      {estat === 'llest' && (
        <div className="mapa-botons">
          <button type="button" className="rodo" onClick={() => setCapa(capa === 'orto' ? 'topografic' : 'orto')} aria-pressed={capa === 'orto'} aria-label={tr`Ortofoto`}><Icona nom="capes" /></button>
          <button type="button" className="rodo" onClick={onUbica} aria-label={tr`La meva ubicació`}><Icona nom="mira" /></button>
        </div>
      )}
      {f && <div className="fitxa-mapa"><Fila a={`/camps/${f.camp.id}`} titol={f.camp.nom} detall={[f.camp.municipi, f.metres !== null && km(f.metres), f.preu !== null && `des de ${euros(f.preu)}`].filter(Boolean).join(' · ')} /></div>}
    </div>
  );
}
