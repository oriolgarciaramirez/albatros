import { useEffect, useRef, useState } from 'react';
import { tr } from '../lib/i18n';
import { vibraSiPot } from '../lib/resposta';
import { callaSo, preparaSo, soCop, soCopa, soFesta } from '../lib/so-estrena';
import { AMPLE, DINS, FI, pintaObertura } from './escena-obertura';
import { Targeta, type DadesTargeta } from './Targeta';

/** convida: l'enllaç obert al navegador, amb el cop. arriba: primera obertura des de la icona. final: acabada la configuració. repas: tornar a veure el cop */
export type Mode = 'convida' | 'arriba' | 'final' | 'repas';
export type Presentacio = { mode: Mode } & DadesTargeta;
export const presenta = (p: Presentacio) => dispatchEvent(new CustomEvent<Presentacio>('presentacio', { detail: p }));

/** Si ningú no pica, la bola surt sola */
const PACIENCIA = 8;

export function Obertura({ mode, nom, hcp, tee, onFet }: Presentacio & { onFet: () => void }) {
  const cop = mode === 'convida' || mode === 'repas';
  const cv = useRef<HTMLCanvasElement>(null), caixa = useRef<HTMLDivElement>(null), fet = useRef(false);
  const joc = useRef<{ t: number; des: number | null; salta: boolean; so: boolean; y: number; picat: number }>({ t: 0, des: null, salta: false, so: false, y: 0, picat: 0 });
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [fase, setFase] = useState<'espera' | 'vol' | 'fi'>(quiet ? 'fi' : cop ? 'espera' : 'vol'), [sortint, setSortint] = useState(false), llest = fase === 'fi';
  const surt = () => { if (fet.current) return; fet.current = true; setSortint(true); setTimeout(onFet, quiet ? 0 : 420); };
  const pica = (amBo: boolean) => {
    const j = joc.current; if (j.des !== null || quiet || !cop) return;
    if (amBo) { preparaSo(); j.so = true; }
    // El pal baixa abans de l'impacte
    j.des = j.t + 0.32; j.picat = performance.now(); setFase('vol');
  };

  useEffect(() => {
    const c = cv.current, x = c?.getContext('2d'); if (!c || !x) { setFase('fi'); return; }
    const j = joc.current; let id = 0, abans = 0, avisat = quiet, sAbans = -1;
    // Si el telèfon no arriba a dibuixar-ho a temps, es baixa la resolució i no el ritme
    let k = Math.min(2, devicePixelRatio || 1), lents = 0;
    const mida = () => { const w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } x.setTransform(k, 0, 0, k, 0, 0); };
    const fotograma = (ara: number) => {
      // Un fotograma que arriba tard no fa saltar l'escena: com a molt avança una mica
      if (abans) { j.t += Math.min(0.15, (ara - abans) / 1000); lents = ara - abans > 40 ? lents + 1 : Math.max(0, lents - 1); if (lents > 6 && k > 1) { k = Math.max(1, k - 0.5); lents = 0; } } abans = ara;
      let s: number | null;
      if (cop) {
        if (j.des === null && j.t >= PACIENCIA) pica(false);
        if (j.salta) { j.salta = false; if (j.des !== null) { j.des = Math.min(j.des, j.t - FI - 0.6); j.so = false; } }
        s = j.des === null ? null : j.t - j.des;
      } else s = AMPLE + (mode === 'final' ? j.t + 0.15 : 4 + j.t);
      if (quiet) s = AMPLE + 5;
      mida(); pintaObertura(x, c.clientWidth, c.clientHeight, quiet ? 4 : cop ? j.t : j.t + 1, s, !quiet && mode !== 'arriba'); c.dataset.t = j.t.toFixed(1);
      if (cop && s !== null) {
        const creua = (v: number) => sAbans < v && s >= v;
        if (creua(0)) { vibraSiPot(18); if (j.so) soCop(); }
        if (creua(DINS - 0.12)) { vibraSiPot([12, 40, 12]); if (j.so) soCopa(); }
        if (creua(AMPLE) && j.so) soFesta();
        sAbans = s;
      }
      if (!avisat && (cop ? s !== null && s >= FI : j.t >= 1.5)) { avisat = true; setFase('fi'); }
      if (!quiet) id = requestAnimationFrame(fotograma);
    };
    id = requestAnimationFrame(fotograma); return () => cancelAnimationFrame(id);
  }, [quiet, cop, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { caixa.current?.focus(); return callaSo; }, []);

  const qui = nom.trim() || 'Albert';
  const [titol, text, boto] = mode === 'convida' ? [`${qui}.`, tr`Forat en un. Aquest camp ja porta el teu nom.`, tr`Instal·la'l al telèfon`]
    : mode === 'arriba' ? [tr`Benvingut, ${qui}.`, tr`La teva targeta t'espera.`, tr`Completa la targeta`]
      : mode === 'final' ? [tr`Tot a punt, ${qui}.`, tr`Bona sortida.`, tr`Som-hi`]
        : [`${qui}.`, tr`Forat en un. Aquest camp ja porta el teu nom.`, tr`Tanca`];
  return (
    <div ref={caixa} tabIndex={-1} className={`obertura ${fase} ${mode} ${llest ? 'llest' : ''} ${sortint ? 'sortint' : ''}`} role="dialog" aria-modal="true" aria-label={tr`Presentació de Riu's Golf`}
      onPointerDown={(e) => { joc.current.y = e.clientY; }} onPointerUp={(e) => { if (fase === 'espera' && joc.current.y - e.clientY > 40) pica(true); }}
      onClick={() => { if (fase === 'espera') pica(true); else if (fase === 'vol' && performance.now() - joc.current.picat > 600) joc.current.salta = true; }} onKeyDown={(e) => { if (e.key === 'Escape') surt(); }}>
      <canvas ref={cv} aria-hidden />
      <button type="button" className="obertura-salta" onClick={(e) => { e.stopPropagation(); surt(); }}>{tr`Salta`}</button>
      {!cop && <div className="obertura-targeta"><Targeta nom={qui} hcp={hcp} tee={tee} /></div>}
      {fase === 'espera' && <div className="obertura-cop">
        <h2>{tr`${qui}, aquest cop és teu.`}</h2>
        <div>
          <p><span className="fletxes" aria-hidden><i /><i /><i /></span>{tr`Llisca cap amunt per picar`}</p>
          <button type="button" className="boto" onClick={(e) => { e.stopPropagation(); pica(true); }}>{tr`Pica la bola`}</button>
        </div>
      </div>}
      <div className="obertura-peu">
        <h2 aria-label={titol}>{cop ? [...titol].map((l, i) => <span key={i} aria-hidden style={{ transitionDelay: `${i * 0.045}s` }}>{l}</span>) : titol}</h2>
        <p>{text}</p>
        <button type="button" className="boto" onClick={(e) => { e.stopPropagation(); surt(); }}>{boto}</button>
      </div>
    </div>
  );
}
