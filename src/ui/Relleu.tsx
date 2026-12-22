import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { Perfil, Posicions, Punt } from '../tipus';
import { dist, nombre } from '../lib/format';
import { avanca, distancia, pla, rumb } from '../lib/geo';
import { alcada, carregaContorns, carregaRelleu, dinsDe, distanciaAjustada, pendentsGreen, perfil as perfilDe, type Contorn, type Relleu } from '../lib/relleu';
import { tr } from '../lib/i18n';
import { Carregant, Fila, Grup } from './components';
import { Icona } from './Icona';

const Forat3D = lazy(() => import('./Forat3D'));
export function useRelleu(campId: string | null): { relleu: Relleu | null | undefined; contorns: Contorn[] } {
  const [r, setR] = useState<{ relleu: Relleu | null | undefined; contorns: Contorn[] }>({ relleu: undefined, contorns: [] });
  useEffect(() => { let mort = false; if (!campId) { setR({ relleu: null, contorns: [] }); return; } void Promise.all([carregaRelleu(campId), carregaContorns(campId)]).then(([relleu, contorns]) => !mort && setR({ relleu, contorns })); return () => { mort = true; }; }, [campId]);
  return r;
}
/** Desnivell curt, amb signe: +6 m */
export const textDesnivell = (z: number) => `${z >= 0.5 ? '+' : z <= -0.5 ? '−' : ''}${nombre(Math.abs(Math.round(z)))}\u00a0m`;

/** Colors dels pendents, del més suau al més fort. Els plans no es pinten. */
export const TRAMS: [number, string][] = [[3, '#ffe28c'], [6, '#ffb74a'], [10, '#ee6f2d'], [16, '#a81e1a']];
export const colorPendent = (p: number): string | null => TRAMS.reduce<string | null>((c, [m, x]) => (p >= m ? x : c), null);
export function Llegenda() {
  return <p className="llegenda" aria-label={tr`Colors dels pendents`}>{TRAMS.map(([m, c], i) => <span key={m}><i style={{ background: c }} />{TRAMS[i + 1] ? `${m}–${TRAMS[i + 1]![0]} %` : `> ${m} %`}</span>)}</p>;
}

export function PerfilForat({ r, linia, pos, perfil }: { r: Relleu; linia: Punt[]; pos: Posicions; perfil: Perfil }) {
  const p = useMemo(() => perfilDe(r, linia), [r, linia]), u = perfil.unitat;
  const [tria, setTria] = useState<number | null>(null);
  if (p.length < 4) return null;
  const W = 340, H = 150, D = p.at(-1)!.m, z0 = Math.min(...p.map((x) => x.z)), z1 = Math.max(...p.map((x) => x.z)), marge = Math.max(3, (z1 - z0) * 0.15), lo = z0 - marge, hi = Math.max(z1 + marge, lo + 12);
  const X = (m: number) => 30 + (m / D) * (W - 40), Y = (z: number) => 12 + ((hi - z) / (hi - lo)) * (H - 34);
  const dz = p.at(-1)!.z - p[0]!.z, exag = ((H - 34) / (hi - lo)) / ((W - 40) / D);
  const obs = linia.length === 2 ? pos.obstacles.map((o) => { const e = pla(linia[0]!, linia[1]!), q = pla(linia[0]!, o), L = Math.hypot(e.e, e.n), m = (q.e * e.e + q.n * e.n) / L, c = Math.abs(q.e * e.n - q.n * e.e) / L; return { m, c, t: o.tipus }; }).filter((o) => o.m > 0 && o.m < D && o.c < 25) : [];
  const t = tria === null ? null : p.reduce((a, b) => (Math.abs(b.m - tria) < Math.abs(a.m - tria) ? b : a));
  const mou = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); setTria(Math.max(0, Math.min(D, (((e.clientX - b.left) / b.width) * W - 30) / (W - 40) * D))); };
  return (
    <Grup titol={tr`Perfil d'elevació`} peu={<>{tr`De tee a green en línia recta, o passant pels punts que marquis. L'alçada està exagerada ${nombre(exag, 0)} vegades.`} {tr`Els colors són el pendent del terreny.`}</>} farcit>
      <svg viewBox={`0 0 ${W} ${H}`} className="perfil" role="img" aria-label={tr`Del primer punt al green hi ha ${textDesnivell(dz)} de desnivell`} onPointerMove={(e) => e.buttons && mou(e)} onPointerDown={mou}>
        {[lo + (hi - lo) * 0.12, (lo + hi) / 2, hi - (hi - lo) * 0.12].map((z) => <g key={z}><line x1="30" x2={W - 10} y1={Y(z)} y2={Y(z)} className="reixa" /><text x="26" y={Y(z) + 3} textAnchor="end">{nombre(z)}</text></g>)}
        <path d={`M${X(0)} ${H - 22} ${p.map((q) => `L${X(q.m).toFixed(1)} ${Y(q.z).toFixed(1)}`).join(' ')} L${X(D)} ${H - 22}Z`} className="terra" />
        {p.slice(1).map((q, i) => { const a = p[i]!, s = (Math.abs(q.z - a.z) / Math.max(1, q.m - a.m)) * 100; return <line key={i} x1={X(a.m)} y1={Y(a.z)} x2={X(q.m)} y2={Y(q.z)} stroke={colorPendent(s) ?? 'var(--accent)'} strokeWidth="3.5" strokeLinecap="round" />; })}
        {obs.map((o, i) => { const q = p.reduce((a, b) => (Math.abs(b.m - o.m) < Math.abs(a.m - o.m) ? b : a)); return <circle key={i} cx={X(o.m)} cy={Y(q.z)} r="4" fill={o.t === 'aigua' ? '#2a7fff' : '#f0dba0'} stroke="var(--text)" strokeWidth="1" />; })}
        <line x1={X(D)} x2={X(D)} y1={Y(p.at(-1)!.z)} y2={Y(p.at(-1)!.z) - 18} className="pal" /><path d={`M${X(D)} ${Y(p.at(-1)!.z) - 18}l-10 3.500 10 3.500z`} fill="#d92d20" />
        <text x={X(0)} y={H - 8}>0</text><text x={X(D / 2)} y={H - 8} textAnchor="middle">{dist(D / 2, u)}</text><text x={X(D)} y={H - 8} textAnchor="end">{dist(D, u)}</text>
        {t && <g><line x1={X(t.m)} x2={X(t.m)} y1="8" y2={H - 22} className="cursor" /><circle cx={X(t.m)} cy={Y(t.z)} r="4.500" className="punt" /></g>}
      </svg>
      <p className="nota" aria-live="polite">{t ? tr`A ${dist(t.m, u)}: ${textDesnivell(t.z - p[0]!.z)} respecte de l'inici.` : tr`Fins al green: ${textDesnivell(dz)}. Toca el perfil per mirar qualsevol punt.`}</p>
      <Llegenda />
    </Grup>
  );
}

/** «Juga com a»: distància amb desnivell i vent, amb el càlcul a la vista. No surt mai en mode competició. */
export function JugaCom({ relleu, des, cap, metres, vent, perfil }: { relleu: Relleu; des: Punt; cap: Punt; metres: number; vent: { kmh: number; angle: number } | null; perfil: Perfil }) {
  const a = alcada(relleu, des), b = alcada(relleu, cap);
  if (a === null || b === null || metres < 30) return null;
  const j = distanciaAjustada(metres, b - a, vent), u = perfil.unitat, s = (x: number) => `${x >= 0 ? '+' : '−'}${dist(Math.abs(x), u)}`;
  return (
    <details className="juga-com">
      <summary><Icona nom="muntanya" mida={20} /><span>{tr`Juga com a ${dist(j.total, u)}`}<small>{tr`Desnivell ${textDesnivell(b - a)}`}{vent && Math.abs(j.contra) >= 1 ? ` · ${j.contra > 0 ? tr`vent en contra` : tr`vent a favor`}` : ''}</small></span><span className="cap"><Icona nom="cap" mida={16} /></span></summary>
      <ul className="calcul">
        <li><span>{tr`Distància real`}</span><b>{dist(metres, u)}</b></li>
        <li><span>{tr`Desnivell: ${textDesnivell(b - a)}, amb una bola que cau a uns ${nombre(j.angle)}°`}</span><b>{s(j.perDesnivell)}</b></li>
        <li><span>{vent ? tr`Vent previst de ${nombre(vent.kmh)} km/h: ${nombre(Math.abs(j.contra))} km/h ${j.contra >= 0 ? tr`en contra` : tr`a favor`}` : tr`Vent: sense previsió`}</span><b>{vent ? s(j.perVent) : '–'}</b></li>
      </ul>
      <p className="nota">{tr`És una aproximació. Pel vent compta un 1 % més per cada 1,6 km/h en contra i un 0,5 % menys a favor. No té en compte la temperatura, l'efecte ni el teu vol real. Les alçades són de 2021-2023.`}</p>
    </details>
  );
}

/** Caigudes del green vistes des d'on s'hi entra. Només si les dades superen la comprovació. */
export function Green({ relleu, contorns, clau, centre, des }: { relleu: Relleu; contorns: Contorn[]; clau: string; centre: Punt; des: Punt | null }) {
  const g = relleu.greens.get(clau), forma = contorns.find((c) => c.t === 'g' && dinsDe(c.p, centre))?.p;
  const pend = useMemo(() => (g && forma ? pendentsGreen(g, (p) => dinsDe(forma, p)) : null), [g, forma]);
  if (!pend || !forma) return <Grup titol={tr`Caigudes del green`}><Fila icona="info" titol={tr`No disponible`} detall={!g || !forma ? tr`No tenim el contorn o les alçades d'aquest green.` : tr`Les dades d'aquest green no superen la comprovació de qualitat, i no les dibuixem.`} /></Grup>;
  const gir = des ? (-rumb(des, centre) * Math.PI) / 180 : 0, S = 300;
  const loc = (p: Punt) => { const q = pla(centre, p); return { x: q.e * Math.cos(gir) + q.n * Math.sin(gir), y: -(-q.e * Math.sin(gir) + q.n * Math.cos(gir)) }; };
  const F = forma.map(loc), x0 = Math.min(...F.map((p) => p.x)), x1 = Math.max(...F.map((p) => p.x)), y0 = Math.min(...F.map((p) => p.y)), y1 = Math.max(...F.map((p) => p.y)), k = (S - 24) / Math.max(x1 - x0, y1 - y0), H = (y1 - y0) * k + 24;
  const P = (p: { x: number; y: number }) => ({ x: 12 + (p.x - x0) * k + (S - 24 - (x1 - x0) * k) / 2, y: 12 + (p.y - y0) * k });
  const col = (s: number) => (s < 1.5 ? 'transparent' : s < 3 ? '#ffe28c' : s < 4.5 ? '#ffb74a' : s < 6 ? '#ee6f2d' : '#a81e1a');
  const mitja = pend.reduce((s, p) => s + p.pct, 0) / pend.length;
  const ve = pend.reduce((s, p) => s + p.pct * Math.sin((p.rumb * Math.PI) / 180), 0), vn = pend.reduce((s, p) => s + p.pct * Math.cos((p.rumb * Math.PI) / 180), 0), net = Math.hypot(ve, vn) / pend.length, dir = Math.atan2(ve, vn) + gir;
  const cap = ((dir * 180) / Math.PI + 360) % 360, on = cap < 45 || cap >= 315 ? tr`cap al fons` : cap < 135 ? tr`cap a la dreta` : cap < 225 ? tr`cap a l'entrada` : tr`cap a l'esquerra`;
  return (
    <Grup titol={tr`Caigudes del green`} farcit peu={tr`Les fletxes van cuesta avall. Mesurat des de l'avió entre 2021 i 2023: si han refet el green, ja no val. L'error és d'uns ±0,5 punts i no s'hi veuen les ondulacions petites.`}>
      <svg viewBox={`0 0 ${S} ${H + 16}`} className="green" role="img" aria-label={tr`Pendent mitjà del ${nombre(mitja, 1)} %`}>
        <defs><clipPath id="forma-green"><polygon points={F.map((p) => { const q = P(p); return `${q.x},${q.y}`; }).join(' ')} /></clipPath></defs>
        <g clipPath="url(#forma-green)"><rect width={S} height={H} className="gespa" />{pend.map((p, i) => { const q = P(loc(p)); return <rect key={i} x={q.x - k * 1.05} y={q.y - k * 1.05} width={k * 2.1} height={k * 2.1} fill={col(p.pct)} transform={`rotate(${(gir * 180) / Math.PI} ${q.x} ${q.y})`} />; })}
          {pend.filter((p, i) => p.pct >= 1.5 && (k > 7 || i % 2 === 0)).map((p, i) => { const q = P(loc(p)), a = (p.rumb * Math.PI) / 180 + gir, l = k * 0.75; return <path key={i} className="fletxa-green" d={`M${-l * Math.sin(a) + q.x} ${l * Math.cos(a) + q.y}L${l * Math.sin(a) + q.x} ${-l * Math.cos(a) + q.y}m${-l * 0.6 * Math.sin(a + 0.6)} ${l * 0.6 * Math.cos(a + 0.6)}L${l * Math.sin(a) + q.x} ${-l * Math.cos(a) + q.y}l${-l * 0.6 * Math.sin(a - 0.6)} ${l * 0.6 * Math.cos(a - 0.6)}`} />; })}</g>
        <polygon points={F.map((p) => { const q = P(p); return `${q.x},${q.y}`; }).join(' ')} className="vora" />
        <text x={S / 2} y={H + 13} textAnchor="middle">{tr`Entrada`}</text>
      </svg>
      <p style={{ margin: '8px 0' }}><b>{net >= 1 ? tr`En conjunt cau ${on}, un ${nombre(net, 1)} %` : tr`Sense una caiguda clara en conjunt`}</b></p>
      <p className="llegenda">{([['1,5–3 %', '#ffe28c'], ['3–4,5 %', '#ffb74a'], ['4,5–6 %', '#ee6f2d'], ['> 6 %', '#a81e1a']] as const).map(([t, c]) => <span key={t}><i style={{ background: c }} />{t}</span>)}</p>
    </Grup>
  );
}

export function Vista3D(p: Parameters<typeof Forat3D>[0]) {
  return <Suspense fallback={<div className="mapa-caixa" style={{ height: 320 }}><Carregant text={tr`Preparant la vista 3D…`} /></div>}><Forat3D {...p} /></Suspense>;
}
/** Línia de joc: passa pel mig dels carrers cartografiats, si n'hi ha. Per al vol i la vista 3D. */
export function liniaJoc(pos: Posicions, contorns: Contorn[], par: number): Punt[] {
  if (!pos.tee || !pos.centre) return [];
  const d = distancia(pos.tee, pos.centre), r = rumb(pos.tee, pos.centre), c = contorns.filter((x) => x.t === 'c'), o: Punt[] = [pos.tee];
  if (par >= 4 && c.length) for (const t of d > 380 ? [0.35, 0.55, 0.75] : [0.45, 0.7]) {
    const q = avanca(pos.tee, r, d * t), l: number[] = [];
    for (let s = -75; s <= 75; s += 5) if (c.some((x) => dinsDe(x.p, avanca(q, r + 90, s)))) l.push(s);
    // El grup de mostres seguides més a prop de la línia
    const grups: number[][] = []; for (const s of l) { const g = grups.at(-1); if (g && s - g.at(-1)! <= 5) g.push(s); else grups.push([s]); }
    const m = grups.map((g) => (g[0]! + g.at(-1)!) / 2).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    if (m !== undefined) o.push(avanca(q, r + 90, m));
  }
  o.push(pos.centre);
  return o;
}

