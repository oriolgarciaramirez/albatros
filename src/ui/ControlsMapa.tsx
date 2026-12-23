import type { Map as MapaGL } from 'maplibre-gl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { tr } from '../lib/i18n';
import { Icona } from './Icona';
import type { Capa } from './mapes';

/** Botons flotants dels mapes: capes, 3D i els que hi afegeixi cada pantalla. */
export function ControlsMapa({ m, base = 0, capa, onCapa, tresD, on3D, children }: { m: MapaGL; /** Orientació de partida: el nord, o la línia del forat */ base?: number; capa: Capa; onCapa: (c: Capa) => void; tresD: boolean; on3D: (v: boolean, /** Inclinat amb els dits: només canvia el relleu */ tacte?: boolean) => void; children?: ReactNode }) {
  const [obert, setObert] = useState(false), CAPES: [Capa, string][] = [['mapa', tr`Mapa`], ['satellit', tr`Satèl·lit`], ['relleu', tr`Relleu`]];
  const [mogut, setMogut] = useState(false), agulla = useRef<HTMLSpanElement>(null), ara = useRef({ tresD, on3D }); ara.current = { tresD, on3D };
  // La brúixola només surt quan el mapa s'ha girat. L'agulla es mou sense tornar a pintar els botons
  useEffect(() => {
    const gira = () => { const b = m.getBearing(); setMogut(Math.abs(((b - base + 540) % 360) - 180) > 1.5); if (agulla.current) agulla.current.style.transform = `rotate(${-b}deg)`; };
    // Inclinar amb dos dits és demanar el relleu, i aplanar-lo del tot és deixar-lo
    const acaba = (e: { originalEvent?: unknown }) => { if (!e.originalEvent) return; const p = m.getPitch(); if (p > 28 && !ara.current.tresD) ara.current.on3D(true, true); else if (p < 6 && ara.current.tresD) ara.current.on3D(false, true); };
    gira(); m.on('rotate', gira); m.on('pitchend', acaba); return () => { m.off('rotate', gira); m.off('pitchend', acaba); };
  }, [m, base, mogut]);
  return (
    <div className="mapa-botons">
      <div className="pila-mapa">
        <button type="button" onClick={() => setObert(!obert)} aria-expanded={obert} aria-label={tr`Capes del mapa`}><Icona nom="capes" /></button>
        <button type="button" onClick={() => on3D(!tresD)} aria-pressed={tresD} aria-label={tr`Terreny en 3D`}><b>{tresD ? '2D' : '3D'}</b></button>
        {children}
        {mogut && <button type="button" onClick={() => m.easeTo({ bearing: base, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500 })} aria-label={base ? tr`Torna a la línia del forat` : tr`Orienta al nord`}><span ref={agulla} className="agulla" /></button>}
      </div>
      {obert && <div className="capes-mapa" role="radiogroup" aria-label={tr`Capes del mapa`}>{CAPES.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={capa === v} onClick={() => { onCapa(v); setObert(false); }}><i className={`mostra-${v}`} />{t}</button>)}</div>}
    </div>
  );
}
