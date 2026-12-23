import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapaGL, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { Posicions, Punt, TipusPal } from '../tipus';
import { pla, rumb } from '../lib/geo';
import { avancVol, bolaA, reconstrueix } from '../lib/vol';
import { Carregant, Estat } from './components';
import { ControlsMapa } from './ControlsMapa';
import { afinaTacte, TACTE, canviaCapa, carregaGL, contornsGeo, estil, localMapa, type Capa } from './mapes';
import { carregaContorns } from '../lib/relleu';
import { tr } from '../lib/i18n';

export type CopDibuix = { inici: Punt; final: Punt; nom: string; text: string; pal?: TipusPal | null };
type Props = {
  posicions: Posicions; centreCamp: Punt; jo: (Punt & { precisio?: number }) | null; editable?: boolean; onCentre?: (p: Punt) => void;
  /** Punts de mesura, arrossegables. Es toquen sobre el mapa */
  mesures?: Punt[]; onToc?: (p: Punt) => void; onMou?: (i: number, p: Punt) => void;
  etiquetes?: { punt: Punt; text: string }[]; ellipse?: Punt[] | null;
  cops?: CopDibuix[]; animacio?: number; alt?: string; /** Per pintar greens, carrers i búnquers */ campId?: string;
};
const VERD = '#d7f56c';
const linia = (c: Punt[]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: c.map((q) => [q.lng, q.lat]) } });
const col = (features: unknown[]) => ({ type: 'FeatureCollection', features }) as Parameters<GeoJSONSource['setData']>[0];

/** Forat sobre l'ortofoto, amb el tee a baix. En mode edició, la creu del centre marca la posició. */
export default function MapaForat({ posicions: p, centreCamp, jo, editable = false, onCentre, mesures, onToc, onMou, etiquetes, ellipse, cops, animacio, alt, campId }: Props) {
  const [capa, setCapa] = useState<Capa>('satellit'), [tresD, set3D] = useState(false);
  const caixa = useRef<HTMLDivElement>(null), base = useRef(0);
  const mapa = useRef<{ m: MapaGL; gl: Awaited<ReturnType<typeof carregaGL>> } | null>(null);
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant');
  const cb = useRef(onCentre); cb.current = onCentre;
  const cbToc = useRef<Props['onToc']>(undefined); cbToc.current = editable ? undefined : onToc;
  const cbMou = useRef(onMou); cbMou.current = onMou;

  useEffect(() => {
    let mort = false, m: MapaGL | undefined;
    carregaGL().then((gl) => {
      if (mort || !caixa.current) return;
      const c = p.centre ?? jo ?? cops?.[0]?.inici ?? centreCamp;
      const des = p.tee ?? cops?.[0]?.inici, fins = p.centre ?? cops?.at(-1)?.final;
      m = new gl.Map({ container: caixa.current, style: estil('satellit'), center: [c.lng, c.lat], zoom: p.centre ? 17 : 16, minZoom: 12, maxZoom: 20, bearing: des && fins ? rumb(des, fins) : 0, ...TACTE, locale: localMapa(), attributionControl: { compact: true } });
      afinaTacte(m); base.current = des && fins ? rumb(des, fins) : 0;
      const tots = [des, fins, ...(cops ?? []).flatMap((x) => [x.inici, x.final])].filter((q): q is Punt => !!q);
      if (des && fins && tots.length > 1) m.fitBounds([[Math.min(...tots.map((q) => q.lng)), Math.min(...tots.map((q) => q.lat))], [Math.max(...tots.map((q) => q.lng)), Math.max(...tots.map((q) => q.lat))]], { padding: 46, bearing: rumb(des, fins), animate: false, maxZoom: 19 });
      m.on('load', () => {
        if (mort) return;
        const s = (id: string) => m!.addSource(id, { type: 'geojson', data: col([]) });
        s('ellipse'); m!.addLayer({ id: 'ellipse', type: 'fill', source: 'ellipse', paint: { 'fill-color': VERD, 'fill-opacity': 0.28 } });
        m!.addLayer({ id: 'ellipse-vora', type: 'line', source: 'ellipse', paint: { 'line-color': VERD, 'line-width': 2 } });
        s('linia'); m!.addLayer({ id: 'linia', type: 'line', source: 'linia', paint: { 'line-color': '#fff', 'line-width': 2.5, 'line-dasharray': [2, 1.6] } });
        s('cops'); m!.addLayer({ id: 'cops-ombra', type: 'line', source: 'cops', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#000', 'line-width': 7, 'line-opacity': 0.45 } });
        m!.addLayer({ id: 'cops', type: 'line', source: 'cops', layout: { 'line-cap': 'round' }, paint: { 'line-color': VERD, 'line-width': 4 } });
        mapa.current = { m: m!, gl };
        if (campId) void carregaContorns(campId).then((c) => { if (!mort) void (m!.getSource('forats') as GeoJSONSource | undefined)?.setData(contornsGeo(c)); });
        setEstat('llest');
      });
      const avisa = () => { const q = m!.getCenter(); cb.current?.({ lat: q.lat, lng: q.lng }); };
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
    posa(p.entrada, VERD, 12, tr`Entrada del green`, '#10281a');
    posa(p.fons, VERD, 12, tr`Fons del green`, '#10281a');
    posa(p.centre, '#d92d20', 16, tr`Centre del green`);
    if (jo) {
      const el = document.createElement('div'); el.className = 'jo';
      ks.push(new gl.Marker({ element: el }).setLngLat([jo.lng, jo.lat]).addTo(m));
    }
    return () => ks.forEach((k) => k.remove());
  }, [p, jo?.lat, jo?.lng, estat]);

  useEffect(() => {
    if (estat !== 'llest' || !mapa.current) return;
    const { m, gl } = mapa.current, ks: Marker[] = [];
    (mesures ?? []).forEach((q, i) => {
      const el = document.createElement('div'); el.className = 'punt-mesura'; el.textContent = String(i + 1);
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', tr`Punt mesurat ${i + 1}`);
      const k = new gl.Marker({ element: el, draggable: !!onMou }).setLngLat([q.lng, q.lat]).addTo(m);
      k.on('dragend', () => { const z = k.getLngLat(); cbMou.current?.(i, { lat: z.lat, lng: z.lng }); });
      ks.push(k);
    });
    (etiquetes ?? []).forEach((e) => { const el = document.createElement('div'); el.className = 'etiqueta-mapa'; el.textContent = e.text; ks.push(new gl.Marker({ element: el, anchor: 'bottom', offset: [0, -12] }).setLngLat([e.punt.lng, e.punt.lat]).addTo(m)); });
    const des = jo ?? p.tee, l = mesures?.length || !cops ? [des, ...(mesures ?? []), p.centre].filter((q): q is Punt => !!q) : [];
    (m.getSource('linia') as GeoJSONSource).setData(col(l.length > 1 ? [linia(l)] : []));
    (m.getSource('ellipse') as GeoJSONSource).setData(col(ellipse ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ellipse.map((q) => [q.lng, q.lat])] } }] : []));
    return () => ks.forEach((k) => k.remove());
  }, [mesures, etiquetes, ellipse, p, jo?.lat, jo?.lng, estat, !!cops]);

  // Traça: cada cop avança al ritme del seu vol, el mateix que es veu en 3D, a doble velocitat. `animacio` canvia per tornar-la a passar
  useEffect(() => {
    if (estat !== 'llest' || !mapa.current || !cops) return;
    const { m, gl } = mapa.current, font = m.getSource('cops') as GeoJSONSource, ks: Marker[] = [];
    const etiqueta = (c: CopDibuix) => { const el = document.createElement('div'); el.className = 'etiqueta-mapa fosca'; const b = document.createElement('b'); b.textContent = c.text; el.append(b, ` ${c.nom}`); ks.push(new gl.Marker({ element: el, anchor: 'bottom', offset: [0, -10] }).setLngLat([(c.inici.lng + c.final.lng) / 2, (c.inici.lat + c.final.lat) / 2]).addTo(m)); };
    const bola = document.createElement('div'); bola.className = 'bola-mapa';
    let mk: Marker | null = null, id = 0;
    const arrenca = performance.now() + 350;
    const vols = cops.map((c) => { const q = pla(c.inici, c.final); return reconstrueix({ x: 0, z: 0 }, { x: q.e, z: -q.n }, c.pal); }), durades = vols.map((v) => Math.max(400, v.durada * 500));
    const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let fets = 0;
    const pas = (ara: number) => {
      let t = quiet ? Infinity : Math.max(0, ara - arrenca), i = 0;
      while (i < cops.length && t >= durades[i]! + 250) { t -= durades[i]! + 250; i++; }
      for (; fets < i; fets++) etiqueta(cops[fets]!);
      const f = cops.slice(0, i).map((c) => linia([c.inici, c.final])), c = cops[i];
      if (c) {
        const x = Math.min(1, t / durades[i]!), v = vols[i]!, k = avancVol(v, x * v.durada), q = { lat: c.inici.lat + (c.final.lat - c.inici.lat) * k, lng: c.inici.lng + (c.final.lng - c.inici.lng) * k };
        f.push(linia([c.inici, q]));
        mk ??= new gl.Marker({ element: bola }).setLngLat([q.lng, q.lat]).addTo(m);
        mk.setLngLat([q.lng, q.lat]);
        bola.style.setProperty('--alt', String(1 + Math.min(1, bolaA(v, x * v.durada).y / 28) * 0.9));
      }
      font.setData(col(f));
      if (c) id = requestAnimationFrame(pas); else caixa.current?.setAttribute('data-traca', 'fet');
    };
    caixa.current?.removeAttribute('data-traca');
    id = requestAnimationFrame(pas);
    return () => { cancelAnimationFrame(id); mk?.remove(); ks.forEach((k) => k.remove()); };
  }, [cops, animacio, estat]);

  return (
    <div className="mapa-caixa" style={{ height: alt ?? 'min(52dvh, 440px)' }}>
      <div ref={caixa} className="mapa" />
      {estat === 'carregant' && <Carregant text={tr`Carregant l'ortofoto…`} />}
      {estat === 'error' && <Estat icona="mapa" titol={tr`Sense mapa`} text={tr`La targeta i les distàncies continuen funcionant.`} />}
      {estat === 'llest' && !editable && <ControlsMapa m={mapa.current!.m} base={base.current} capa={capa} onCapa={(c) => { setCapa(c); canviaCapa(mapa.current!.m, c); }} tresD={tresD} on3D={(v, tacte) => { set3D(v); const { m } = mapa.current!; m.setTerrain(v ? { source: 'dem', exaggeration: 1 } : null); if (!tacte) m.easeTo({ pitch: v ? 58 : 0, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700 }); }} />}
      {estat === 'llest' && editable && (
        <svg width="54" height="54" viewBox="0 0 54 54" style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', pointerEvents: 'none', zIndex: 2 }} aria-hidden="true">
          <path d="M27 2v18M27 34v18M2 27h18M34 27h18" stroke="#000" strokeWidth="5" opacity=".5" /><path d="M27 2v18M27 34v18M2 27h18M34 27h18" stroke="#fff" strokeWidth="2.5" />
        </svg>
      )}
    </div>
  );
}
