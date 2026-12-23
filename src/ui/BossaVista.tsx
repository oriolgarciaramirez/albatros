import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { Pal, Perfil, Ronda } from '../tipus';
import { bd, canviaPerfil, nomPal, nomTipusPal } from '../lib/bd';
import { COLORS_BOSSA } from '../lib/colorsPal';
import { dadesPal } from '../lib/cops';
import { dist, fins1 } from '../lib/format';
import { tr } from '../lib/i18n';
import { ordenaBossa } from '../lib/ordreBossa';
import { Mostres } from './Mostres';
import { Full, Grup } from './components';
import { Icona } from './Icona';

const Bossa3D = lazy(() => import('./Bossa3D'));
/** La bossa en 3D. Mentre es prepara, surt la foto de l'última vegada: també és en 3D i ja es veu igual. */
export function BossaVista({ pals, rondes, perfil, edita }: { pals: Pal[]; rondes: Ronda[]; perfil: Perfil; edita: (p: Pal) => void }) {
  const [triat, setTriat] = useState<string | null>(null), [llest, setLlest] = useState(false), [falla, setFalla] = useState(false), [pinta, setPinta] = useState(false);
  const col = { ...COLORS_BOSSA, ...perfil.bossa }, p = pals.find((x) => x.id === triat && x.actiu), e = p ? dadesPal(rondes, p) : null, foto = useLiveQuery(async () => (await bd.retrats.get('bossa')) ?? null), clau = JSON.stringify([col.c1, col.c2, ordenaBossa(pals).map((x) => [x.tipus, x.loft, x.colors])]);
  const canvia = (c: Partial<NonNullable<Perfil['bossa']>>) => void canviaPerfil({ bossa: { c1: col.c1, c2: col.c2, ...c } });
  // Muntar la bossa ocupa el telèfon un moment: abans es deixa pintar la foto
  const [aPunt, setAPunt] = useState(false), sabut = foto !== undefined; useEffect(() => { if (!sabut) return; let b = 0; const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setAPunt(true)); }); return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); }; }, [sabut]);
  const metres = !p || p.tipus === 'putter' ? null : e!.tipica !== null ? { v: dist(e!.tipica, perfil.unitat), t: tr`típica, de ${e!.bons} cops` } : p.distanciaDeclarada !== null ? { v: dist(p.distanciaDeclarada, perfil.unitat), t: tr`declarada per tu` } : { v: '–', t: tr`sense mesurar` };
  if (!pals.some((x) => x.actiu)) return null;
  return (
    <section className="grup bossa-vista">
      <div className="bossa-caixa" data-3d={falla ? 'no' : llest ? 'llest' : 'carregant'}>
        {!llest && (foto?.signatura === clau ? <img className="bossa-foto" src={foto.dades} alt="" /> : !falla && <span className="roda" role="status" aria-label={tr`Preparant la bossa`} />)}
        {!falla && <div className="bossa-3d" style={{ opacity: llest ? 1 : 0, ...(foto?.signatura === clau ? { transition: 'none' } : {}) }}><Suspense fallback={null}>{aPunt && <Bossa3D pals={pals} triat={triat} tria={setTriat} colors={{ c1: col.c1, c2: col.c2 }} llest={(dades) => { setLlest(true); if (dades && foto?.signatura !== clau) void bd.retrats.put({ clau: 'bossa', signatura: clau, dades }).catch(() => {}); }} error={() => { setFalla(true); setLlest(false); }} />}</Suspense></div>}
        {!falla && <div className="bossa-eines"><button className="rodo" onClick={() => setPinta(true)} aria-label={tr`Colors de la bossa`}><Icona nom="gota" mida={20} /></button></div>}
        {p ? (
          <button className="fitxa-pal" onClick={() => edita(p)} aria-label={tr`Edita ${nomPal(p)}`}>
            <span><b>{nomPal(p)}</b><small>{[p.marca, p.model].filter(Boolean).join(' ') || tr`Marca i model sense indicar`}</small><small>{[p.loft !== null && `${fins1(p.loft)}°`, [p.vara, p.flexibilitat].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || (nomPal(p).toLowerCase().includes(nomTipusPal(p.tipus).toLowerCase()) ? '' : nomTipusPal(p.tipus))}</small></span>
            {metres && <span className="xifra"><b>{metres.v}</b><small>{metres.t}</small></span>}<Icona nom="cap" mida={18} />
          </button>) : null}
      </div>
      <p className="nota bossa-ajuda">{falla ? tr`Aquest telèfon no pot dibuixar la bossa en 3D ara mateix. Tens tots els pals aquí sota.` : tr`Gira-la amb el dit. Toca un pal i surt de la bossa.`}</p>
      {pinta && <Full titol={tr`Colors de la bossa`} tanca={() => setPinta(false)}><Grup farcit><Mostres titol={tr`Color principal`} valor={col.c1} onCanvi={(c1) => canvia({ c1 })} /><Mostres titol={tr`Color dels detalls`} valor={col.c2} onCanvi={(c2) => canvia({ c2 })} /></Grup></Full>}
    </section>
  );
}
