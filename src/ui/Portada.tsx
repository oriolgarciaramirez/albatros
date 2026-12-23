import { obreLaser } from '../lib/sensors';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Camp, Perfil, Ronda } from '../tipus';
import { ves } from '../lib/encaminador';
import { data, plural, respectePar } from '../lib/format';
import { tr } from '../lib/i18n';
import { triaPortada } from '../lib/portades';
import { llumAra, useRetrat } from '../lib/retrats';
import { totals } from '../lib/ronda';
import { Icona } from './Icona';
import { MenuPartida } from './Partida';

/** Capçalera de l'inici: el forat real en 3D a la llum d'aquesta hora, amb el golfista de l'usuari al davant. */
export function Portada({ perfil, enCurs, pref, rondes, titol }: { perfil: Perfil; enCurs?: Ronda; pref: Camp[] | null; rondes: Ronda[]; titol: ReactNode }) {
  const caixa = useRef<HTMLElement>(null), golfista = useRetrat('inici', perfil), [menu, setMenu] = useState(false);
  const esc = useMemo(() => (pref ? triaPortada(enCurs, pref, Math.floor(Date.now() / 864e5)) : null), [pref?.map((c) => c.id).join(), enCurs?.id]), [llesta, setLlesta] = useState<string | null>(null), fons = !!esc && llesta === esc.url;
  // Profunditat: en desplaçar la pantalla, el fons va més a poc a poc que el golfista
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0; const f = () => { id ||= requestAnimationFrame(() => { id = 0; caixa.current?.style.setProperty('--y', String(Math.min(600, Math.max(0, scrollY)))); }); };
    addEventListener('scroll', f, { passive: true }); return () => { removeEventListener('scroll', f); cancelAnimationFrame(id); };
  }, []);
  const u = rondes[0], t = u && totals(u, u.jugadors.find((j) => j.jo)!);
  const frase = enCurs ? tr`Ets al forat ${enCurs.foratActual}. Tot el que has apuntat està desat.`
    : u && t && t.jugats > t.aixecades ? tr`L'última: ${t.cops} cops (${respectePar(t.respecte)}) a ${u.copia.campNom}, el ${data(u.data)}.`
    : tr`Tria camp i tee, i apunta cada par amb un sol toc.`;
  return (
    <section className={`heroi coberta ${fons ? 'amb-fons' : ''}`} ref={caixa}>
      <div className="p-fons" aria-hidden="true"><svg viewBox="0 0 360 560" preserveAspectRatio="xMidYMax slice"><path d="M0 330C70 300 120 318 180 310S300 270 360 290V560H0z" fill="#14643a" /><path d="M0 394c80-22 170-6 230-14s90-22 130-16v196H0z" fill="#1d8049" /></svg>{esc && <img src={esc.url} alt="" key={esc.url} decoding="async" className={`${fons ? 'llesta' : ''} ${llumAra() === 'vespre' ? 'vespre' : ''}`} onLoad={() => setLlesta(esc.url)} />}</div>
      <div className="p-text">{titol}<p>{frase}</p></div>
      <button className="golfista" onClick={() => ves('/golfista')} aria-label={tr`El meu golfista`}>{golfista && <img src={golfista} alt="" />}</button>
      {esc && fons && <p className="p-lloc">{esc.camp}<small>ICGC, CC BY 4.0 · © OpenStreetMap</small></p>}
      <div className="p-accions">
        <button className="boto" onClick={() => ves(enCurs ? `/ronda/${enCurs.id}/joc` : '/jugar')}><Icona nom="bandera" mida={20} />{enCurs ? tr`Continuar ronda` : tr`Començar ronda`}</button>
        {enCurs && <button className="rodo" onClick={() => setMenu(true)} aria-label={tr`Opcions de la partida`}><Icona nom="punts" /></button>}
      </div>
      {menu && enCurs && <MenuPartida r={enCurs} perfil={perfil} tanca={() => setMenu(false)} />}
    </section>
  );
}
/** Dreceres a les seccions que no són a la barra */
export function Dreceres({ rondes }: { rondes: number }) {
  return (
    <div className="accions dreceres">
      <button onClick={() => ves('/rondes')}><Icona nom="llista" />{rondes ? plural(rondes, tr`ronda`, tr`rondes`) : tr`Rondes`}</button>
      <button onClick={() => ves('/coach')}><Icona nom="video" />{tr`Coach`}</button>
      <button onClick={() => void obreLaser(() => ves('/laser'))}><Icona nom="laser" />{tr`Làser`}</button>
      <button onClick={() => ves('/golfista')}><Icona nom="persona" />{tr`Golfista`}</button>
    </div>
  );
}
