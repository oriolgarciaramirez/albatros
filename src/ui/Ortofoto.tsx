import { useEffect, useRef, useState } from 'react';
import type { Camp } from '../tipus';
import { urlTessela } from './mapes-url';
import { tr } from '../lib/i18n';

/** Ortofoto del camp amb poques tessel·les i sense carregar el motor de mapes. */
export function Ortofoto({ camp }: { camp: Camp }) {
  const ref = useRef<HTMLElement>(null);
  const [w, setW] = useState(0);
  const [bo, setBo] = useState(0);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(e!.contentRect.width)); if (ref.current) o.observe(ref.current); return () => o.disconnect(); }, []);
  const h = 210, z = 15, n = 2 ** z;
  // Centre dels forats cartografiats, si n'hi ha: la coordenada del camp sol ser la casa club
  const c = camp.recorreguts.flatMap((r) => r.forats).map((f) => f.posicions?.centre).filter((x) => !!x);
  const lat = c.length ? c.reduce((a, p) => a + p.lat, 0) / c.length : camp.lat, lng = c.length ? c.reduce((a, p) => a + p.lng, 0) / c.length : camp.lng;
  const px = ((lng + 180) / 360) * n * 256, py = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n * 256;
  const x0 = px - w / 2, y0 = py - h / 2;
  const t: { x: number; y: number }[] = [];
  if (w) for (let x = Math.floor(x0 / 256); x * 256 < x0 + w; x++) for (let y = Math.floor(y0 / 256); y * 256 < y0 + h; y++) t.push({ x, y });
  return (
    <figure className="orto" ref={ref} aria-label={tr`Ortofoto de ${camp.nom}`}>
      {t.map(({ x, y }) => <img key={`${x}-${y}`} src={urlTessela('orto', z, x, y)} crossOrigin="anonymous" alt="" loading="lazy" style={{ left: x * 256 - x0, top: y * 256 - y0 }} onLoad={() => setBo((b) => b + 1)} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />)}
      <figcaption>{bo ? <>{tr`Ortofoto`}: <a href="https://www.icgc.cat" target="_blank" rel="noreferrer">ICGC</a>, CC BY 4.0</> : tr`Ortofoto no disponible sense connexió`}</figcaption>
    </figure>
  );
}
