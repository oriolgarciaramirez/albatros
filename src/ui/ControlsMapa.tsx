import { useState, type ReactNode } from 'react';
import { tr } from '../lib/i18n';
import { Icona } from './Icona';
import type { Capa } from './mapes';

/** Botons flotants dels mapes: capes, 3D i els que hi afegeixi cada pantalla. */
export function ControlsMapa({ capa, onCapa, tresD, on3D, children }: { capa: Capa; onCapa: (c: Capa) => void; tresD: boolean; on3D: (v: boolean) => void; children?: ReactNode }) {
  const [obert, setObert] = useState(false), CAPES: [Capa, string][] = [['mapa', tr`Mapa`], ['satellit', tr`Satèl·lit`], ['relleu', tr`Relleu`]];
  return (
    <div className="mapa-botons">
      <div className="pila-mapa">
        <button type="button" onClick={() => setObert(!obert)} aria-expanded={obert} aria-label={tr`Capes del mapa`}><Icona nom="capes" /></button>
        <button type="button" onClick={() => on3D(!tresD)} aria-pressed={tresD} aria-label={tr`Terreny en 3D`}><b>{tresD ? '2D' : '3D'}</b></button>
        {children}
      </div>
      {obert && <div className="capes-mapa" role="radiogroup" aria-label={tr`Capes del mapa`}>{CAPES.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={capa === v} onClick={() => { onCapa(v); setObert(false); }}><i className={`mostra-${v}`} />{t}</button>)}</div>}
    </div>
  );
}
