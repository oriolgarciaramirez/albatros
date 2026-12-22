import { useState } from 'react';
import type { PuntEvolucio } from '../lib/estadistiques';
import { data, nombre } from '../lib/format';
import { ves } from '../lib/encaminador';
import { Icona } from './Icona';
import { tr } from '../lib/i18n';

const W = 340, H = 150, E = 30, D = 12, T = 12, B = 14;
const sig = (x: number) => (x > 0 ? '+' : '') + nombre(x, Number.isInteger(x) ? 0 : 1);
/** Una sola sèrie en el temps: línia fina, un punt per ronda i el detall del punt que es toca. */
export function Evolucio({ punts: p }: { punts: PuntEvolucio[] }) {
  const [id, setId] = useState<string | null>(null);
  if (p.length < 2) return null;
  const tria = p.find((x) => x.id === id) ?? p.at(-1)!;
  const mitjana = p.reduce((s, x) => s + x.valor, 0) / p.length;
  const lo = Math.min(...p.map((x) => x.valor)), hi = Math.max(...p.map((x) => x.valor));
  const pas = [1, 2, 5, 10, 20, 50].find((k) => (hi - lo) / k <= 4) ?? 100;
  const min = Math.floor(lo / pas) * pas, max = Math.max(min + pas, Math.ceil(hi / pas) * pas);
  const x = (i: number) => E + (i / (p.length - 1)) * (W - E - D), y = (v: number) => T + ((max - v) / (max - min)) * (H - T - B);
  const marques = Array.from({ length: Math.round((max - min) / pas) + 1 }, (_, i) => min + i * pas);
  const prop = (e: { clientX: number; currentTarget: Element }) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round((((e.clientX - r.left) / r.width) * W - E) / ((W - E - D) / (p.length - 1)));
    setId(p[Math.max(0, Math.min(p.length - 1, i))]!.id);
  };
  const mou = (d: number) => setId(p[Math.max(0, Math.min(p.length - 1, p.indexOf(tria) + d))]!.id);
  return (
    <section className="grup"><h2>{tr`Evolució`}</h2>
      <div className="carta">
        <div style={{ padding: '14px 16px 0' }} aria-live="polite">
          <b className="xifra" style={{ fontSize: '1.5rem' }}>{sig(tria.valor)}</b> <span style={{ color: 'var(--text2)' }}>{tr`respecte al par`}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="evolucio" role="slider" tabIndex={0} aria-label={tr`Ronda del gràfic`} aria-valuemin={1} aria-valuemax={p.length} aria-valuenow={p.indexOf(tria) + 1}
          aria-valuetext={`${data(tria.data)}, ${tria.camp}, ${sig(tria.valor)}`}
          onClick={prop} onPointerMove={(e) => e.pointerType === 'mouse' && prop(e)}
          onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); mou(d); } }}>
          {marques.map((m) => <g key={m}><line x1={E} x2={W - D} y1={y(m)} y2={y(m)} className="reixa" /><text x={E - 6} y={y(m) + 3.5} textAnchor="end">{m > 0 ? `+${m}` : m < 0 ? `−${-m}` : tr`Par`}</text></g>)}
          <line x1={E} x2={W - D} y1={y(mitjana)} y2={y(mitjana)} className="mitjana" />
          <line x1={x(p.indexOf(tria))} x2={x(p.indexOf(tria))} y1={T} y2={H - B} className="cursor" />
          <polyline points={p.map((q, i) => `${x(i)},${y(q.valor)}`).join(' ')} />
          {p.map((q, i) => <circle key={q.id} cx={x(i)} cy={y(q.valor)} r={q === tria ? 6 : 4} />)}
        </svg>
        <button type="button" className="fila" onClick={() => ves(`/ronda/${tria.id}`)}><span className="fila-cos"><b>{tria.camp}</b><small>{data(tria.data)}{tria.forats < 18 ? ` · ${tr`${tria.forats} forats, portats a 18`}` : ''}</small></span><span className="cap"><Icona nom="cap" mida={16} /></span></button>
      </div>
      <div className="peu">{tr`${p.length} rondes, de la més antiga a la més recent. Més avall és millor. La línia discontínua és la mitjana, ${sig(Math.round(mitjana * 10) / 10)}. Toca un punt per veure la ronda.`}</div>
    </section>
  );
}
