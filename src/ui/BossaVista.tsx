import { lazy, Suspense, useState } from 'react';
import type { Pal, Perfil, Ronda } from '../tipus';
import { canviaPerfil, nomPal, nomTipusPal } from '../lib/bd';
import { COLORS_BOSSA } from '../lib/colorsPal';
import { dadesPal } from '../lib/cops';
import { dist, fins1 } from '../lib/format';
import { tr } from '../lib/i18n';
import { BossaPlana } from './BossaPlana';
import { Mostres } from './Mostres';
import { Full, Grup, Segment } from './components';
import { Icona } from './Icona';

const Bossa3D = lazy(() => import('./Bossa3D'));
/** Mòbils amb poca memòria comencen amb la vista plana. L'usuari sempre pot canviar-ho. */
const justet = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 2;

export function BossaVista({ pals, rondes, perfil, edita }: { pals: Pal[]; rondes: Ronda[]; perfil: Perfil; edita: (p: Pal) => void }) {
  const [triat, setTriat] = useState<string | null>(null), [llest, setLlest] = useState(false), [falla, setFalla] = useState(false), [lent, setLent] = useState(false), [pinta, setPinta] = useState(false);
  const col = { ...COLORS_BOSSA, ...perfil.bossa }, vista = falla ? '2d' : perfil.bossa?.vista ?? (justet() ? '2d' : '3d'), p = pals.find((x) => x.id === triat && x.actiu), e = p ? dadesPal(rondes, p) : null;
  const canvia = (c: Partial<NonNullable<Perfil['bossa']>>) => void canviaPerfil({ bossa: { ...col, ...c } });
  const metres = !p || p.tipus === 'putter' ? null : e!.tipica !== null ? { v: dist(e!.tipica, perfil.unitat), t: tr`típica, de ${e!.bons} cops` } : p.distanciaDeclarada !== null ? { v: dist(p.distanciaDeclarada, perfil.unitat), t: tr`declarada per tu` } : { v: '–', t: tr`sense mesurar` };
  if (!pals.some((x) => x.actiu)) return null;
  return (
    <section className="grup bossa-vista">
      <div className="bossa-caixa">
        {(vista === '2d' || !llest) && <BossaPlana pals={pals} triat={triat} tria={setTriat} colors={col} />}
        {vista === '3d' && <div className="bossa-3d" style={{ opacity: llest ? 1 : 0 }}><Suspense fallback={null}><Bossa3D pals={pals} triat={triat} tria={setTriat} colors={col} llest={() => setLlest(true)} error={() => { setFalla(true); setLlest(false); }} lent={() => setLent(true)} /></Suspense></div>}
        <div className="bossa-eines"><button className="rodo" onClick={() => setPinta(true)} aria-label={tr`Colors de la bossa`}><Icona nom="gota" mida={20} /></button></div>
        {p ? (
          <button className="fitxa-pal" onClick={() => edita(p)} aria-label={tr`Edita ${nomPal(p)}`}>
            <span><b>{nomPal(p)}</b><small>{[p.marca, p.model].filter(Boolean).join(' ') || tr`Marca i model sense indicar`}</small><small>{[p.loft !== null && `${fins1(p.loft)}°`, [p.vara, p.flexibilitat].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || (nomPal(p).toLowerCase().includes(nomTipusPal(p.tipus).toLowerCase()) ? '' : nomTipusPal(p.tipus))}</small></span>
            {metres && <span className="xifra"><b>{metres.v}</b><small>{metres.t}</small></span>}<Icona nom="cap" mida={18} />
          </button>) : null}
      </div>
      <p className="nota bossa-ajuda">{vista === '3d' ? tr`Gira-la amb el dit. Toca un pal i surt de la bossa.` : tr`Toca un pal i surt de la bossa.`}</p>
      <Segment bloc etiqueta={tr`Vista de la bossa`} valor={vista} onCanvi={(v) => { setFalla(false); setLent(false); setLlest(false); canvia({ vista: v }); }} opcions={[{ v: '3d', t: tr`3D` }, { v: '2d', t: tr`Plana` }]} />
      {falla && <p className="nota">{tr`Aquest telèfon no pot dibuixar la bossa en 3D ara mateix. La vista plana ensenya el mateix.`}</p>}
      {lent && vista === '3d' && <p className="nota">{tr`Si va a batzegades, prova la vista plana: ensenya el mateix i gasta menys.`}</p>}
      {pinta && <Full titol={tr`Colors de la bossa`} tanca={() => setPinta(false)}><Grup farcit><Mostres titol={tr`Color principal`} valor={col.c1} onCanvi={(c1) => canvia({ c1 })} /><Mostres titol={tr`Color dels detalls`} valor={col.c2} onCanvi={(c2) => canvia({ c2 })} /></Grup></Full>}
    </section>
  );
}
