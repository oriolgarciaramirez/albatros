import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MapaGL, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { Fila as FilaCamp } from '../lib/camps';
import type { Punt } from '../tipus';
import { ves } from '../lib/encaminador';
import { euros, km } from '../lib/format';
import { urlComArribarHi } from '../lib/geo';
import { tr } from '../lib/i18n';
import { Carregant, Estat } from './components';
import { ControlsMapa } from './ControlsMapa';
import { Icona } from './Icona';
import { afinaTacte, TACTE, canviaCapa, carregaGL, estil, localMapa, posa3D, posaGolf, posaLlocs, posaTapes, preparaMapaCamp, vigilaForats, vigilaFotos, type Capa } from './mapes';

const RADI = 38, BANDERA = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M8 20V4l9 3.6L8 11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** El que tapen la cerca, els botons i la barra de sota: el mapa ocupa tota la pantalla */
const MARGES = { top: 175, left: 26, bottom: 150, right: 26 };
const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Tot Catalunya, i d'un toc fins al camp: el que hi ha al destí es demana abans de començar a moure's */
const TOT: [[number, number], [number, number]] = [[0.25, 40.6], [3.25, 42.82]];
function acosta(m: MapaGL, c: FilaCamp['camp']) {
  const duration = quiet() ? 0 : 750; void preparaMapaCamp(m, c).then((b) => { if (b) m.fitBounds(b, { padding: { top: 150, left: 24, bottom: 212, right: 68 }, maxZoom: 15.4, duration, linear: true }); else m.easeTo({ center: [c.lng, c.lat], zoom: 14.4, offset: [0, -50], duration }); });
}
export default function MapaCamps({ files, jo, onUbica }: { files: FilaCamp[]; jo: Punt | null; onUbica: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<{ m: MapaGL; gl: Awaited<ReturnType<typeof carregaGL>> } | null>(null);
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant');
  const [capa, setCapa] = useState<Capa>('mapa'), [tresD, set3D] = useState(false);
  const [triat, setTriat] = useState<string | null>(null);

  useEffect(() => {
    let mort = false, m: MapaGL | undefined;
    carregaGL().then((gl) => {
      if (mort || !caixa.current) return;
      m = new gl.Map({ container: caixa.current, style: estil('mapa'), bounds: TOT, fitBoundsOptions: { padding: MARGES }, minZoom: 5.6, ...TACTE, pixelRatio: Math.min(2, devicePixelRatio), maxZoom: 19, maxBounds: [[-5, 37.6], [7.8, 45.6]], locale: localMapa(), attributionControl: { compact: true } });
      afinaTacte(m); m.on('click', () => setTriat(null));
      m.on('load', () => { if (mort) return; mapa.current = { m: m!, gl }; if (__PROVES__) (globalThis as { mapaProva?: MapaGL }).mapaProva = m!; void posaLlocs(m!); setEstat('llest'); });
    }).catch(() => !mort && setEstat('error'));
    return () => { mort = true; mapa.current = null; m?.remove(); };
  }, []);
  useEffect(() => { if (estat !== 'llest' || !mapa.current) return; const { m } = mapa.current, l = files.map((f) => f.camp); void posaGolf(m, l); const v = vigilaForats(m, l), w = vigilaFotos(m, l); return () => { v.atura(); w(); }; }, [files, estat]);

  // Agrupació per distància en píxels: amb menys de cent camps no cal cap servei extern per als comptadors
  useEffect(() => {
    if (estat !== 'llest' || !mapa.current) return;
    const { m, gl } = mapa.current;
    let marques: Marker[] = [];
    const pinta = () => {
      marques.forEach((x) => x.remove());
      marques = [];
      const grups: { x: number; y: number; fs: FilaCamp[] }[] = [], z = m.getZoom();
      for (const f of files) {
        const p = m.project([f.camp.lng, f.camp.lat]);
        const g = z < 13 && f.camp.id !== triat ? grups.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < RADI && q.fs[0]!.camp.id !== triat) : undefined;
        if (g) g.fs.push(f); else grups.push({ x: p.x, y: p.y, fs: [f] });
      }
      // Els grups es mouen al seu centre: si dos queden a tocar, es fan un de sol i tots es poden prémer
      const cen = (g: { fs: FilaCamp[] }) => { const q = g.fs.map((f) => m.project([f.camp.lng, f.camp.lat])); return { x: q.reduce((s, p) => s + p.x, 0) / q.length, y: q.reduce((s, p) => s + p.y, 0) / q.length - (q.length === 1 ? 22 : 0) }; };
      for (let canvi = z < 13; canvi;) { canvi = false; for (let i = 0; i < grups.length && !canvi; i++) for (let j = i + 1; j < grups.length; j++) { const p = cen(grups[i]!), q = cen(grups[j]!); if (Math.hypot(p.x - q.x, p.y - q.y) < RADI && ![...grups[i]!.fs, ...grups[j]!.fs].some((f) => f.camp.id === triat)) { grups[i]!.fs.push(...grups[j]!.fs); grups.splice(j, 1); canvi = true; break; } } }
      for (const g of grups) {
        const un = g.fs.length === 1 ? g.fs[0]! : null, el = document.createElement('button'), s = document.createElement('span');
        el.type = 'button';
        el.className = `marca ${un ? 'agulla' : 'grup-m'} ${un && un.camp.tipus !== 'golf' ? 'pp' : ''} ${un && un.camp.estat !== 'obert' ? 'no' : ''} ${un && un.camp.id === triat ? 'triada' : ''}`;
        if (un) s.innerHTML = BANDERA; else { s.textContent = String(g.fs.length); s.style.setProperty('--golf', `${(g.fs.filter((f) => f.camp.tipus === 'golf').length / g.fs.length) * 100}%`); }
        el.append(s);
        el.setAttribute('aria-label', un ? un.camp.nom : tr`${g.fs.length} camps. Amplia`);
        const lng = g.fs.reduce((a, f) => a + f.camp.lng, 0) / g.fs.length, lat = g.fs.reduce((a, f) => a + f.camp.lat, 0) / g.fs.length;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          if (un) { setTriat(un.camp.id); acosta(m, un.camp); return; }
          const b = new gl.LngLatBounds();
          g.fs.forEach((f) => b.extend([f.camp.lng, f.camp.lat]));
          m.fitBounds(b, { padding: { top: 235, left: 46, bottom: 140, right: 70 }, maxZoom: 14, duration: quiet() ? 0 : 650 });
        });
        marques.push(new gl.Marker({ element: el, anchor: un ? 'bottom' : 'center' }).setLngLat([lng, lat]).addTo(m));
      }
      posaTapes(m, marques.map((x) => { const l = x.getLngLat(); return [l.lng, l.lat]; }));
    };
    pinta();
    m.on('zoomend', pinta);
    return () => { m.off('zoomend', pinta); marques.forEach((x) => x.remove()); };
  }, [files, estat, triat]);

  useEffect(() => {
    if (estat !== 'llest' || !mapa.current || !jo) return;
    const { m, gl } = mapa.current, el = document.createElement('div');
    el.className = 'jo';
    const k = new gl.Marker({ element: el }).setLngLat([jo.lng, jo.lat]).addTo(m);
    m.easeTo({ center: [jo.lng, jo.lat], zoom: Math.max(m.getZoom(), 9) });
    return () => { k.remove(); };
  }, [jo, estat]);

  const f = files.find((x) => x.camp.id === triat), M = () => mapa.current?.m;
  return (
    <div className="mapa-caixa gran">
      <div ref={caixa} className="mapa" data-capa={capa} />
      {estat === 'carregant' && <Carregant text={tr`Carregant el mapa…`} />}
      {estat === 'error' && <Estat icona="mapa" titol={tr`No s'ha pogut obrir el mapa`} text={tr`La llista funciona igualment, també sense connexió.`} />}
      {estat === 'llest' && (
        <ControlsMapa m={M()!} capa={capa} onCapa={(c) => { setCapa(c); canviaCapa(M()!, c); }} tresD={tresD} on3D={(v, tacte) => { set3D(v); posa3D(M()!, v, tacte); }}>
          <button type="button" onClick={() => { setTriat(null); M()?.fitBounds(TOT, { padding: MARGES, pitch: 0, bearing: 0, duration: quiet() ? 0 : 700 }); if (tresD) { set3D(false); M()?.setTerrain(null); } }} aria-label={tr`Tot Catalunya`}><Icona nom="globus" /></button>
          <button type="button" onClick={onUbica} aria-label={tr`La meva ubicació`}><Icona nom="mira" /></button>
        </ControlsMapa>
      )}
      {estat === 'llest' && !f && <p className="llegenda-mapa"><i className="g" />{tr`Golf`}<i className="p" />{tr`Pitch and putt`}<b>{files.length}</b></p>}
      {f && <div className="fitxa-mapa" key={f.camp.id}>
        <button className="cos" onClick={() => ves(`/camps/${f.camp.id}`)}><span><b>{f.camp.nom}</b><small>{[f.camp.municipi, f.metres !== null && km(f.metres), f.preu !== null && tr`des de ${euros(f.preu)}`].filter(Boolean).join(' · ')}</small></span><Icona nom="cap" mida={18} /></button>
        <div className="botons"><button className="boto petit suau" onClick={() => ves(`/camps/${f.camp.id}`)}><Icona nom="bandera" mida={18} />{tr`Obre la fitxa`}</button><a className="boto petit suau" href={urlComArribarHi(f.camp)} target="_blank" rel="noreferrer"><Icona nom="ruta" mida={18} />{tr`Arribar-hi`}</a></div>
      </div>}
    </div>
  );
}
