import { useEffect, useRef, useState } from 'react';
import { tr } from '../lib/i18n';
import { DURADA, pintaObertura } from './escena-obertura';

/** convida: l'enllaç obert al navegador. arriba: primera obertura des de la icona. final: acabada la configuració. repas: tornar-la a veure */
export type Mode = 'convida' | 'arriba' | 'final' | 'repas';
export type Presentacio = { mode: Mode; nom: string };
export const presenta = (p: Presentacio) => dispatchEvent(new CustomEvent<Presentacio>('presentacio', { detail: p }));

const TRAM: Record<Mode, { des: number; llest: number; ritme: number }> = { convida: { des: 0, llest: 5.45, ritme: 1 }, arriba: { des: 0, llest: 5.45, ritme: 1.2 }, final: { des: 3.7, llest: 5.3, ritme: 1 }, repas: { des: 0, llest: 5.45, ritme: 1 } };

export function Obertura({ mode, nom, onFet }: Presentacio & { onFet: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), caixa = useRef<HTMLDivElement>(null), salt = useRef(false), { des, llest: quan, ritme } = TRAM[mode];
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches, [llest, setLlest] = useState(quiet), [sortint, setSortint] = useState(false), fet = useRef(false);
  const surt = () => { if (fet.current) return; fet.current = true; setSortint(true); setTimeout(onFet, quiet ? 0 : 420); };
  useEffect(() => {
    const c = cv.current, x = c?.getContext('2d'); if (!c || !x) { setLlest(true); return; }
    // Sense moviment, un fotograma fix amb el confeti ja a terra
    let id = 0, abans = 0, t = quiet ? DURADA + 1.6 : des, avisat = quiet;
    const mida = () => { const k = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } x.setTransform(k, 0, 0, k, 0, 0); };
    const fotograma = (ara: number) => {
      // Un fotograma que arriba tard no fa saltar l'escena: com a molt avança un dècim de segon
      if (abans) t += Math.min(0.1, (ara - abans) / 1000) * ritme; abans = ara;
      if (salt.current) { salt.current = false; t = Math.max(t, DURADA + 1.6); }
      mida(); pintaObertura(x, c.clientWidth, c.clientHeight, t); c.dataset.t = t.toFixed(1);
      if (!avisat && t >= quan) { avisat = true; setLlest(true); }
      if (!quiet) id = requestAnimationFrame(fotograma);
    };
    id = requestAnimationFrame(fotograma); return () => cancelAnimationFrame(id);
  }, [quiet, des, quan, ritme]);
  // El final s'aparta sol
  useEffect(() => { if (mode !== 'final' || !llest) return; const id = setTimeout(surt, 2200); return () => clearTimeout(id); }, [llest, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { caixa.current?.focus(); }, []);
  const qui = nom.trim() || 'Riu';
  const [titol, text, boto] = mode === 'convida' ? [tr`Hola, ${qui}.`, tr`Aquest camp és teu.`, tr`Instal·la'l al telèfon`]
    : mode === 'arriba' ? [tr`Ja ets a dins, ${qui}.`, tr`Quatre dades i surts al camp.`, tr`Prepara la targeta`]
      : mode === 'final' ? [tr`Tot a punt, ${qui}.`, tr`Bona sortida.`, tr`Som-hi`]
        : [tr`Hola, ${qui}.`, tr`Aquest camp és teu.`, tr`Tanca`];
  return (
    <div ref={caixa} tabIndex={-1} className={`obertura ${llest ? 'llest' : ''} ${sortint ? 'sortint' : ''}`} role="dialog" aria-modal="true" aria-label={tr`Presentació de Riu's Golf`} onClick={() => { if (!llest) salt.current = true; }} onKeyDown={(e) => { if (e.key === 'Escape') surt(); }}>
      <canvas ref={cv} aria-hidden />
      <button type="button" className="obertura-salta" onClick={(e) => { e.stopPropagation(); surt(); }}>{tr`Salta`}</button>
      <div className="obertura-peu">
        <h2>{titol}</h2>
        <p>{text}</p>
        <button type="button" className="boto" onClick={(e) => { e.stopPropagation(); surt(); }}>{boto}</button>
      </div>
    </div>
  );
}
