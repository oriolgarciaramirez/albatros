import { useRef } from 'react';
import { tr } from '../lib/i18n';

export type DadesTargeta = { nom: string; hcp?: string; tee?: string };
/** La targeta de jugador: s'omple a mesura que s'escriu i surt sencera al final de l'estrena */
export function Targeta({ nom, hcp, tee, petita }: DadesTargeta & { petita?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  // La lluentor segueix el dit
  const mou = (x: number, y: number) => { const e = el.current; if (!e) return; const r = e.getBoundingClientRect(), u = (x - r.left) / r.width - 0.5, v = (y - r.top) / r.height - 0.5; e.style.setProperty('--u', String(Math.max(-0.6, Math.min(0.6, u)))); e.style.setProperty('--v', String(Math.max(-0.6, Math.min(0.6, v)))); };
  const camp = (titol: string, valor: string | undefined, i: number) => <div><dt>{titol}</dt><dd key={valor ?? ''} className={valor ? 'ple' : ''} style={{ animationDelay: `${petita ? 0 : 0.7 + i * 0.22}s` }}>{valor || tr`Per omplir`}</dd></div>;
  return (
    <div ref={el} className={`targeta ${petita ? 'petita' : ''}`} onPointerMove={(e) => mou(e.clientX, e.clientY)}>
      <div className="targeta-cara">
        <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden><path d="M196 214C150 170 262 150 232 112S150 92 214 52s94-30 128-44" fill="none" stroke="#4fb3d1" strokeWidth="30" strokeLinecap="round" /><path d="M196 214C150 170 262 150 232 112S150 92 214 52s94-30 128-44" fill="none" stroke="#8ed6ea" strokeWidth="15" strokeLinecap="round" /><ellipse cx="278" cy="92" rx="30" ry="12" fill="#a5dc5c" /><path d="M278 92V44" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><path d="M279 45l27 9-27 10z" fill="#ff6b4c" /></svg>
        <b className="targeta-marca">Riu's Golf</b>
        <strong>{nom || tr`El teu nom`}</strong>
        <dl>{camp(tr`Hàndicap`, hcp, 0)}{camp(tr`Barres`, tee, 1)}</dl>
      </div>
      <div className="targeta-dors" aria-hidden><img src={`${import.meta.env.BASE_URL}icona-192.png`} alt="" /></div>
    </div>
  );
}
