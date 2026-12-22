import type { MouseEvent } from 'react';
import type { Pal, TipusPal } from '../tipus';
import { nomPal } from '../lib/bd';
import { tr } from '../lib/i18n';
import { COLORS_PAL } from '../lib/colorsPal';

const LLARG: Record<TipusPal, number> = { driver: 108, fusta: 96, hibrid: 84, ferro: 70, wedge: 58, putter: 52 };
const ORDRE: TipusPal[] = ['driver', 'fusta', 'hibrid', 'ferro', 'wedge', 'putter'];
/** Mateix ordre a la vista plana i a la 3D: els llargs al darrere. */
export const ordenaBossa = (pals: Pal[]) => [...pals].filter((p) => p.actiu).sort((a, b) => ORDRE.indexOf(a.tipus) - ORDRE.indexOf(b.tipus) || a.ordre - b.ordre).slice(0, 14);

function Cap({ t, c }: { t: TipusPal; c: string }) {
  if (t === 'driver' || t === 'fusta' || t === 'hibrid') { const k = { driver: 1, fusta: 0.8, hibrid: 0.65 }[t]; return <g transform={`scale(${k})`}><path d="M-4 0C-4-9 3-17 14-17S30-9 30-1 20 9 9 8-4 6-4 0z" fill={c} /><path d="M0-3C3-11 10-14 17-13" stroke="#fff" strokeOpacity=".45" strokeWidth="2" fill="none" strokeLinecap="round" /></g>; }
  if (t === 'putter') return <g><rect x="-4" y="-9" width="26" height="11" rx="4" fill={c} /><path d="M9-9V2" stroke="#fff" strokeWidth="1.6" /></g>;
  const w = t === 'wedge'; return <g><path d={w ? 'M-3 2L-3-6 4-9 18-19Q24-21 24-14L22 0Q21 5 15 5L0 4z' : 'M-3 2L-3-5 4-7 18-14Q23-15 23-9L22 0Q21 4 15 4L0 4z'} fill={c} /><path d="M7-4l11-4M7-1h13M7 2h12" stroke="#000" strokeOpacity=".25" strokeWidth="1" /></g>;
}
/** Bossa dibuixada en SVG: per a mòbils justos, i mentre es prepara la 3D. */
export function BossaPlana({ pals, triat, tria, colors }: { pals: Pal[]; triat: string | null; tria: (id: string | null) => void; colors: { c1: string; c2: string } }) {
  const l = ordenaBossa(pals), n = l.length;
  // Els pals són prims i es toquen entre ells: es tria el que passa més a prop del dit
  const toca = (e: MouseEvent<SVGSVGElement>) => {
    const m = e.currentTarget.getScreenCTM(); if (!m || e.detail === 0) return; const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); let min = 24, quin: string | null = null;
    l.forEach((p, i) => { const x = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, a = (x * 25 * Math.PI) / 180, ax = 180 + x * 47, L = LLARG[p.tipus] + (p.id === triat ? 38 : 8), bx = ax + Math.sin(a) * L + 8, by = 146 - Math.cos(a) * L, dx = bx - ax, dy = by - 146, u = Math.max(0.2, Math.min(1, ((q.x - ax) * dx + (q.y - 146) * dy) / (dx * dx + dy * dy))), d = Math.hypot(q.x - ax - dx * u, q.y - 146 - dy * u); if (d < min) { min = d; quin = p.id; } });
    if (q.y < 150) tria(quin === triat ? null : quin);
  };
  return (
    <svg viewBox="0 0 360 330" className="bossa-plana" role="group" aria-label={tr`La meva bossa`} onClick={toca}>
      <ellipse cx="180" cy="316" rx="70" ry="8" fill="#000" opacity=".12" />
      {l.map((p, i) => {
        const x = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, X = 180 + x * 47, alt = LLARG[p.tipus], c = { ...COLORS_PAL[p.tipus], ...p.colors }, sel = p.id === triat;
        return (
          <g key={p.id} role="button" tabIndex={0} aria-pressed={sel} aria-label={nomPal(p)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tria(sel ? null : p.id); } }} className={`pal2d${sel ? ' sel' : ''}`} style={{ ['--gir' as string]: `${x * 25}deg`, transformOrigin: `${X}px 146px` }}>
            <path d={`M${X} 150V${146 - alt}`} stroke={c.vara} strokeWidth="3.6" strokeLinecap="round" /><g transform={`translate(${X} ${146 - alt})`}><Cap t={p.tipus} c={c.cap} /></g>
          </g>);
      })}
      <path d="M124 138h112l-7 168q-1 11-12 11h-74q-11 0-12-11z" fill={colors.c1} />
      <path d="M206 138h30l-7 168q-1 11-12 11h-20z" fill="#000" opacity=".12" />
      <path d="M233 152q24 26 13 92" stroke={colors.c2} strokeWidth="7" fill="none" strokeLinecap="round" />
      <rect x="141" y="176" width="66" height="42" rx="9" fill="#000" opacity=".16" /><path d="M150 185h48" stroke={colors.c2} strokeWidth="2.4" strokeLinecap="round" />
      <rect x="138" y="230" width="72" height="66" rx="10" fill="#000" opacity=".16" /><path d="M148 241h52" stroke={colors.c2} strokeWidth="2.4" strokeLinecap="round" />
      <rect x="116" y="128" width="128" height="22" rx="10" fill={colors.c2} />
    </svg>
  );
}
